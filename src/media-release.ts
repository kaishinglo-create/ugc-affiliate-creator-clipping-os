/**
 * Phase G manual release gate: a clip may only be released for export after a
 * passing persisted quality report and an explicit workspace approval.
 */
import { basename } from 'node:path';
import { withWorkspaceTransaction } from '../lib/db.js';
import { workspaceMediaPath } from './media-workspace.js';
import { stopGateActive } from './stop-gate.js';
import { evaluateClip, type QualityEvaluation } from './quality-gate.js';
import { clipChecksum, evaluateClip, type QualityEvaluation } from './quality-gate.js';

function assertMediaStop(scope: string): void {
  if (stopGateActive()) throw Object.assign(new Error('STOP_ACTIVE'), { statusCode: 409, code: 'STOP_ACTIVE', scope });
}

export const CLIP_RELEASE_ENTITY = 'media_clip';

function releaseError(message: string, statusCode: number): Error {
  return Object.assign(new Error(message), { statusCode });
}

export interface ClipReleaseRequest extends QualityEvaluation {
  approval: { id: string; status: string; entityType: string; entityId: string } | null;
}

/** Evaluate a clip and, only when it passes, create a pending manual approval. */
export async function requestClipRelease(input: {
  workspaceId: string;
  clipName: string;
  jobId?: string;
  rightsStatus?: string;
  requestedBy?: string;
  minWidth?: number;
  minHeight?: number;
}): Promise<ClipReleaseRequest> {
  assertMediaStop('media.release.request');
  const clipName = String(input.clipName ?? '');
  // Replace the caller-supplied rights assertion with the stored source fact.
  const { assertMediaRights } = await import('./media-ingest.js');
  const source = await assertMediaRights(input.workspaceId, clipName);
  const verifiedSource = await assertMediaRights(input.workspaceId, clipName);
  const clipPath = workspaceMediaPath(input.workspaceId, clipName);
  const evaluation = await evaluateClip({
    workspaceId: input.workspaceId,
    clipPath,
    rightsStatus: source.rightsStatus,
    rightsStatus: verifiedSource.rightsStatus,
    jobId: input.jobId,
    minWidth: input.minWidth,
    minHeight: input.minHeight,
  });
  if (!evaluation.passed || !evaluation.reportId) {
    return { ...evaluation, approval: null };
  }
  const contentChecksum = typeof evaluation.checksum === 'string' && evaluation.checksum.startsWith('sha256:')
    ? evaluation.checksum
    : null;
  if (!contentChecksum) {
    throw releaseError('CLIP_EVIDENCE_MISSING', 409);
  }
  const created: any = await withWorkspaceTransaction(input.workspaceId, (tx: any) => tx.approval.create({
    data: {
      workspaceId: input.workspaceId,
      entityType: CLIP_RELEASE_ENTITY,
      entityId: clipName,
      requestedBy: input.requestedBy ? String(input.requestedBy).slice(0, 200) : null,
      status: 'pending',
      contentChecksum,
    },
    select: { id: true, status: true, entityType: true, entityId: true, contentChecksum: true },
  }));
  return { ...evaluation, approval: created };
}

/** Verify that a decided approval actually releases the requested output. */
export async function assertClipReleased(input: {
  workspaceId: string;
  approvalId: string;
  outputName: string;
}): Promise<{ id: string; status: string; entityId: string }> {
  assertMediaStop('media.release.assert');
  const approval: any = await withWorkspaceTransaction(input.workspaceId, (tx: any) => tx.approval.findFirst({
    where: {
      id: String(input.approvalId ?? ''),
      workspaceId: input.workspaceId,
      entityType: CLIP_RELEASE_ENTITY,
    },
    select: { id: true, status: true, entityId: true, contentChecksum: true },
  }));
  if (!approval) throw releaseError('APPROVAL_NOT_FOUND', 404);
  if (approval.entityId !== String(input.outputName ?? '')) throw releaseError('APPROVAL_OUTPUT_MISMATCH', 400);
  if (approval.status !== 'approved') throw releaseError('CLIP_NOT_APPROVED', 403);

  // Owner approval is bound to immutable content evidence (SHA256). Historical
  // approvals without binding fail closed.
  const boundChecksum = typeof approval.contentChecksum === 'string' && approval.contentChecksum.startsWith('sha256:')
    ? approval.contentChecksum
    : null;
  if (!boundChecksum) throw releaseError('APPROVAL_EVIDENCE_BINDING_MISSING', 409);

  // Re-verify rights/manifest/chain and actual content at release time.
  const { assertMediaRights } = await import('./media-ingest.js');
  const verifiedSource = await assertMediaRights(input.workspaceId, approval.entityId);

  const { assertWorkspaceMediaPath } = await import('./media-workspace.js');
  const clipPath = assertWorkspaceMediaPath(input.workspaceId, approval.entityId);
  const checksum = await clipChecksum(clipPath);
  if (!checksum) throw releaseError('CLIP_EVIDENCE_MISSING', 409);
  if (checksum !== boundChecksum) throw releaseError('APPROVAL_CONTENT_MISMATCH', 409);
  if (checksum !== `sha256:${verifiedSource.sha256}`) throw releaseError('APPROVAL_CONTENT_MISMATCH', 409);

  const report: any = await withWorkspaceTransaction(input.workspaceId, (tx: any) => tx.qualityReport.findFirst({
    where: {
      workspaceId: input.workspaceId,
      clipPath: basename(clipPath),
      checksum: boundChecksum,
      passed: true,
    },
    orderBy: { createdAt: 'desc' },
    select: { id: true },
  }));
  if (!report) throw releaseError('QUALITY_EVIDENCE_STALE', 409);
  return approval;
}

export async function listClipReleases(workspaceId: string, take = 100): Promise<any[]> {
  return withWorkspaceTransaction<any[]>(workspaceId, (tx: any) => tx.approval.findMany({
    where: { workspaceId, entityType: CLIP_RELEASE_ENTITY },
    orderBy: { createdAt: 'desc' },
    take: Math.min(500, Math.max(1, Math.trunc(Number(take)) || 100)),
    select: { id: true, entityId: true, status: true, requestedBy: true, decidedBy: true, decidedAt: true, createdAt: true },
  }));
}

/**
 * Phase G persistent media quality reports derived from real probed facts.
 */
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { basename } from 'node:path';
import { withWorkspaceTransaction } from '../lib/db.js';
import { probeMedia } from './video/clipping.js';

/** Content checksum bound to a human approval; no metadata or filename is used. */
export async function clipChecksum(path: string): Promise<string | null> {
  try {
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(path)) hash.update(chunk as Buffer);
    return `sha256:${hash.digest('hex')}`;
  } catch {
    return null;
  }
}

export interface QualityCheck {
  key: string;
  passed: boolean;
  detail: string;
}

export interface QualityEvaluation {
  passed: boolean;
  checks: QualityCheck[];
  reportId?: string;
  checksum?: string | null;
}

export async function evaluateClip(input: {
  workspaceId: string;
  clipPath: string;
  rightsStatus?: string;
  minWidth?: number;
  minHeight?: number;
  minDurationSeconds?: number;
  jobId?: string;
}): Promise<QualityEvaluation> {
  const checks: QualityCheck[] = [];
  let metadata: any = null;
  let bytes = 0;
  const { assertWorkspaceMediaPath } = await import('./media-workspace.js');
  const clipPath = assertWorkspaceMediaPath(input.workspaceId, input.clipPath);
  try {
    metadata = await probeMedia(clipPath);
    const info = await stat(clipPath);
    bytes = info.size;
  } catch {
    checks.push({ key: 'file_integrity', passed: false, detail: 'Clip file could not be probed or read.' });
    const failed: any = await withWorkspaceTransaction(input.workspaceId, (tx: any) => tx.qualityReport.create({
      data: { workspaceId: input.workspaceId, jobId: input.jobId ?? null, clipPath: basename(clipPath), passed: false, checksJson: checks },
    }));
    return { passed: false, checks, reportId: failed.id };
  }
  checks.push({ key: 'file_integrity', passed: bytes > 0, detail: `File size ${bytes} bytes.` });

  const video = (metadata.streams ?? []).find((stream: any) => stream.codecType === 'video');
  const audio = (metadata.streams ?? []).find((stream: any) => stream.codecType === 'audio');
  const minWidth = Math.max(1, Number(input.minWidth) || 720);
  const minHeight = Math.max(1, Number(input.minHeight) || 720);
  checks.push({
    key: 'resolution',
    passed: Boolean(video && Number(video.width) >= minWidth && Number(video.height) >= minHeight),
    detail: video ? `${video.width}x${video.height} (minimum ${minWidth}x${minHeight})` : 'No video stream.',
  });
  checks.push({ key: 'codec', passed: Boolean(video?.codecName), detail: video?.codecName ?? 'No video codec.' });
  checks.push({ key: 'audio', passed: Boolean(audio?.codecName), detail: audio?.codecName ?? 'No audio stream.' });
  const duration = Number(metadata.durationSeconds ?? 0);
  const minDuration = Math.max(0.1, Number(input.minDurationSeconds) || 1);
  checks.push({ key: 'duration', passed: duration >= minDuration, detail: `Duration ${duration}s (minimum ${minDuration}s).` });
  checks.push({
    key: 'rights',
    passed: input.rightsStatus === 'AUTHORIZED',
    detail: `Rights status: ${input.rightsStatus ?? 'UNKNOWN'}.`,
  });

  const checksum = checks.every((check) => check.passed) ? await clipChecksum(clipPath) : null;
  if (checks.every((check) => check.passed)) {
    checks.push({ key: 'checksum', passed: checksum !== null, detail: checksum ? 'Content checksum computed.' : 'Content checksum could not be computed.' });
  }
  const passed = checks.every((check) => check.passed);
  const report: any = await withWorkspaceTransaction(input.workspaceId, (tx: any) => tx.qualityReport.create({
    data: {
      workspaceId: input.workspaceId,
      jobId: input.jobId ?? null,
      clipPath: basename(clipPath),
      checksum,
      passed,
      checksJson: checks,
    },
  }));
  return { passed, checks, reportId: report.id, checksum: checksum ?? null };
}

export async function listQualityReports(workspaceId: string, take = 100): Promise<any[]> {
  return withWorkspaceTransaction<any[]>(workspaceId, (tx: any) => tx.qualityReport.findMany({
    where: { workspaceId }, orderBy: { createdAt: 'desc' }, take: Math.min(500, Math.max(1, take)),
    select: { id: true, jobId: true, clipPath: true, checksum: true, passed: true, createdAt: true, checksJson: true },
  }));
}

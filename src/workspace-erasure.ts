/**
 * Owner-only workspace erasure.
 *
 * Removes the workspace row (cascading workspace-scoped tables), the two
 * intentionally non-cascading workspace references (`AgentRun`, `AuditEvent`)
 * and the workspace's media directory. A global audit receipt survives the
 * erasure and contains identifiers/counts only, never file paths or content.
 *
 * This is a technical deletion feature, not a legal compliance claim.
 */
import { existsSync } from 'node:fs';
import { rm, unlink } from 'node:fs/promises';
import { basename, dirname, resolve, sep } from 'node:path';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { writeAuditEvent } from '../lib/audit.js';
import { workspaceMediaRoot } from './media-workspace.js';

export interface WorkspaceErasureInput {
  workspaceId: string;
  actorUserId: string;
  confirm: boolean;
  confirmSlug: string;
}

export interface WorkspaceErasureResult {
  workspaceId: string;
  deleted: {
    items: number;
    jobs: number;
    mediaSources: number;
    memberships: number;
    agentRuns: number;
    auditEvents: number;
  };
  media: {
    rootRemoved: boolean;
    filesRemoved: number;
    filesOutsideRoot: number;
  };
}

/** Media files may only be unlinked from a `ugc-media/<workspaceId>` directory. */
function isWorkspaceMediaFile(candidate: string, workspaceId: string): boolean {
  const resolved = resolve(candidate);
  const segments = resolved.split(sep);
  return segments.includes('ugc-media') && basename(dirname(resolved)) === workspaceId;
}

export async function eraseWorkspace(input: WorkspaceErasureInput): Promise<WorkspaceErasureResult> {
  if (input.confirm !== true) {
    throw Object.assign(new Error('CONFIRM_REQUIRED'), { statusCode: 400 });
  }
  const workspace = await prisma.workspace.findUnique({
    where: { id: input.workspaceId },
    select: { id: true, slug: true },
  });
  if (!workspace) throw Object.assign(new Error('WORKSPACE_NOT_FOUND'), { statusCode: 404 });
  if (input.confirmSlug !== workspace.slug) {
    throw Object.assign(new Error('CONFIRMATION_MISMATCH'), { statusCode: 400 });
  }

  const mediaRoot = resolve(workspaceMediaRoot(input.workspaceId));
  const collected: { storagePaths: string[]; deleted: WorkspaceErasureResult['deleted'] } = await withWorkspaceTransaction(
    input.workspaceId,
    async (tx: any) => {
      const [items, jobs, mediaSources, memberships, agentRuns, auditEvents] = await Promise.all([
        tx.item.count({ where: { workspaceId: input.workspaceId } }),
        tx.job.count({ where: { workspaceId: input.workspaceId } }),
        tx.mediaSource.count({ where: { workspaceId: input.workspaceId } }),
        tx.membership.count({ where: { workspaceId: input.workspaceId } }),
        tx.agentRun.count({ where: { workspaceId: input.workspaceId } }),
        tx.auditEvent.count({ where: { workspaceId: input.workspaceId } }),
      ]);
      const mediaRows: Array<{ storagePath: string }> = await tx.mediaSource.findMany({
        where: { workspaceId: input.workspaceId },
        select: { storagePath: true },
      });

      // These two tables intentionally have no FK to Workspace, so a cascade
      // alone would leave workspace-linked rows behind.
      await tx.agentRun.deleteMany({ where: { workspaceId: input.workspaceId } });
      await tx.auditEvent.deleteMany({ where: { workspaceId: input.workspaceId } });
      await tx.workspace.delete({ where: { id: input.workspaceId } });

      return {
        storagePaths: mediaRows.map((row) => row.storagePath).filter(Boolean),
        deleted: { items, jobs, mediaSources, memberships, agentRuns, auditEvents },
      };
    },
  );

  let filesRemoved = 0;
  let filesOutsideRoot = 0;
  for (const storagePath of collected.storagePaths) {
    const resolved = resolve(storagePath);
    if (resolved === mediaRoot || resolved.startsWith(`${mediaRoot}${sep}`)) continue;
    filesOutsideRoot += 1;
    if (!isWorkspaceMediaFile(resolved, input.workspaceId)) continue;
    try {
      await unlink(resolved);
      filesRemoved += 1;
    } catch (error: any) {
      if (error?.code !== 'ENOENT') throw error;
    }
  }

  let mediaError: string | null = null;
  try {
    await rm(mediaRoot, { recursive: true, force: true });
  } catch (error) {
    mediaError = String((error as Error)?.message ?? error).slice(0, 300);
  }
  const rootRemoved = mediaError === null && !existsSync(mediaRoot);

  const receipt = await writeAuditEvent({
    workspaceId: null,
    userId: input.actorUserId,
    runId: null,
    type: rootRemoved ? 'workspace_erasure_completed' : 'workspace_erasure_media_failed',
    actor: input.actorUserId,
    data: {
      erasedWorkspaceId: input.workspaceId,
      deleted: collected.deleted,
      media: { rootRemoved, filesRemoved, filesOutsideRoot, mediaError },
      legalComplianceClaimed: false,
    },
    system: true,
  });
  if (!rootRemoved) {
    throw Object.assign(new Error('MEDIA_ERASURE_FAILED'), { statusCode: 500, receiptId: receipt?.id ?? null });
  }

  return {
    workspaceId: input.workspaceId,
    deleted: collected.deleted,
    media: { rootRemoved, filesRemoved, filesOutsideRoot },
  };
}

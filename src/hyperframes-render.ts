/**
 * HyperFrames local render job (HYPERFRAMES_RENDER) — fail-closed.
 *
 * Durable integration uses existing job queue/engine only. No new queue/engine.
 * Real render is blocked until manifest verification proves all required
 * components (hyperframes/chromium/ffmpeg/ffprobe/node/bwrap/prlimit) are
 * VERIFIED+APPROVED with pinned SHA256. Missing runtime => controlled BLOCKED.
 */
import path from 'node:path';
import { z } from 'zod';
import { writeAuditEvent } from '../lib/audit.js';
import { withWorkspaceTransaction } from '../lib/db.js';
import { isKillSwitchActive } from '../lib/security.js';
import { completeJob, createJob, failJob, heartbeatJob } from './jobs.js';
import { stopGateActive } from './stop-gate.js';
import { workspaceMediaPath } from './media-workspace.js';
import { loadManifest, verifyManifest } from './hyperframes-manifest.js';
import { hyperframesRenderPayloadSchema } from './hyperframes-contract.js';
import { runHyperframesRender } from './hyperframes-runtime.js';

const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

export const hyperframesJobPayloadSchema = z.object({
  render: hyperframesRenderPayloadSchema,
  sourceMediaName: z.string().regex(SAFE_NAME).optional(),
  manifestPath: z.string().min(1).default('docs/security/hyperframes/runtime-manifest.local-crostini.json'),
  timeoutMs: z.number().int().min(10_000).max(3_600_000).default(300_000),
});

export type HyperframesJobPayload = z.infer<typeof hyperframesJobPayloadSchema>;

function assertStop(stage: string): void {
  if (stopGateActive()) throw Object.assign(new Error('STOP_ACTIVE'), { statusCode: 409, code: 'STOP_ACTIVE', stage });
}

async function assertCanExecute(workspaceId: string): Promise<void> {
  assertStop('hyperframes_render.side_effect');
  const kill = await withWorkspaceTransaction(workspaceId, (tx: any) => isKillSwitchActive(workspaceId, tx));
  if (kill) throw Object.assign(new Error('KILL_SWITCH_ACTIVE'), { statusCode: 409, code: 'KILL_SWITCH_ACTIVE' });
}

export async function enqueueHyperframesRender(workspaceId: string, payload: unknown, idempotencyKey?: string | null): Promise<any> {
  const parsed = hyperframesJobPayloadSchema.safeParse(payload);
  if (!parsed.success) throw Object.assign(new Error('INVALID_INPUT'), { statusCode: 400, issues: parsed.error.issues });
  assertStop('hyperframes_render.before_enqueue');
  const kill = await withWorkspaceTransaction(workspaceId, (tx: any) => isKillSwitchActive(workspaceId, tx));
  if (kill) throw Object.assign(new Error('KILL_SWITCH_ACTIVE'), { statusCode: 409, code: 'KILL_SWITCH_ACTIVE' });
  return createJob({
    workspaceId,
    type: 'HYPERFRAMES_RENDER' as any,
    category: 'MEDIA',
    payload: { stage: 'queued', progress: 0, input: parsed.data },
    idempotencyKey: idempotencyKey ?? null,
    maxAttempts: 2,
    timeoutMs: parsed.data.timeoutMs,
  });
}

export async function executeHyperframesRenderJob(workspaceId: string, job: any, workerId: string, leaseTtlMs: number): Promise<{ outcome: 'succeeded' | 'retry' | 'failed'; error?: string }> {
  const leaseId = String(job.leaseId ?? '');
  const jobId = String(job.id);
  const parsed = hyperframesJobPayloadSchema.safeParse(job?.payload?.input ?? job?.payload ?? {});
  if (!parsed.success) {
    await failJob(jobId, { error: 'INVALID_INPUT', retryable: false }, { workspaceId, workerId, leaseId } as any, undefined).catch(() => undefined);
    return { outcome: 'failed', error: 'INVALID_INPUT' };
  }
  const input = parsed.data;
  const heartbeat = async () => { await heartbeatJob(jobId, leaseId, workerId, { workspaceId, leaseTtlMs } as any).catch(() => undefined); };
  const leaseValid = async (): Promise<boolean> => {
    return withWorkspaceTransaction(workspaceId, async (tx: any) => {
      const rows: { id: string }[] = await tx.$queryRaw`
        SELECT id FROM "Job" WHERE id = ${jobId} AND "workspaceId" = ${workspaceId}
          AND "leaseId" = ${leaseId} AND "leaseOwner" = ${workerId}
          AND status = 'RUNNING' AND "leaseExpiresAt" > ${new Date()} FOR UPDATE
      `;
      return rows.length === 1;
    }).catch(() => false); // fail-closed
  };

  try {
    await assertCanExecute(workspaceId);
    await heartbeat();

    // Mandatory runtime verification (fail-closed). HyperFrames missing => BLOCKED, not success.
    const manifest = loadManifest(path.resolve(process.cwd(), input.manifestPath));
    const required = ['hyperframes', 'ffmpeg', 'ffprobe', 'chromium', 'bwrap', 'prlimit', 'node'];
    const verification = verifyManifest(manifest, required);
    if (!verification.ok) {
      const error = `RUNTIME_NOT_VERIFIED:${verification.errors.join(',')}`;
      await writeAuditEvent({ workspaceId, userId: null, runId: null, type: 'hyperframes_render_blocked', actor: workerId, data: { jobId, error, errors: verification.errors, releaseIntent: 'NOT_RELEASED' } } as any).catch(() => undefined);
      await failJob(jobId, { error, retryable: false }, { workspaceId, workerId, leaseId } as any, undefined).catch(() => undefined);
      return { outcome: 'failed', error };
    }

    // Real render path is only reachable when manifest verifies all required binaries.
    const workspaceRoot = workspaceMediaPath(workspaceId, '');
    const result = await runHyperframesRender(input.render, {
      jobId,
      leaseId,
      workspaceRoot,
      isStopRequested: async () => stopGateActive(),
      checkKillSwitchActive: async () => withWorkspaceTransaction(workspaceId, (tx: any) => isKillSwitchActive(workspaceId, tx)),
      isLeaseValid: leaseValid,
      onHeartbeat: heartbeat,
      getBudgetDecision: async () => ({ allowed: true }),
      manifestPath: path.resolve(process.cwd(), input.manifestPath),
      requiredManifestBinaries: required,
      ffprobePath: manifest.binaries.ffprobe?.path ?? undefined,
      enforceSandbox: true,
      requireManifest: true,
      requireFfprobe: true,
    });

    if (!result.ok) {
      const error = String(result.error ?? 'RENDER_FAILED');
      await failJob(jobId, { error, retryable: false }, { workspaceId, workerId, leaseId } as any, undefined).catch(() => undefined);
      return { outcome: 'failed', error };
    }

    await completeJob(jobId, { workspaceId, workerId, leaseId, output: { ...result, releaseIntent: 'NOT_RELEASED' } } as any);
    return { outcome: 'succeeded' };
  } catch (e: any) {
    const error = String(e?.code ?? e?.message ?? e);
    const retryable = error !== 'STOP_ACTIVE' && error !== 'KILL_SWITCH_ACTIVE' && !error.startsWith('RUNTIME_NOT_VERIFIED');
    await failJob(jobId, { error, retryable }, { workspaceId, workerId, leaseId } as any, undefined).catch(() => undefined);
    return { outcome: retryable ? 'retry' : 'failed', error };
  }
}

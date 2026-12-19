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
import { completeJobFenced, createJob, failJob, heartbeatJob } from './jobs.js';
import { stopGateActive } from './stop-gate.js';
import { workspaceMediaRoot } from './media-workspace.js';
import { loadManifest, verifyManifest } from './hyperframes-manifest.js';
import { hyperframesRenderPayloadSchema } from './hyperframes-contract.js';
import { runHyperframesRender } from './hyperframes-runtime.js';
import {
  hyperframesBudgetDecision,
  releaseHyperframesBudget,
  settleHyperframesBudgetTx,
} from './hyperframes-budget-reservations.js';

const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const HYPERFRAMES_RUNTIME_MANIFEST_PATH = 'docs/security/hyperframes/runtime-manifest.local-crostini.json';

/**
 * Reserve the job deadline must keep on top of the render deadline: process
 * startup/teardown, the ffprobe quality gate, hashing and the database writes
 * after the render. Below that the job would be reaped as JOB_TIMEOUT while the
 * render is still inside its own budget.
 */
export const HYPERFRAMES_JOB_TIMEOUT_RESERVE_MS = 30_000;

export const hyperframesJobPayloadSchema = z
  .object({
    render: hyperframesRenderPayloadSchema,
    sourceMediaName: z.string().regex(SAFE_NAME).optional(),
    timeoutMs: z.number().int().min(10_000).max(3_600_000).default(300_000),
  }).strict()
  .refine((value) => value.timeoutMs >= value.render.timeoutMs + HYPERFRAMES_JOB_TIMEOUT_RESERVE_MS, {
    path: ['timeoutMs'],
    message:
      'JOB_TIMEOUT_TOO_LOW: timeoutMs must be >= render.timeoutMs + '
      + `${HYPERFRAMES_JOB_TIMEOUT_RESERVE_MS} (reserve for startup, quality gate and settlement)`,
  });

export type HyperframesJobPayload = z.infer<typeof hyperframesJobPayloadSchema>;

type HyperframesJob = {
  id: string;
  leaseId: string | null;
  attempts?: number;
  payload: unknown;
};

function getJobInput(payload: unknown): unknown {
  if (typeof payload === 'object' && payload !== null && !Array.isArray(payload) && 'input' in payload) {
    return (payload as Record<string, unknown>).input;
  }
  return payload;
}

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

/**
 * B4: register the render output in the workspace data model.
 *
 * Runs inside the fenced completion transaction, therefore only for the single
 * attempt that actually owns the lease. Idempotency anchor is
 * (workspaceId, type, url): the output path already encodes job id, lease id and
 * a nonce and is created with a no-clobber hard link, so it identifies exactly
 * one render attempt. `AssetVersion` has no jobId/sha256 column; the job link and
 * the content hash are recorded in the `hyperframes_render_succeeded` audit that
 * is written in the same transaction.
 *
 * Exported so the registration (and its idempotency) can be verified directly
 * without a render-capable runtime.
 */
export async function registerHyperframesRenderOutput(params: {
  tx: any;
  workspaceId: string;
  jobId: string;
  workerId: string;
  attempts: number | null;
  workspaceRoot: string;
  result: { outputPath: string; bytes: number; sha256: string; profile?: string | null; evidence?: any };
}): Promise<void> {
  const { tx, workspaceId, jobId, workerId, attempts, workspaceRoot, result } = params;
  const relativeOutput = path.relative(workspaceRoot, result.outputPath).split(path.sep).join('/');
  const evidence = (result.evidence ?? {}) as any;
  const manifest = evidence.manifest ?? null;
  const quality = evidence.quality ?? null;

  // Defensive: the fence already guarantees a single applied completion, this
  // only protects against a future caller reusing an output path.
  const existing = await tx.assetVersion.findFirst({
    where: { workspaceId, type: 'hyperframes_render', url: relativeOutput },
    select: { id: true },
  });
  if (existing) return;

  const asset = await tx.assetVersion.create({
    data: {
      workspaceId,
      title: path.basename(result.outputPath).slice(0, 200),
      type: 'hyperframes_render',
      url: relativeOutput,
      // Not released: a render output is registered evidence, never a publish decision.
      status: 'rendered',
      version: 1,
    },
  });

  await writeAuditEvent({
    workspaceId,
    userId: null,
    runId: null,
    type: 'hyperframes_render_succeeded',
    actor: workerId,
    tx,
    data: {
      jobId,
      assetVersionId: asset.id,
      outputPath: relativeOutput,
      bytes: result.bytes,
      sha256: result.sha256,
      profile: result.profile ?? null,
      attempts,
      manifest,
      quality,
      releaseIntent: 'NOT_RELEASED',
    },
  });
}

export async function executeHyperframesRenderJob(
  workspaceId: string,
  job: HyperframesJob,
  workerId: string,
  leaseTtlMs: number,
): Promise<{ outcome: 'succeeded' | 'retry' | 'failed'; error?: string }> {
  const leaseId = String(job.leaseId ?? '');
  const jobId = String(job.id);
  const attempts = Number.isSafeInteger(Number(job.attempts)) && Number(job.attempts) > 0
    ? Number(job.attempts)
    : null;
  const parsed = hyperframesJobPayloadSchema.safeParse(getJobInput(job.payload));
  if (!parsed.success) {
    await failJob(jobId, { error: 'INVALID_INPUT', retryable: false }, { workspaceId, workerId, leaseId } as any, undefined).catch(() => undefined);
    return { outcome: 'failed', error: 'INVALID_INPUT' };
  }
  if (attempts === null) {
    await failJob(jobId, { error: 'INVALID_ATTEMPT', retryable: false }, { workspaceId, workerId, leaseId } as any, undefined).catch(() => undefined);
    return { outcome: 'failed', error: 'INVALID_ATTEMPT' };
  }
  const input = parsed.data;
  const heartbeat = async () => {
    // Fail-closed: a heartbeat that cannot be written must surface (the runtime
    // monitor aborts as LEASE_LOST), never be swallowed.
    await heartbeatJob(jobId, leaseId, workerId, { workspaceId, extendMs: leaseTtlMs });
  };
  const leaseValid = async (): Promise<boolean> => {
    return withWorkspaceTransaction(workspaceId, async (tx) => {
      const now = new Date();
      const rows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM "Job" WHERE id = ${jobId} AND "workspaceId" = ${workspaceId}
          AND "leaseId" = ${leaseId} AND "leaseOwner" = ${workerId}
          AND status = 'RUNNING' AND "leaseExpiresAt" > ${now} FOR UPDATE
      `;
      return rows.length === 1;
    }).catch(() => false); // fail-closed
  };

  try {
    await assertCanExecute(workspaceId);
    await heartbeat();

    // Mandatory runtime verification (fail-closed). HyperFrames missing => BLOCKED, not success.
    const manifestPath = path.resolve(process.cwd(), HYPERFRAMES_RUNTIME_MANIFEST_PATH);
    const manifest = loadManifest(manifestPath);
    const required = ['hyperframes', 'ffmpeg', 'ffprobe', 'chromium', 'bwrap', 'prlimit', 'node'];
    const verification = await verifyManifest(manifest, required);
    if (!verification.ok) {
      const error = `RUNTIME_NOT_VERIFIED:${verification.errors.join(',')}`;
      await writeAuditEvent({ workspaceId, userId: null, runId: null, type: 'hyperframes_render_blocked', actor: workerId, data: { jobId, error, errors: verification.errors, releaseIntent: 'NOT_RELEASED' } } as any).catch(() => undefined);
      await failJob(jobId, { error, retryable: false }, { workspaceId, workerId, leaseId } as any, undefined).catch(() => undefined);
      return { outcome: 'failed', error };
    }

    // Real render path is only reachable when manifest verifies all required binaries.
    // `workspaceMediaPath(workspaceId, '')` rejects an empty name (INVALID_MEDIA_NAME);
    // the render root is the workspace media root itself.
    const workspaceRoot = workspaceMediaRoot(workspaceId);
    const result = await runHyperframesRender(input.render, {
      jobId,
      leaseId,
      workspaceRoot,
      isStopRequested: async () => stopGateActive(),
      checkKillSwitchActive: async () => withWorkspaceTransaction(workspaceId, (tx: any) => isKillSwitchActive(workspaceId, tx)),
      isLeaseValid: leaseValid,
      onHeartbeat: heartbeat,
      getBudgetDecision: () => hyperframesBudgetDecision(workspaceId, jobId, attempts),
      manifestPath,
      requiredManifestBinaries: required,
      ffprobePath: manifest.binaries.ffprobe?.path ?? undefined,
      enforceSandbox: true,
      requireManifest: true,
      requireFfprobe: true,
    });

    if (!result.ok) {
      const error = String(result.error ?? 'RENDER_FAILED');
      if (error === 'LEASE_LOST') {
        await releaseHyperframesBudget(workspaceId, jobId, attempts);
        return { outcome: 'failed', error };
      }
      await failJob(jobId, { error, retryable: false }, { workspaceId, workerId, leaseId } as any, undefined).catch(() => undefined);
      return { outcome: 'failed', error };
    }

    await assertCanExecute(workspaceId);
    if (!(await leaseValid())) {
      await releaseHyperframesBudget(workspaceId, jobId, attempts);
      return { outcome: 'failed', error: 'LEASE_LOST' };
    }

    // B5 + B4: the fenced completion carries the output registration and the
    // success audit in the same transaction. `applied === false` means the lease
    // was lost: no success signal, no result payload, no asset, no success audit.
    const completion = await completeJobFenced(jobId, {
      workspaceId,
      workerId,
      leaseId,
      data: { ...result, releaseIntent: 'NOT_RELEASED' },
      onApplied: async (tx) => {
        await settleHyperframesBudgetTx(tx, workspaceId, jobId, attempts, Number(result.bytes ?? 0));
        await registerHyperframesRenderOutput({
          tx,
          workspaceId,
          jobId,
          workerId,
          attempts,
          workspaceRoot,
          result: result as any,
        });
      },
    });
    if (!completion.applied) {
      await releaseHyperframesBudget(workspaceId, jobId, attempts);
      await writeAuditEvent({
        workspaceId,
        userId: null,
        runId: null,
        type: 'hyperframes_render_lease_lost',
        actor: workerId,
        data: {
          jobId,
          reason: 'LEASE_LOST',
          outputPath: null,
          sha256: String((result as any).sha256 ?? ''),
          registered: false,
          releaseIntent: 'NOT_RELEASED',
        },
      }).catch(() => undefined);
      return { outcome: 'failed', error: 'LEASE_LOST' };
    }
    return { outcome: 'succeeded' };
  } catch (e: any) {
    const error = String(e?.code ?? e?.message ?? e);
    if (error === 'LEASE_LOST') {
      await releaseHyperframesBudget(workspaceId, jobId, attempts).catch(() => undefined);
      return { outcome: 'failed', error };
    }
    const retryable = error !== 'STOP_ACTIVE' && error !== 'KILL_SWITCH_ACTIVE' && !error.startsWith('RUNTIME_NOT_VERIFIED');
    await failJob(jobId, { error, retryable }, { workspaceId, workerId, leaseId } as any, undefined).catch(() => undefined);
    return { outcome: retryable ? 'retry' : 'failed', error };
  }
}

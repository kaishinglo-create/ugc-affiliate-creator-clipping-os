import { randomUUID } from 'node:crypto';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { writeAuditEvent } from '../lib/audit.js';
import { isKillSwitchActive } from '../lib/security.js';
import { newSpan, trace } from './qa-trace.js';
import { stopGateActive } from './stop-gate.js';
import { releaseHyperframesBudgetTx, reserveHyperframesBudgetTx } from './hyperframes-budget-reservations.js';

export const DEFAULT_JOB_MAX_ATTEMPTS = 3;
export const DEFAULT_JOB_LEASE_TTL_MS = 30_000;
export const DEFAULT_JOB_TIMEOUT_MS = 300_000;
export const DEFAULT_JOB_SCHEDULER_BATCH_SIZE = 10;
export const DEFAULT_JOB_WORKER_CONCURRENCY = 1;

export type JobStatusValue =
  | 'QUEUED'
  | 'RUNNING'
  | 'RETRY_WAIT'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'CANCELLED'
  | 'DEAD_LETTER'
  | 'WAITING_FOR_APPROVAL';

export type JobTypeValue = 'WORKFLOW_RUN' | 'AGENT_TASK' | 'CONTENT_DISCOVERY' | 'PHASE_G_PIPELINE' | 'REMOTION_RENDER' | 'HYPERFRAMES_RENDER';

export interface CreateJobInput {
  workspaceId: string;
  type: JobTypeValue;
  category?: string | null;
  priority?: number;
  payload: unknown;
  idempotencyKey?: string | null;
  maxAttempts?: number;
  runAt?: Date | null;
  timeoutMs?: number | null;
  timeoutAt?: Date | null;
  parentJobId?: string | null;
  workflowRunId?: string | null;
  agentTaskId?: string | null;
}

export interface ClaimJobsOptions {
  now?: Date;
  limit?: number;
  leaseTtlMs?: number;
  workerId?: string;
  priorityBoost?: number;
  /** Restrict claiming to these job types. Omitting it keeps the historical behaviour (all types). */
  types?: JobTypeValue[];
}

export interface HeartbeatOptions {
  extendMs?: number;
  now?: Date;
  workspaceId: string;
}

export interface FailJobInput {
  error?: string;
  retryable?: boolean;
  nextRunAt?: Date | null;
  maxAttempts?: number;
  leaseId?: string | null;
  workerId?: string | null;
  claimId?: string | null;
  leaseOwner?: string | null;
  timeout?: boolean;
  permanent?: boolean;
}

export interface JobActionOptions {
  reason?: string | null;
  actor?: string | null;
  leaseId?: string | null;
  workerId?: string | null;
  data?: unknown;
  error?: string | null;
  workspaceId: string;
}

/**
 * Result of a fenced terminal transition (currently `completeJobFenced`).
 * `applied === false` means the fenced UPDATE matched no row (stale lease,
 * expired lease, wrong owner or the job already reached a terminal state), so
 * the caller must NOT report success and must NOT register side effects.
 */
export interface CompleteJobResult {
  applied: boolean;
  job: any;
}

export interface CompleteJobOptions extends JobActionOptions {
  /**
   * Runs inside the same transaction as the fenced transition and only when the
   * fence applied to exactly one row. Throwing rolls the whole thing back.
   */
  onApplied?: (tx: any, job: any) => Promise<void>;
}

export interface RequeueOptions {
  actor?: string | null;
  reason?: string | null;
  maxAttempts?: number;
  leaseId?: string | null;
  workerId?: string | null;
  workspaceId: string;
}

export interface SchedulerOptions {
  now?: Date;
  workspaceId?: string | null;
  workerId?: string;
  batchSize?: number;
  limit?: number;
  leaseTtlMs?: number;
}

export type JobLeaseInfo = {
  leaseId: string | null;
  leaseOwner: string | null;
  leaseExpiresAt: Date | null;
  heartbeatAt: Date | null;
};

function toNow(input?: Date | null): Date {
  if (input instanceof Date && Number.isFinite(input.getTime())) return input;
  return new Date();
}

function sanitizeJobError(error: unknown): string {
  const normalized = String(error ?? 'UNKNOWN_ERROR')
    .replace(/\r/g, ' ')
    .trim()
    .slice(0, 4_000);
  return normalized
    .replace(/(password|passwd|token|secret|api[_-]?key|authorization)\s*[:=]\s*[^\s,;]+/gi, '$1:[REDACTED]');
}

function normalizeLeaseResult(row: any): any {
  if (!row) return row;
  return row;
}

function leaseMatches(job: any, leaseId?: string | null, workerId?: string | null): boolean {
  if (!job) return false;
  if (leaseId && job.leaseId !== leaseId) return false;
  if (workerId && job.leaseOwner !== workerId) return false;
  return true;
}

/**
 * Reserved top-level payload namespace for scheduler metadata.
 *
 * The Job table has no column for "how long may one attempt run"; only the
 * absolute deadline `timeoutAt` exists. To arm that deadline at claim time (and
 * not at enqueue time) the requested duration has to survive the queue → the
 * reserved payload key is the only durable place available without a schema
 * migration. Domain payloads keep their shape: consumers read `payload.input`
 * (or their own keys) and a Zod object strips the unknown top-level key.
 */
const JOB_PAYLOAD_SCHEDULER_KEY = '__scheduler';

function normalizeTimeoutMs(value: unknown): number | null {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.trunc(n);
}

function withSchedulerTimeout(payload: unknown, timeoutMs: number | null): unknown {
  if (timeoutMs === null) return payload;
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return payload;
  return { ...(payload as Record<string, unknown>), [JOB_PAYLOAD_SCHEDULER_KEY]: { timeoutMs } };
}

/** Read the per-attempt timeout duration that `createJob` stored for the scheduler. */
export function getJobSchedulerTimeoutMs(payload: unknown): number | null {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return null;
  const meta = (payload as Record<string, unknown>)[JOB_PAYLOAD_SCHEDULER_KEY];
  if (typeof meta !== 'object' || meta === null || Array.isArray(meta)) return null;
  return normalizeTimeoutMs((meta as Record<string, unknown>).timeoutMs);
}

function withJobResult(payload: unknown, result: unknown): Record<string, unknown> {
  if (typeof payload === 'object' && payload !== null && !Array.isArray(payload)) {
    return { ...(payload as Record<string, unknown>), result };
  }
  return { input: payload, result };
}

function transitionAllowed(from: string, to: string): boolean {
  const transitions: Record<string, string[]> = {
    QUEUED: ['RUNNING', 'CANCELLED', 'FAILED'],
    RUNNING: ['SUCCEEDED', 'FAILED', 'CANCELLED', 'RETRY_WAIT', 'DEAD_LETTER', 'WAITING_FOR_APPROVAL'],
    RETRY_WAIT: ['RUNNING', 'CANCELLED', 'FAILED'],
    WAITING_FOR_APPROVAL: ['QUEUED', 'RUNNING', 'FAILED', 'CANCELLED'],
    SUCCEEDED: [],
    FAILED: [],
    CANCELLED: [],
    DEAD_LETTER: ['QUEUED'],
  };
  return (transitions[from] ?? []).includes(to);
}

export async function createJob(input: CreateJobInput, transaction?: any): Promise<any> {
  if (String(input.type) === 'CLIPFORGE_RENDER') throw new Error('CLIPFORGE_DISPATCH_DISABLED');
  const create = async (tx: any) => {
    if (input.idempotencyKey) {
      const existing = await tx.job.findUnique({
        where: {
          workspaceId_idempotencyKey: { workspaceId: input.workspaceId, idempotencyKey: input.idempotencyKey },
        },
      });
      if (existing) return existing;
    }

    const now = new Date();
    const runAt = input.runAt ? toNow(input.runAt) : now;
    // B3: the wall-clock deadline is armed by the CLAIM, never by the enqueue.
    // An enqueue-time deadline burns the budget while the job waits in the queue
    // and — because nothing used to reset it — left `timeoutAt < now` behind
    // after a retry, which made the job permanently unclaimable (zombie).
    // The requested duration is stored in the payload instead and re-armed for
    // every attempt. An explicit absolute `timeoutAt` is translated into the
    // equivalent duration from enqueue (no caller passes it today).
    const requestedTimeoutMs = normalizeTimeoutMs(input.timeoutMs)
      ?? (input.timeoutAt ? normalizeTimeoutMs(toNow(input.timeoutAt).getTime() - now.getTime()) : null);
    const payload = withSchedulerTimeout(input.payload, requestedTimeoutMs);

    // Workspace isolation: never allow cross-workspace references.
    if (input.parentJobId) {
      const parent = await tx.job.findFirst({ where: { id: input.parentJobId, workspaceId: input.workspaceId }, select: { id: true } });
      if (!parent) throw new Error('JOB_PARENT_NOT_FOUND');
    }
    if (input.workflowRunId) {
      const run = await tx.workflowRun.findFirst({ where: { id: input.workflowRunId, workspaceId: input.workspaceId }, select: { id: true } });
      if (!run) throw new Error('WORKFLOW_RUN_NOT_FOUND');
    }
    if (input.agentTaskId) {
      const task = await tx.agentTask.findFirst({ where: { id: input.agentTaskId, workspaceId: input.workspaceId }, select: { id: true } });
      if (!task) throw new Error('AGENT_TASK_NOT_FOUND');
    }

    // Idempotency race: two concurrent tx may both miss the pre-check and
    // collide on the unique (workspaceId,idempotencyKey). A plain catch is not
    // enough in PostgreSQL because the constraint error aborts the transaction.
    // Use a savepoint so we can recover by reading the existing row without
    // poisoning the caller's outer transaction. No blind write retry.
    const savepoint = input.idempotencyKey ? `job_idem_${randomUUID().replace(/-/g, '')}` : null;
    let savepointCreated = false;
    if (savepoint) {
      try {
        await tx.$executeRawUnsafe(`SAVEPOINT ${savepoint}`);
        savepointCreated = true;
      } catch (savepointErr) {
        // Without a savepoint we cannot recover from a P2002 without risking an
        // aborted-transaction follow-up query. Fail controlled before create.
        const err = new Error('JOB_IDEMPOTENCY_SAVEPOINT_UNAVAILABLE');
        (err as any).cause = savepointErr;
        throw err;
      }
    }
    try {
      const created = await tx.job.create({
        data: {
          workspaceId: input.workspaceId,
          type: input.type,
          category: input.category ?? null,
          status: 'QUEUED',
          priority: Number.isFinite(Number(input.priority)) ? Number(input.priority) : 0,
          payload,
          idempotencyKey: input.idempotencyKey ?? null,
          maxAttempts: input.maxAttempts && input.maxAttempts > 0 ? input.maxAttempts : DEFAULT_JOB_MAX_ATTEMPTS,
          parentJobId: input.parentJobId ?? null,
          workflowRunId: input.workflowRunId ?? null,
          agentTaskId: input.agentTaskId ?? null,
          runAt,
          timeoutAt: null,
        },
      });
      if (savepointCreated && savepoint) {
        await tx.$executeRawUnsafe(`RELEASE SAVEPOINT ${savepoint}`);
      }
      return created;
    } catch (e: any) {
      if (savepointCreated && savepoint) {
        try {
          await tx.$executeRawUnsafe(`ROLLBACK TO SAVEPOINT ${savepoint}`);
          await tx.$executeRawUnsafe(`RELEASE SAVEPOINT ${savepoint}`);
        } catch (savepointErr) {
          // Do not run recovery queries on a possibly aborted transaction.
          const err = new Error('JOB_IDEMPOTENCY_SAVEPOINT_RECOVERY_FAILED');
          (err as any).cause = savepointErr;
          (err as any).originalError = e;
          throw err;
        }
      }
      const isP2002 = e?.code === 'P2002' || String(e?.message ?? '').includes('Unique constraint');
      const target = e?.meta?.target;
      const targetFields = Array.isArray(target) ? target.map(String) : (typeof target === 'string' ? [target] : []);
      const isIdempotencyConstraint = targetFields.length === 0
        ? String(e?.message ?? '').includes('workspaceId_idempotencyKey')
        : targetFields.includes('workspaceId') && targetFields.includes('idempotencyKey');
      if (input.idempotencyKey && isP2002 && isIdempotencyConstraint && savepointCreated) {
        const existing = await tx.job.findUnique({
          where: {
            workspaceId_idempotencyKey: { workspaceId: input.workspaceId, idempotencyKey: input.idempotencyKey },
          },
        });
        if (existing) return existing;
      }
      throw e;
    }
  };
  return transaction ? create(transaction) : withWorkspaceTransaction(input.workspaceId, create);
}

function withJobTransaction<T>(transaction: any, workspaceId: string, work: (tx: any) => Promise<T>): Promise<T> {
  return transaction ? work(transaction) : withWorkspaceTransaction(workspaceId, work);
}

async function readJob(jobId: string, workspaceId: string): Promise<any> {
  // Job rows are protected by forced RLS, so every read must be workspace-scoped.
  if (!workspaceId) return null;
  return withWorkspaceTransaction(workspaceId, (tx) =>
    tx.job.findFirst({ where: { id: jobId, workspaceId } })
  );
}

export async function getJob(jobId: string, workspaceIdOrOpts: string | { workspaceId: string }): Promise<any> {
  const workspaceId = typeof workspaceIdOrOpts === 'string'
    ? workspaceIdOrOpts
    : workspaceIdOrOpts?.workspaceId;
  if (!workspaceId) return null;
  const job = await readJob(jobId, workspaceId);
  if (job && job.workspaceId !== workspaceId) return null;
  return job;
}

export async function getJobs(workspaceId: string, filters: any = {}): Promise<any[]> {
  return withWorkspaceTransaction(workspaceId, async (tx) => {
    const where: any = { workspaceId };
    if (filters?.status) where.status = filters.status;
    if (filters?.type) where.type = filters.type;
    if (filters?.workflowRunId) where.workflowRunId = filters.workflowRunId;
    if (filters?.agentTaskId) where.agentTaskId = filters.agentTaskId;
    return tx.job.findMany({
      where,
      orderBy: [{ priority: 'desc' }, { runAt: 'asc' }, { createdAt: 'asc' }],
      take: Number.isFinite(Number(filters?.limit)) ? Number(filters.limit) : undefined,
      skip: Number.isFinite(Number(filters?.offset)) ? Number(filters.offset) : undefined,
    });
  });
}

export async function listJobs(workspaceId: string, filters: any = {}): Promise<any[]> {
  return getJobs(workspaceId, filters);
}

export async function claimJob(workspaceId: string, workerId: string, opts: ClaimJobsOptions = {}): Promise<any | null> {
  const rows = await claimDueJobs(workspaceId, workerId, { ...opts, limit: 1 });
  return rows.length > 0 ? rows[0] : null;
}

export async function claimDueJobs(workspaceId: string, workerId: string, opts: ClaimJobsOptions = {}): Promise<any[]> {
  // STOP blocks every new claim. Settlement, heartbeat, cancellation and
  // crash recovery remain available so already-running work can shut down safely.
  const now = toNow(opts.now);
  if (stopGateActive()) {
    await withWorkspaceTransaction(workspaceId, tx => recoverWorkspaceExpiredJobs(tx, workspaceId, now));
    return [];
  }
  const limit = Math.max(1, Math.min(100, Number(opts.limit ?? 1) || 1));
  const leaseTtlMs = Math.max(1, Number(opts.leaseTtlMs ?? DEFAULT_JOB_LEASE_TTL_MS) || DEFAULT_JOB_LEASE_TTL_MS);

  const killActive = await withWorkspaceTransaction(workspaceId, async (tx) => {
    await recoverWorkspaceExpiredJobs(tx, workspaceId, now);
    return isKillSwitchActive(workspaceId, tx);
  });
  if (killActive) return [];

  const leaseId = randomUUID();
  const leaseExpiresAt = new Date(now.getTime() + leaseTtlMs);
  // Discovery jobs are reserved for the engine, which opts in explicitly.
  const typeFilter = (opts.types?.length ? opts.types : ['WORKFLOW_RUN', 'AGENT_TASK']).join(',');

  const rows = await withWorkspaceTransaction(workspaceId, async (tx) => {
    // Second, immediate check closes the window between the first gate and
    // the write that takes ownership of a job.
    if (stopGateActive()) return [];
    const claimed = await tx.$queryRaw<any[]>`
      UPDATE "Job" AS j
      SET status = 'RUNNING'::"JobStatus",
          "startedAt" = COALESCE(j."startedAt", ${now}),
          "leaseId" = ${leaseId},
          "leaseOwner" = ${workerId},
          "leaseExpiresAt" = ${leaseExpiresAt},
          "attempts" = j."attempts" + 1,
          "timeoutAt" = CASE
            WHEN jsonb_typeof(j."payload" -> '__scheduler' -> 'timeoutMs') = 'number'
              THEN ${now}::timestamptz + ((j."payload" -> '__scheduler' ->> 'timeoutMs')::double precision * interval '1 millisecond')
            ELSE NULL
          END,
          "updatedAt" = ${now}
      WHERE j."id" IN (
        SELECT k."id"
        FROM "Job" AS k
        WHERE k."workspaceId" = ${workspaceId}
          AND (${typeFilter} = '' OR k."type"::text = ANY (string_to_array(${typeFilter}, ',')))
          AND k."type"::text <> 'CLIPFORGE_RENDER'
          AND k."status"::text IN ('QUEUED', 'RETRY_WAIT')
          AND k."runAt" <= ${now}
          AND (k."leaseExpiresAt" IS NULL OR k."leaseExpiresAt" < ${now})
          AND (
            k."timeoutAt" IS NULL OR k."timeoutAt" > ${now}
          )
        ORDER BY k."priority" DESC, k."runAt" ASC, k."createdAt" ASC
        LIMIT ${limit}
        FOR UPDATE SKIP LOCKED
      )
      RETURNING j.*;
    `;
    const accepted: any[] = [];
    for (const job of claimed) {
      if (job.type !== 'HYPERFRAMES_RENDER') {
        accepted.push(job);
        continue;
      }
      let reservation: Awaited<ReturnType<typeof reserveHyperframesBudgetTx>>;
      try {
        reservation = await reserveHyperframesBudgetTx(tx, workspaceId, job.id, Number(job.attempts), job.payload);
      } catch (error) {
        if (error instanceof Error && error.message === 'HYPERFRAMES_BUDGET_INPUT_INVALID') {
          await tx.job.updateMany({
            where: { id: job.id, workspaceId, status: 'RUNNING', leaseId, leaseOwner: workerId },
            data: {
              status: 'FAILED',
              lastError: 'HYPERFRAMES_BUDGET_INPUT_INVALID',
              finishedAt: now,
              leaseId: null,
              leaseOwner: null,
              leaseExpiresAt: null,
              heartbeatAt: null,
              timeoutAt: null,
              updatedAt: now,
            },
          });
          continue;
        }
        throw error;
      }
      if (reservation.allowed) {
        accepted.push(job);
        continue;
      }
      // Quota exhaustion is a wait condition, not a render attempt. Undo this
      // claim in the same transaction so attempts and leases remain truthful.
      await tx.job.updateMany({
        where: { id: job.id, workspaceId, status: 'RUNNING', leaseId, leaseOwner: workerId },
        data: {
          status: 'QUEUED',
          attempts: Math.max(0, Number(job.attempts) - 1),
          leaseId: null,
          leaseOwner: null,
          leaseExpiresAt: null,
          heartbeatAt: null,
          timeoutAt: null,
          updatedAt: now,
        },
      });
    }
    return accepted;
  });

  return Array.isArray(rows) ? rows.map(normalizeLeaseResult) : [];
}

export async function recoverExpiredJobs(workspaceId: string, opts?: { now?: Date; scope?: string } | Date): Promise<void> {
  if (!workspaceId) return;
  const options = opts instanceof Date ? { now: opts } : (opts ?? {});
  const now = toNow(options.now);
  await withWorkspaceTransaction(workspaceId, async (tx) => {
    await recoverWorkspaceExpiredJobs(tx, workspaceId, now);
  });
}

async function recoverWorkspaceExpiredJobs(tx: any, workspaceId: string, now: Date): Promise<void> {
  const expired = await tx.$queryRaw<Array<{ id: string; attempts: number; type: string }>>`
    SELECT id, attempts, type::text AS type FROM "Job"
    WHERE "workspaceId" = ${workspaceId}
      AND status = 'RUNNING'::"JobStatus"
      AND (
        ("leaseExpiresAt" IS NOT NULL AND "leaseExpiresAt" < ${now})
        OR ("timeoutAt" IS NOT NULL AND "timeoutAt" < ${now})
      )
    FOR UPDATE
  `;
  for (const job of expired) {
    if (job.type === 'HYPERFRAMES_RENDER' && Number(job.attempts) > 0) {
      await releaseHyperframesBudgetTx(tx, workspaceId, job.id, Number(job.attempts));
    }
  }
  await tx.$executeRaw`
    UPDATE "Job"
    SET status = CASE WHEN attempts >= "maxAttempts" THEN 'DEAD_LETTER'::"JobStatus" ELSE 'RETRY_WAIT'::"JobStatus" END,
        "runAt" = CASE WHEN attempts >= "maxAttempts" THEN "runAt" ELSE ${now} END,
        "finishedAt" = CASE WHEN attempts >= "maxAttempts" THEN ${now} ELSE "finishedAt" END,
        "lastError" = CASE WHEN "lastError" IS NULL THEN 'LEASE_EXPIRED' ELSE "lastError" END,
        "leaseId" = NULL,
        "leaseOwner" = NULL,
        "leaseExpiresAt" = NULL,
        "heartbeatAt" = NULL,
        "timeoutAt" = NULL,
        "updatedAt" = ${now}
    WHERE "workspaceId" = ${workspaceId}
      AND status = 'RUNNING'::"JobStatus"
      AND "leaseExpiresAt" IS NOT NULL
      AND "leaseExpiresAt" < ${now}
  `;

  await tx.$executeRaw`
    UPDATE "Job"
    SET status = CASE WHEN attempts >= "maxAttempts" THEN 'DEAD_LETTER'::"JobStatus" ELSE 'RETRY_WAIT'::"JobStatus" END,
        "runAt" = CASE WHEN attempts >= "maxAttempts" THEN "runAt" ELSE ${now} END,
        "finishedAt" = CASE WHEN attempts >= "maxAttempts" THEN ${now} ELSE "finishedAt" END,
        "lastError" = 'JOB_TIMEOUT',
        "leaseId" = NULL,
        "leaseOwner" = NULL,
        "leaseExpiresAt" = NULL,
        "heartbeatAt" = NULL,
        "timeoutAt" = NULL,
        "updatedAt" = ${now}
    WHERE "workspaceId" = ${workspaceId}
      AND status = 'RUNNING'::"JobStatus"
      AND "timeoutAt" IS NOT NULL
      AND "timeoutAt" < ${now}
  `;
}

export async function heartbeatJob(jobId: string, leaseId: string, workerId: string, opts: HeartbeatOptions, transaction?: any): Promise<any> {
  const requestedWorkspaceId = opts.workspaceId ?? null;
  if (!requestedWorkspaceId) return null;
  const job = transaction
    ? await transaction.job.findFirst({ where: { id: jobId, workspaceId: requestedWorkspaceId } })
    : await readJob(jobId, requestedWorkspaceId);
  if (!job) return null;
  if (job.status !== 'RUNNING') return job;
  if (!leaseMatches(job, leaseId, workerId)) return job;
  const now = toNow(opts.now);
  if (job.leaseExpiresAt && job.leaseExpiresAt < now) return job;

  const renewedUntil = new Date(now.getTime() + (opts.extendMs ?? DEFAULT_JOB_LEASE_TTL_MS));
  const result: any = await withJobTransaction(transaction, job.workspaceId, (tx) =>
    tx.job.updateMany({
      where: {
        id: jobId,
        workspaceId: job.workspaceId,
        status: 'RUNNING',
        leaseId,
        leaseOwner: workerId,
        leaseExpiresAt: { gte: now },
      },
      data: {
        heartbeatAt: now,
        leaseExpiresAt: renewedUntil,
        updatedAt: now,
      },
    })
  );
  if (result.count !== 1) {
    return withJobTransaction(transaction, job.workspaceId, (tx) => tx.job.findUnique({ where: { id: jobId } }));
  }
  return withJobTransaction(transaction, job.workspaceId, (tx) => tx.job.findUnique({ where: { id: jobId } }));
}

/**
 * Fenced completion. Returns `applied: true` only when the fenced UPDATE
 * (id + workspace + status RUNNING + lease id/owner + unexpired lease) matched
 * exactly one row. Callers MUST treat `applied: false` as LEASE_LOST: the job is
 * still RUNNING (or already settled elsewhere) and nothing was written.
 *
 * `opts.onApplied` runs inside the same transaction, so side effects such as
 * asset registration and success audit are atomic with the transition: either
 * the fence applied and everything is recorded, or nothing is.
 */
export async function completeJobFenced(jobId: string, opts: CompleteJobOptions, transaction?: any): Promise<CompleteJobResult> {
  const requestedWorkspaceId = opts.workspaceId ?? null;
  if (!requestedWorkspaceId) return { applied: false, job: null };
  const job = transaction
    ? await transaction.job.findFirst({ where: { id: jobId, workspaceId: requestedWorkspaceId } })
    : await readJob(jobId, requestedWorkspaceId);
  if (!job) return { applied: false, job: null };
  // Idempotent: an already succeeded job is a no-op, not a second success signal.
  if (job.status === 'SUCCEEDED') return { applied: false, job };
  // A job that is waiting for an approval must be resumed through the approval
  // flow, not completed directly.
  if (job.status === 'WAITING_FOR_APPROVAL') return { applied: false, job };
  if (job.status !== 'RUNNING') return { applied: false, job };

  if (job.leaseId) {
    if (!opts.leaseId || !leaseMatches(job, opts.leaseId, opts.workerId)) return { applied: false, job };
  } else if (opts.leaseId && !leaseMatches(job, opts.leaseId, opts.workerId)) {
    return { applied: false, job };
  }

  if (!transitionAllowed(job.status, 'SUCCEEDED')) return { applied: false, job };

  const now = new Date();
  const where: any = { id: jobId, workspaceId: job.workspaceId, status: 'RUNNING' };
  if (opts.leaseId) {
    where.leaseId = opts.leaseId;
    // An expired lease may never complete a job (fencing, not only lease matching).
    where.leaseExpiresAt = { gte: now };
    if (opts.workerId) where.leaseOwner = opts.workerId;
  }

  return withJobTransaction(transaction, job.workspaceId, async (tx) => {
    const result: any = await tx.job.updateMany({
      where,
      data: {
        ...(opts.data === undefined ? {} : { payload: withJobResult(job.payload, opts.data) }),
        status: 'SUCCEEDED',
        finishedAt: now,
        leaseId: null,
        leaseOwner: null,
        leaseExpiresAt: null,
        heartbeatAt: null,
        updatedAt: now,
      },
    });
    const current = await tx.job.findUnique({ where: { id: jobId } });
    if (result.count !== 1) return { applied: false, job: current };
    if (opts.onApplied) await opts.onApplied(tx, current);
    return { applied: true, job: current };
  });
}

/**
 * Backwards-compatible wrapper: returns an object with the job row (legacy contract)
 * and the `applied` flag from the fenced transition. Callers must treat
 * `applied === false` as LEASE_LOST: the job is still RUNNING and nothing was written.
 * Prefer `completeJobFenced` wherever a swallowed fenced failure would be reported as
 * success.
 */
export async function completeJob(jobId: string, opts: JobActionOptions, transaction?: any): Promise<any> {
  const result = await completeJobFenced(jobId, opts as CompleteJobOptions, transaction);
  // Backwards-compatible shape: legacy callers read job fields (status, payload,
  // leaseOwner, ...) directly off the result, while fenced-aware callers read
  // `{ applied, job }`. Return the job merged with both keys so neither breaks.
  if (!result.job) return { applied: result.applied, job: null };
  return { ...result.job, applied: result.applied, job: result.job };
}

export async function failJob(jobId: string, input: FailJobInput | string = {}, opts: JobActionOptions, transaction?: any): Promise<any> {
  const normalizedInput: FailJobInput = typeof input === 'string' ? { error: input } : (input ?? {});
  const mergedOpts: JobActionOptions = { ...normalizedInput, ...opts } as any;
  const requestedWorkspaceId = String(opts.workspaceId ?? "").trim();
  if (!requestedWorkspaceId) return null;

  const job = transaction
    ? await transaction.job.findFirst({ where: { id: jobId, workspaceId: requestedWorkspaceId } })
    : await readJob(jobId, requestedWorkspaceId);
  if (!job) return null;
  if (job.workspaceId !== requestedWorkspaceId) return null;
  if (job.status === 'SUCCEEDED' || job.status === 'CANCELLED' || job.status === 'FAILED' || job.status === 'DEAD_LETTER') return job;
  if (job.status !== 'RUNNING' && job.status !== 'RETRY_WAIT') return job;

  const now = new Date();
  const leaseId = mergedOpts.leaseId ?? normalizedInput.leaseId ?? normalizedInput.claimId ?? null;
  const workerId = mergedOpts.workerId ?? normalizedInput.workerId ?? normalizedInput.leaseOwner ?? null;
  if (job.status === 'RUNNING') {
    if (!leaseId || !workerId || !job.leaseExpiresAt || new Date(job.leaseExpiresAt).getTime() <= now.getTime()) return job;
  }
  if (job.leaseId) {
    if (!leaseId || !leaseMatches(job, leaseId, workerId)) return job;
  } else if (leaseId && !leaseMatches(job, leaseId, workerId)) {
    return job;
  }

  const attempts = job.attempts;
  const maxAttempts = normalizedInput.maxAttempts ?? (mergedOpts as any).maxAttempts ?? job.maxAttempts;
  const retryable = normalizedInput.permanent
    ? false
    : (normalizedInput.retryable ?? true) && !normalizedInput.timeout;
  const error = sanitizeJobError(normalizedInput.error ?? mergedOpts.error ?? mergedOpts.reason ?? 'JOB_FAILED');

  if (job.status === 'RUNNING' && !transitionAllowed(job.status, retryable ? 'RETRY_WAIT' : 'FAILED')) {
    return job;
  }

  const terminalFailure = !retryable || attempts >= maxAttempts;
  const targetStatus = terminalFailure
    ? (retryable && attempts >= maxAttempts ? 'DEAD_LETTER' : 'FAILED')
    : 'RETRY_WAIT';

  if (!transitionAllowed(job.status, targetStatus)) return job;

  const base: any = {
    attempts,
    lastError: error,
    leaseId: null,
    leaseOwner: null,
    leaseExpiresAt: null,
    heartbeatAt: null,
    // B3: a requeued or dead job must not keep a deadline from a previous
    // attempt. A stale `timeoutAt < now` makes the claim filter skip the job
    // forever (RETRY_WAIT zombie). The claim re-arms a fresh deadline.
    timeoutAt: null,
    updatedAt: now,
  };

  if (terminalFailure) {
    const fencedWhere: any = { id: jobId, workspaceId: job.workspaceId, status: job.status };
    if (leaseId) {
      fencedWhere.leaseId = leaseId;
      if (workerId) fencedWhere.leaseOwner = workerId;
    }
    if (job.status === 'RUNNING') fencedWhere.leaseExpiresAt = { gt: now };
    const terminalUpdate: any = await withJobTransaction(transaction, job.workspaceId, async (tx) => {
      const update = await tx.job.updateMany({
        where: fencedWhere,
        data: {
          ...base,
          status: targetStatus,
          finishedAt: now,
        },
      });
      if (update.count === 1 && job.type === 'HYPERFRAMES_RENDER' && attempts > 0) {
        await releaseHyperframesBudgetTx(tx, job.workspaceId, job.id, attempts);
      }
      return update;
    });
    if (terminalUpdate.count !== 1) {
      return withJobTransaction(transaction, job.workspaceId, (tx) => tx.job.findUnique({ where: { id: jobId } }));
    }
    return withJobTransaction(transaction, job.workspaceId, (tx) => tx.job.findUnique({ where: { id: jobId } }));
  }

  const delay = normalizedInput.nextRunAt
    ? Math.max(0, toNow(normalizedInput.nextRunAt).getTime() - now.getTime())
    : 0;
  const runAt = normalizedInput.nextRunAt
    ? toNow(normalizedInput.nextRunAt)
    : new Date(now.getTime() + (delay > 0 ? delay : computeBackoffMs(attempts)));

  const retryWhere: any = { id: jobId, workspaceId: job.workspaceId, status: job.status };
  if (leaseId) {
    retryWhere.leaseId = leaseId;
    if (workerId) retryWhere.leaseOwner = workerId;
  }
  if (job.status === 'RUNNING') retryWhere.leaseExpiresAt = { gt: now };
  const retryUpdate: any = await withJobTransaction(transaction, job.workspaceId, async (tx) => {
    const update = await tx.job.updateMany({
      where: retryWhere,
      data: {
        ...base,
        status: 'RETRY_WAIT',
        runAt,
        finishedAt: null,
      },
    });
    if (update.count === 1 && job.type === 'HYPERFRAMES_RENDER' && attempts > 0) {
      await releaseHyperframesBudgetTx(tx, job.workspaceId, job.id, attempts);
    }
    return update;
  });
  if (retryUpdate.count !== 1) {
    return withJobTransaction(transaction, job.workspaceId, (tx) => tx.job.findUnique({ where: { id: jobId } }));
  }
  return withJobTransaction(transaction, job.workspaceId, (tx) => tx.job.findUnique({ where: { id: jobId } }));
}

export function computeBackoffMs(attempt: number): number {
  const exp = Math.min(30_000, 1_000 * Math.pow(2, Math.max(0, attempt - 1)));
  return exp + Math.floor(Math.random() * 100);
}

export async function cancelJob(jobId: string, opts: JobActionOptions, transaction?: any): Promise<any> {
  const requestedWorkspaceId = opts.workspaceId ?? null;
  if (!requestedWorkspaceId) return null;
  const job = transaction
    ? await transaction.job.findFirst({ where: { id: jobId, workspaceId: requestedWorkspaceId } })
    : await readJob(jobId, requestedWorkspaceId);
  if (!job) return null;
  if (requestedWorkspaceId && job.workspaceId !== requestedWorkspaceId) return null;
  if (['SUCCEEDED', 'FAILED', 'DEAD_LETTER', 'CANCELLED'].includes(job.status)) return job;

  if (opts.leaseId && !leaseMatches(job, opts.leaseId, opts.workerId)) return job;

  const cancelWhere: any = { id: jobId, workspaceId: job.workspaceId, status: job.status };
  if (opts.leaseId) {
    cancelWhere.leaseId = opts.leaseId;
    if (opts.workerId) cancelWhere.leaseOwner = opts.workerId;
  }
  const cancelUpdate: any = await withJobTransaction(transaction, job.workspaceId, async (tx) => {
    const update = await tx.job.updateMany({
      where: cancelWhere,
      data: {
        status: 'CANCELLED',
        finishedAt: new Date(),
        leaseId: null,
        leaseOwner: null,
        leaseExpiresAt: null,
        heartbeatAt: null,
        lastError: opts.reason ? sanitizeJobError(opts.reason) : job.lastError,
        updatedAt: new Date(),
      },
    });
    if (update.count === 1 && job.type === 'HYPERFRAMES_RENDER' && job.attempts > 0) {
      await releaseHyperframesBudgetTx(tx, job.workspaceId, job.id, job.attempts);
    }
    return update;
  });
  if (cancelUpdate.count !== 1) {
    return withJobTransaction(transaction, job.workspaceId, (tx) => tx.job.findUnique({ where: { id: jobId } }));
  }
  return withJobTransaction(transaction, job.workspaceId, (tx) => tx.job.findUnique({ where: { id: jobId } }));
}

export async function markWaitingForApproval(jobId: string, opts: JobActionOptions, transaction?: any): Promise<any> {
  const requestedWorkspaceId = opts.workspaceId ?? null;
  if (!requestedWorkspaceId) return null;
  const job = transaction
    ? await transaction.job.findFirst({ where: { id: jobId, workspaceId: requestedWorkspaceId } })
    : await readJob(jobId, requestedWorkspaceId);
  if (!job) return null;
  if (requestedWorkspaceId && job.workspaceId !== requestedWorkspaceId) return null;
  if (job.status !== 'RUNNING') return job;

  if (opts.leaseId && !leaseMatches(job, opts.leaseId, opts.workerId)) return job;
  if (!transitionAllowed(job.status, 'WAITING_FOR_APPROVAL')) return job;

  const waitingWhere: any = { id: jobId, workspaceId: job.workspaceId, status: 'RUNNING' };
  if (opts.leaseId) {
    waitingWhere.leaseId = opts.leaseId;
    if (opts.workerId) waitingWhere.leaseOwner = opts.workerId;
  }
  const waitingUpdate: any = await withJobTransaction(transaction, job.workspaceId, (tx) =>
    tx.job.updateMany({
      where: waitingWhere,
      data: {
        status: 'WAITING_FOR_APPROVAL',
        finishedAt: new Date(),
        leaseId: null,
        leaseOwner: null,
        leaseExpiresAt: null,
        heartbeatAt: null,
        // No attempt is running while waiting for approval; the claim re-arms
        // the deadline for the next attempt.
        timeoutAt: null,
        updatedAt: new Date(),
      },
    })
  );
  if (waitingUpdate.count !== 1) {
    const current = await withJobTransaction(transaction, job.workspaceId, (tx) => tx.job.findUnique({ where: { id: jobId } }));
    trace('job.transition', { workspaceId: requestedWorkspaceId, jobId, workerId: opts.workerId ?? null, from: job.status, to: 'WAITING_FOR_APPROVAL', ok: false, currentStatus: (current as any)?.status ?? null });
    return current;
  }
  const updated = await withJobTransaction(transaction, job.workspaceId, (tx) => tx.job.findUnique({ where: { id: jobId } }));
  await writeAuditEvent({
    workspaceId: job.workspaceId,
    runId: null,
    type: 'job_waiting_for_approval',
    tx: transaction,
    actor: opts.actor ?? null,
    data: { workflowRunId: job.workflowRunId, jobId, status: 'WAITING_FOR_APPROVAL', ...(opts.data as any) },
  });
  trace('job.transition', { workspaceId: requestedWorkspaceId, jobId, workerId: opts.workerId ?? null, from: job.status, to: 'WAITING_FOR_APPROVAL', ok: true });
  return updated;
}

export async function resumeAfterApproval(jobId: string, opts: JobActionOptions): Promise<any> {
  const requestedWorkspaceId = opts.workspaceId ?? null;
  if (!requestedWorkspaceId) return null;
  const job = await readJob(jobId, requestedWorkspaceId);
  if (!job) return null;
  if (requestedWorkspaceId && job.workspaceId !== requestedWorkspaceId) return null;
  if (job.status !== 'WAITING_FOR_APPROVAL') return job;

  const resumeUpdate: any = await withWorkspaceTransaction(job.workspaceId, (tx) =>
    tx.job.updateMany({
      where: { id: jobId, workspaceId: job.workspaceId, status: 'WAITING_FOR_APPROVAL' },
      data: {
        status: 'QUEUED',
        finishedAt: null,
        runAt: new Date(),
        leaseId: null,
        leaseOwner: null,
        leaseExpiresAt: null,
        heartbeatAt: null,
        timeoutAt: null,
        updatedAt: new Date(),
      },
    })
  );
  if (resumeUpdate.count !== 1) {
    return withWorkspaceTransaction(job.workspaceId, (tx) => tx.job.findUnique({ where: { id: jobId } }));
  }
  const updated = await withWorkspaceTransaction(job.workspaceId, (tx) => tx.job.findUnique({ where: { id: jobId } }));
  await writeAuditEvent({
    workspaceId: job.workspaceId,
    runId: null,
    type: 'job_resumed_after_approval',
    actor: opts.actor ?? null,
    data: { workflowRunId: job.workflowRunId, jobId, status: 'QUEUED' },
  });
  return updated;
}

export async function rejectJob(jobId: string, opts: JobActionOptions): Promise<any> {
  const requestedWorkspaceId = opts.workspaceId ?? null;
  if (!requestedWorkspaceId) return null;
  const job = await readJob(jobId, requestedWorkspaceId);
  if (!job) return null;
  if (requestedWorkspaceId && job.workspaceId !== requestedWorkspaceId) return null;
  if (job.status !== 'WAITING_FOR_APPROVAL') return job;

  const error = sanitizeJobError(opts.error ?? 'APPROVAL_REJECTED');
  const rejectUpdate: any = await withWorkspaceTransaction(job.workspaceId, (tx) =>
    tx.job.updateMany({
      where: { id: jobId, workspaceId: job.workspaceId, status: 'WAITING_FOR_APPROVAL' },
      data: {
        status: 'FAILED',
        finishedAt: new Date(),
        lastError: error,
        leaseId: null,
        leaseOwner: null,
        leaseExpiresAt: null,
        heartbeatAt: null,
        updatedAt: new Date(),
      },
    })
  );
  if (rejectUpdate.count !== 1) {
    return withWorkspaceTransaction(job.workspaceId, (tx) => tx.job.findUnique({ where: { id: jobId } }));
  }
  const updated = await withWorkspaceTransaction(job.workspaceId, (tx) => tx.job.findUnique({ where: { id: jobId } }));
  await writeAuditEvent({
    workspaceId: job.workspaceId,
    runId: null,
    type: 'approval_rejected',
    actor: opts.actor ?? null,
    data: { workflowRunId: job.workflowRunId, jobId, status: 'FAILED', error },
  });
  return updated;
}

export async function requeueDeadLetterJob(jobId: string, opts: RequeueOptions): Promise<any> {
  const requestedWorkspaceId = opts.workspaceId ?? null;
  if (!requestedWorkspaceId) return null;
  const job = await readJob(jobId, requestedWorkspaceId);
  if (!job) return null;
  if (requestedWorkspaceId && job.workspaceId !== requestedWorkspaceId) return null;
  if (job.status !== 'DEAD_LETTER' && job.status !== 'FAILED' && job.status !== 'CANCELLED') return job;

  const requeueWhere: any = { id: jobId, workspaceId: job.workspaceId, status: job.status };
  const requeueUpdate: any = await withWorkspaceTransaction(job.workspaceId, (tx) =>
    tx.job.updateMany({
      where: requeueWhere,
      data: {
        status: 'QUEUED',
        attempts: 0,
        lastError: null,
        runAt: new Date(),
        finishedAt: null,
        leaseId: null,
        leaseOwner: null,
        leaseExpiresAt: null,
        heartbeatAt: null,
        timeoutAt: null,
        maxAttempts: opts.maxAttempts && opts.maxAttempts > 0 ? opts.maxAttempts : job.maxAttempts,
        updatedAt: new Date(),
      },
    })
  );
  if (requeueUpdate.count !== 1) {
    return withWorkspaceTransaction(job.workspaceId, (tx) => tx.job.findUnique({ where: { id: jobId } }));
  }
  const updated = await withWorkspaceTransaction(job.workspaceId, (tx) => tx.job.findUnique({ where: { id: jobId } }));
  await writeAuditEvent({
    workspaceId: job.workspaceId,
    runId: null,
    type: 'job_requeued',
    actor: opts.actor ?? null,
    data: { workflowRunId: job.workflowRunId, jobId, status: 'QUEUED', reason: opts.reason ?? null },
  });
  return updated;
}

export async function requeueJob(jobId: string, opts: RequeueOptions): Promise<any> {
  return requeueDeadLetterJob(jobId, opts);
}

export async function retryJob(jobId: string, opts: RequeueOptions): Promise<any> {
  return requeueDeadLetterJob(jobId, opts);
}

export async function resumeJob(jobId: string, opts: JobActionOptions): Promise<any> {
  const requestedWorkspaceId = opts.workspaceId ?? null;
  if (!requestedWorkspaceId) return null;
  const job = await readJob(jobId, requestedWorkspaceId);
  if (!job) return null;
  if (requestedWorkspaceId && job.workspaceId !== requestedWorkspaceId) return null;
  if (job.status === 'WAITING_FOR_APPROVAL') return resumeAfterApproval(jobId, { ...opts, workspaceId: job.workspaceId });
  if (job.status === 'DEAD_LETTER' || job.status === 'FAILED' || job.status === 'CANCELLED') return requeueDeadLetterJob(jobId, { ...opts, workspaceId: job.workspaceId });
  return job;
}

export async function getJobRuntimeStatus(workspaceId: string): Promise<any> {
  return withWorkspaceTransaction(workspaceId, async (tx) => {
    const now = new Date();
    const [
      queued,
      running,
      retryWait,
      succeeded,
      failed,
      cancelled,
      deadLetter,
      waitingForApproval,
      oldestQueued,
      lastSucceeded,
    ] = await Promise.all([
      tx.job.count({ where: { workspaceId, status: 'QUEUED' } }),
      tx.job.count({ where: { workspaceId, status: 'RUNNING' } }),
      tx.job.count({ where: { workspaceId, status: 'RETRY_WAIT' } }),
      tx.job.count({ where: { workspaceId, status: 'SUCCEEDED' } }),
      tx.job.count({ where: { workspaceId, status: 'FAILED' } }),
      tx.job.count({ where: { workspaceId, status: 'CANCELLED' } }),
      tx.job.count({ where: { workspaceId, status: 'DEAD_LETTER' } }),
      tx.job.count({ where: { workspaceId, status: 'WAITING_FOR_APPROVAL' } }),
      tx.job.findFirst({ where: { workspaceId, status: { in: ['QUEUED', 'RETRY_WAIT'] } }, orderBy: { runAt: 'asc' } }),
      tx.job.findFirst({ where: { workspaceId, status: 'SUCCEEDED' }, orderBy: { finishedAt: 'desc' } }),
    ]);

    return {
      workspaceId,
      now,
      counts: {
        queued,
        running,
        retryWait,
        succeeded,
        failed,
        cancelled,
        deadLetter,
        waitingForApproval,
        total: queued + running + retryWait + succeeded + failed + cancelled + deadLetter + waitingForApproval,
      },
      oldestPendingAt: oldestQueued?.runAt ?? null,
      oldestPendingAgeMs: oldestQueued?.runAt ? now.getTime() - new Date(oldestQueued.runAt).getTime() : null,
      lastSucceededAt: lastSucceeded?.finishedAt ?? null,
    };
  });
}

export async function getRuntimeMetrics(workspaceId: string): Promise<any> {
  return getJobRuntimeStatus(workspaceId);
}

export async function runSchedulerOnce(opts: SchedulerOptions = {}): Promise<any[]> {
  const now = toNow(opts.now);
  const workerId = opts.workerId ?? 'scheduler';
  const batchSize = Math.max(1, Math.min(100, Number(opts.batchSize ?? opts.limit ?? DEFAULT_JOB_SCHEDULER_BATCH_SIZE) || DEFAULT_JOB_SCHEDULER_BATCH_SIZE));
  const leaseTtlMs = Math.max(1, Number(opts.leaseTtlMs ?? DEFAULT_JOB_LEASE_TTL_MS) || DEFAULT_JOB_LEASE_TTL_MS);
  const span = newSpan();
  const started = Date.now();
  trace('scheduler.start', { span, workerId, workspaceId: opts.workspaceId ?? null, batchSize, leaseTtlMs });

  const workspaces = opts.workspaceId
    ? [{ id: opts.workspaceId }]
    : await prisma.workspace.findMany({ select: { id: true } });

  const claimed: any[] = [];
  for (const workspace of workspaces) {
    try {
      await recoverExpiredJobs(workspace.id, { now });
      const killActive = await withWorkspaceTransaction(workspace.id, async (tx) => isKillSwitchActive(workspace.id, tx));
      if (killActive) {
        trace('scheduler.workspace_skipped', { span, workerId, workspaceId: workspace.id, reason: 'kill_switch' });
        continue;
      }
      const rows = await claimDueJobs(workspace.id, workerId, { now, limit: batchSize, leaseTtlMs });
      claimed.push(...rows);
    } catch (error) {
      trace('scheduler.workspace_error', { span, workerId, workspaceId: workspace.id, error: error instanceof Error ? error.message.slice(0, 200) : String(error).slice(0, 200) });
      continue;
    }
  }
  trace('scheduler.end', { span, workerId, claimed: claimed.length, durationMs: Date.now() - started });
  return claimed;
}

// Canonical internal helper is runSchedulerOnce only. Seven redundant aliases
// were removed; there is exactly one scheduler implementation in this process.

export function leaseExpired(job: any, now: Date = new Date()): boolean {
  if (!job) return false;
  if (job.status !== 'RUNNING') return false;
  if (!job.leaseExpiresAt) return false;
  return new Date(job.leaseExpiresAt).getTime() < now.getTime();
}

export function isJobTimedOut(job: any, now: Date = new Date()): boolean {
  if (!job || !job.timeoutAt) return false;
  return new Date(job.timeoutAt).getTime() < now.getTime();
}

export function canTransition(from: string, to: string): boolean {
  return transitionAllowed(from, to);
}

export function isValidTransition(from: string, to: string): boolean {
  return transitionAllowed(from, to);
}

export function validTransition(from: string, to: string): boolean {
  return transitionAllowed(from, to);
}

export const JobStatus = {
  QUEUED: 'QUEUED',
  RUNNING: 'RUNNING',
  RETRY_WAIT: 'RETRY_WAIT',
  SUCCEEDED: 'SUCCEEDED',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
  DEAD_LETTER: 'DEAD_LETTER',
  WAITING_FOR_APPROVAL: 'WAITING_FOR_APPROVAL',
};

export const JobType = {
  WORKFLOW_RUN: 'WORKFLOW_RUN',
  AGENT_TASK: 'AGENT_TASK',
  CONTENT_DISCOVERY: 'CONTENT_DISCOVERY',
  PHASE_G_PIPELINE: 'PHASE_G_PIPELINE',
  REMOTION_RENDER: 'REMOTION_RENDER',
  HYPERFRAMES_RENDER: 'HYPERFRAMES_RENDER',
};

export {
  requeueDeadLetterJob as requeueDeadLetter,
  requeueJob as requeue,
  failJob as recordJobFailure,
  completeJob as markJobSucceeded,
  cancelJob as markJobCancelled,
  claimDueJobs as claimJobs,
  recoverExpiredJobs as recoverExpiredLeases,
  recoverExpiredJobs as recoverLeases,
  heartbeatJob as heartbeat,
  getJobRuntimeStatus as getQueueStatus,
  getJobRuntimeStatus as getJobMetrics,
  getJobRuntimeStatus as getRuntimeStatus,
  createJob as enqueueJob,
  createJob as submitJob,
  getJob as findJob,
  listJobs as findJobs,
};

export async function transitionJob(jobId: string, toStatus: string, opts: JobActionOptions): Promise<any> {
  const requestedWorkspaceId = opts.workspaceId ?? null;
  if (!requestedWorkspaceId) return null;
  const job = await readJob(jobId, requestedWorkspaceId);
  if (!job) return null;
  if (requestedWorkspaceId && job.workspaceId !== requestedWorkspaceId) return null;
  const from = job.status;
  const to = String(toStatus).toUpperCase();
  if (from === to) return job;
  if (!transitionAllowed(from, to)) {
    throw new Error(`INVALID_TRANSITION:${from}->${to}`);
  }

  const scopedOpts = { ...opts, workspaceId: job.workspaceId };

  switch (to) {
    case 'SUCCEEDED':
      return completeJob(jobId, scopedOpts);
    case 'CANCELLED':
      return cancelJob(jobId, scopedOpts);
    case 'WAITING_FOR_APPROVAL':
      return markWaitingForApproval(jobId, scopedOpts);
    case 'FAILED':
      return failJob(jobId, { error: opts.error ?? opts.reason ?? 'TRANSITION_FAILED', retryable: false }, scopedOpts);
    case 'DEAD_LETTER':
      return failJob(jobId, { error: opts.error ?? opts.reason ?? 'TRANSITION_DEAD_LETTER', retryable: true }, scopedOpts);
    case 'RETRY_WAIT':
      return failJob(jobId, { error: opts.error ?? opts.reason ?? 'TRANSITION_RETRY', retryable: true, nextRunAt: opts.data instanceof Date ? opts.data as any : undefined }, scopedOpts);
    case 'QUEUED':
      if (job.status === 'WAITING_FOR_APPROVAL') return resumeAfterApproval(jobId, scopedOpts);
      if (job.status === 'DEAD_LETTER' || job.status === 'FAILED' || job.status === 'CANCELLED') return requeueDeadLetterJob(jobId, { ...scopedOpts, actor: opts.actor, reason: opts.reason, maxAttempts: (opts as any).maxAttempts });
      return job;
    case 'RUNNING':
      return job;
    default:
      return job;
  }
}

export async function updateJobStatus(jobId: string, toStatus: string, opts: JobActionOptions): Promise<any> {
  return transitionJob(jobId, toStatus, opts);
}

export async function changeJobStatus(jobId: string, toStatus: string, opts: JobActionOptions): Promise<any> {
  return transitionJob(jobId, toStatus, opts);
}

export async function moveJobToState(jobId: string, toStatus: string, opts: JobActionOptions): Promise<any> {
  return transitionJob(jobId, toStatus, opts);
}

export async function setJobStatus(jobId: string, toStatus: string, opts: JobActionOptions): Promise<any> {
  return transitionJob(jobId, toStatus, opts);
}

export async function applyJobTransition(jobId: string, toStatus: string, opts: JobActionOptions): Promise<any> {
  return transitionJob(jobId, toStatus, opts);
}

export async function advanceJob(jobId: string, toStatus: string, opts: JobActionOptions): Promise<any> {
  return transitionJob(jobId, toStatus, opts);
}

export function assertTransition(from: string, to: string): void {
  if (!transitionAllowed(from, to)) throw new Error(`INVALID_TRANSITION:${from}->${to}`);
}

export async function claimJobById(jobId: string, workerId: string, opts: ClaimJobsOptions & { workspaceId: string }, transaction?: any): Promise<any> {
  const now = toNow(opts.now);
  const leaseTtlMs = Math.max(1, Number(opts.leaseTtlMs ?? DEFAULT_JOB_LEASE_TTL_MS) || DEFAULT_JOB_LEASE_TTL_MS);
  const requestedWorkspaceId = opts.workspaceId ?? null;
  const span = newSpan();
  const started = Date.now();
  trace('job_claim.start', { span, workspaceId: requestedWorkspaceId, jobId, workerId, leaseTtlMs });
  if (!requestedWorkspaceId) return null;
  // STOP is authoritative over every claim path, not just the batch poller.
  if (stopGateActive()) {
    trace('job_claim.end', { span, workspaceId: requestedWorkspaceId, jobId, workerId, claimed: false, reason: 'stop_active', durationMs: Date.now() - started });
    return null;
  }
  const job = transaction
    ? await transaction.job.findFirst({ where: { id: jobId, workspaceId: requestedWorkspaceId } })
    : await readJob(jobId, requestedWorkspaceId);
  if (!job) return null;
  if (requestedWorkspaceId && job.workspaceId !== requestedWorkspaceId) return null;

  const killActive = await withJobTransaction(transaction, job.workspaceId, async (tx) => {
    await recoverWorkspaceExpiredJobs(tx, job.workspaceId, now);
    return isKillSwitchActive(job.workspaceId, tx);
  });
  if (killActive) {
    trace('job_claim.end', { span, workspaceId: requestedWorkspaceId, jobId, workerId, claimed: false, reason: 'kill_switch', durationMs: Date.now() - started });
    return null;
  }

  const leaseId = randomUUID();
  const leaseExpiresAt = new Date(now.getTime() + leaseTtlMs);
  // B3: the attempt deadline is armed by the claim (same rule as claimDueJobs).
  const attemptTimeoutMs = getJobSchedulerTimeoutMs(job.payload);
  const result: any = await withJobTransaction(transaction, job.workspaceId, async (tx) => {
    // Second, immediate check closes the window between the gate above and the
    // write that takes ownership of a job.
    if (stopGateActive()) return { count: 0 };
    return tx.job.updateMany({
      where: {
        id: jobId,
        workspaceId: job.workspaceId,
        status: { in: ['QUEUED', 'RETRY_WAIT'] },
        runAt: { lte: now },
        OR: [{ leaseExpiresAt: null }, { leaseExpiresAt: { lt: now } }],
      },
      data: {
        status: 'RUNNING',
        startedAt: now,
        leaseId,
        leaseOwner: workerId,
        leaseExpiresAt,
        attempts: { increment: 1 },
        timeoutAt: attemptTimeoutMs === null ? null : new Date(now.getTime() + attemptTimeoutMs),
        updatedAt: now,
      },
    });
  });
  if (result.count !== 1) {
    const current = await withJobTransaction(transaction, job.workspaceId, (tx) => tx.job.findUnique({ where: { id: jobId } }));
    trace('job_claim.end', { span, workspaceId: requestedWorkspaceId, jobId, workerId, claimed: false, currentStatus: (current as any)?.status ?? null, durationMs: Date.now() - started });
    return current;
  }
  const claimed = await withJobTransaction(transaction, job.workspaceId, (tx) => tx.job.findUnique({ where: { id: jobId } }));
  trace('job_claim.end', { span, workspaceId: requestedWorkspaceId, jobId, workerId, claimed: true, status: (claimed as any)?.status ?? null, durationMs: Date.now() - started });
  return claimed;
}

export { claimJobById as claimJobByTask };

/**
 * K.5 queue load harness.
 *
 * Drives the real job queue (create -> claim -> heartbeat -> complete) with
 * several workers and a producer, plus periodic abandoned leases that are
 * recovered through the production recovery path. No engine/controller start,
 * no external calls, workspace-scoped and cleaned up afterwards.
 */
import { randomUUID } from 'node:crypto';
import { cpus, freemem, loadavg } from 'node:os';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import {
  claimDueJobs,
  completeJob,
  createJob,
  getJobRuntimeStatus,
  heartbeatJob,
  recoverExpiredJobs,
} from '../src/jobs.js';

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export type QueueLoadOptions = {
  durationMs: number;
  workers?: number;
  batchSize?: number;
  jobsPerTick?: number;
  tickMs?: number;
  crashEveryMs?: number;
  maxBacklog?: number;
  drainTimeoutMs?: number;
  sampleEveryMs?: number;
};

export type QueueLoadReport = {
  outcome: 'passed' | 'failed';
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  workspaceId: string;
  config: Required<Omit<QueueLoadOptions, 'durationMs'>> & { durationMs: number };
  jobs: {
    created: number;
    claimed: number;
    completed: number;
    crashRecoveries: number;
    workerErrors: number;
  };
  throughputPerSecond: number;
  latencyMs: { p50: number; p95: number; max: number };
  finalCounts: Record<string, number>;
  integrity: {
    createdEqualsTotal: boolean;
    noPendingJobs: boolean;
    noTerminalLeases: boolean;
    attemptsWithinLimit: boolean;
    succeededPositive: boolean;
  };
  resources: {
    cpuCount: number;
    minFreeMemoryMb: number;
    maxRssMb: number;
    rssGrowthMbPerMinute: number;
    load1Max: number;
    samples: Array<{ at: string; rssMb: number; freeMemoryMb: number; load1: number }>;
  };
  errors: string[];
};

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[index];
}

function growthPerMinute(samples: Array<{ atMs: number; rssMb: number }>): number {
  if (samples.length < 2) return 0;
  // Ignore JIT/Prisma warm-up; otherwise a short run reports a huge slope that
  // says nothing about steady-state behaviour.
  const steady = samples.filter((sample) => sample.atMs - samples[0].atMs >= 60_000);
  const selected = steady.length >= 2 ? steady : samples;
  const first = selected[0];
  const last = selected[selected.length - 1];
  const minutes = (last.atMs - first.atMs) / 60_000;
  if (minutes <= 0) return 0;
  return Number(((last.rssMb - first.rssMb) / minutes).toFixed(2));
}

export async function runQueueLoad(options: QueueLoadOptions): Promise<QueueLoadReport> {
  const config = {
    durationMs: options.durationMs,
    workers: Math.max(1, options.workers ?? 6),
    batchSize: Math.max(1, Math.min(50, options.batchSize ?? 5)),
    jobsPerTick: Math.max(1, options.jobsPerTick ?? 10),
    tickMs: Math.max(25, options.tickMs ?? 250),
    crashEveryMs: Math.max(250, options.crashEveryMs ?? 5_000),
    maxBacklog: Math.max(10, options.maxBacklog ?? 250),
    drainTimeoutMs: Math.max(1_000, options.drainTimeoutMs ?? 60_000),
    sampleEveryMs: Math.max(250, options.sampleEveryMs ?? 1_000),
  };

  const workspaceId = `k5-load-${randomUUID()}`;
  const startedAt = new Date();
  const startedMs = Date.now();
  const errors: string[] = [];
  const samples: Array<{ at: string; atMs: number; rssMb: number; freeMemoryMb: number; load1: number }> = [];
  const latencies: number[] = [];
  let created = 0;
  let claimed = 0;
  let completed = 0;
  let crashRecoveries = 0;
  let workerErrors = 0;
  let running = true;
  let producing = true;

  await prisma.workspace.create({ data: { id: workspaceId, name: 'K5 queue load', slug: workspaceId } });

  const monitor = (async () => {
    while (running) {
      const memory = process.memoryUsage();
      samples.push({
        at: new Date().toISOString(),
        atMs: Date.now(),
        rssMb: Math.round(memory.rss / 1048576),
        freeMemoryMb: Math.round(freemem() / 1048576),
        load1: Number(loadavg()[0].toFixed(2)),
      });
      await sleep(config.sampleEveryMs);
    }
  })();

  const producer = (async () => {
    let sequence = 0;
    while (producing) {
      try {
        const status = await getJobRuntimeStatus(workspaceId);
        const backlog = status.counts.queued + status.counts.retryWait + status.counts.running;
        if (backlog < config.maxBacklog) {
          const batch = Array.from({ length: config.jobsPerTick }, (_, index) => sequence + index);
          sequence += batch.length;
          await Promise.all(batch.map((value) => createJob({
            workspaceId,
            type: 'WORKFLOW_RUN',
            payload: { k5: true, value },
            idempotencyKey: `k5-${value}`,
            maxAttempts: 5,
          })));
          created += batch.length;
        }
      } catch (error) {
        errors.push(`producer: ${String((error as Error)?.message ?? error).slice(0, 300)}`);
      }
      await sleep(config.tickMs);
    }
  })();

  const worker = async (workerId: string) => {
    while (running) {
      try {
        const jobs = await claimDueJobs(workspaceId, workerId, {
          limit: config.batchSize,
          leaseTtlMs: 5_000,
          types: ['WORKFLOW_RUN'],
        });
        if (jobs.length === 0) {
          await sleep(25);
          continue;
        }
        claimed += jobs.length;
        const started = Date.now();
        await Promise.all(jobs.map(async (job: any) => {
          await heartbeatJob(job.id, job.leaseId, workerId, { workspaceId, extendMs: 5_000 });
          await completeJob(job.id, {
            workspaceId,
            leaseId: job.leaseId,
            workerId,
            actor: 'k5-soak',
            reason: 'K5_SOAK_COMPLETE',
          });
        }));
        latencies.push(Date.now() - started);
        completed += jobs.length;
      } catch (error) {
        workerErrors += 1;
        errors.push(`worker ${workerId}: ${String((error as Error)?.message ?? error).slice(0, 300)}`);
        await sleep(50);
      }
    }
  };

  const chaos = (async () => {
    let chaosSequence = 0;
    while (running) {
      await sleep(config.crashEveryMs);
      if (!running) break;
      try {
        chaosSequence += 1;
        // Dedicated crash jobs are only claimed by this loop; normal workers
        // filter on WORKFLOW_RUN. The abandoned lease is recovered through the
        // production recovery path and then completed on the second attempt.
        const dedicated = await Promise.all(Array.from({ length: 3 }, (_, index) => createJob({
          workspaceId,
          type: 'PHASE_G_PIPELINE',
          payload: { k5: true, crash: chaosSequence, index },
          idempotencyKey: `k5-crash-${chaosSequence}-${index}`,
          maxAttempts: 5,
        })));
        created += dedicated.length;
        const doomed = await claimDueJobs(workspaceId, `k5-chaos-${chaosSequence}`, {
          limit: dedicated.length,
          leaseTtlMs: 25,
          types: ['PHASE_G_PIPELINE'],
        });
        if (doomed.length > 0) {
          // Deliberately abandon the lease: no heartbeat, no completion.
          await sleep(60);
          if (!running) break;
          await recoverExpiredJobs(workspaceId);
          // A concurrent worker may already have recovered the row and be
          // committing its claim; poll briefly like a real worker would.
          const recovered: any[] = [];
          for (let attempt = 0; attempt < 3 && recovered.length < doomed.length; attempt += 1) {
            if (attempt > 0) await sleep(100);
            const batch = await claimDueJobs(workspaceId, `k5-chaos-recover-${chaosSequence}-${attempt}`, {
              limit: doomed.length - recovered.length,
              leaseTtlMs: 5_000,
              types: ['PHASE_G_PIPELINE'],
            });
            recovered.push(...batch);
          }
          if (recovered.length === doomed.length) {
            crashRecoveries += recovered.length;
            claimed += recovered.length;
            await Promise.all(recovered.map((job: any) => completeJob(job.id, {
              workspaceId,
              leaseId: job.leaseId,
              workerId: `k5-chaos-recover-${chaosSequence}`,
              actor: 'k5-soak',
              reason: 'K5_SOAK_CRASH_RECOVERED',
            })));
            completed += recovered.length;
          } else {
            const states = await withWorkspaceTransaction(workspaceId, (tx: any) => tx.job.findMany({
              where: { workspaceId, id: { in: dedicated.map((job: any) => job.id) } },
              select: { id: true, status: true, attempts: true, leaseOwner: true, runAt: true, timeoutAt: true },
            })).catch(() => []);
            errors.push(`chaos: recovered ${recovered.length}/${doomed.length} abandoned jobs dedicated=${JSON.stringify(states)}`);
          }
        }
      } catch (error) {
        errors.push(`chaos: ${String((error as Error)?.message ?? error).slice(0, 300)}`);
      }
    }
  })();

  const workers = Array.from({ length: config.workers }, (_, index) => worker(`k5-worker-${index + 1}`));

  await sleep(config.durationMs);
  running = false;
  producing = false;
  await Promise.all([producer, monitor, chaos, ...workers]);

  // Drain the bounded remaining backlog with the same production transitions.
  const drainStarted = Date.now();
  let status = await getJobRuntimeStatus(workspaceId);
  while (status.counts.queued + status.counts.retryWait + status.counts.running > 0
    && Date.now() - drainStarted < config.drainTimeoutMs) {
    await recoverExpiredJobs(workspaceId);
    const jobs = await claimDueJobs(workspaceId, 'k5-drain', {
      limit: 50,
      leaseTtlMs: 5_000,
      types: ['WORKFLOW_RUN', 'PHASE_G_PIPELINE'],
    });
    if (jobs.length === 0) {
      if (status.counts.running > 0) await sleep(100);
      else await sleep(250);
      status = await getJobRuntimeStatus(workspaceId);
      continue;
    }
    claimed += jobs.length;
    await Promise.all(jobs.map((job: any) => completeJob(job.id, {
      workspaceId,
      leaseId: job.leaseId,
      workerId: 'k5-drain',
      actor: 'k5-soak',
      reason: 'K5_SOAK_DRAIN',
    })));
    completed += jobs.length;
    status = await getJobRuntimeStatus(workspaceId);
  }

  // A final recovery pass makes abandoned leases visible instead of leaving
  // the queue in an artificial RUNNING state.
  await recoverExpiredJobs(workspaceId);
  status = await getJobRuntimeStatus(workspaceId);

  const terminalLeases = await withWorkspaceTransaction(workspaceId, (tx: any) => tx.job.count({
    where: { workspaceId, status: { in: ['SUCCEEDED', 'FAILED', 'CANCELLED', 'DEAD_LETTER'] }, leaseId: { not: null } },
  })).catch(() => -1);
  const overAttempts = await withWorkspaceTransaction(workspaceId, (tx: any) => tx.job.count({
    where: { workspaceId, attempts: { gt: 5 } },
  })).catch(() => -1);

  const finishedMs = Date.now();
  const durationMs = finishedMs - startedMs;
  const finalCounts = status.counts as Record<string, number>;
  const integrity = {
    createdEqualsTotal: finalCounts.total === created,
    noPendingJobs: finalCounts.queued + finalCounts.retryWait + finalCounts.running === 0,
    noTerminalLeases: terminalLeases === 0,
    attemptsWithinLimit: overAttempts === 0,
    succeededPositive: finalCounts.succeeded > 0,
  };
  const outcome = Object.values(integrity).every(Boolean) && workerErrors === 0 ? 'passed' : 'failed';

  await prisma.workspace.deleteMany({ where: { id: workspaceId } }).catch(() => undefined);
  await prisma.$disconnect();

  return {
    outcome,
    startedAt: startedAt.toISOString(),
    finishedAt: new Date(finishedMs).toISOString(),
    durationMs,
    workspaceId,
    config,
    jobs: { created, claimed, completed, crashRecoveries, workerErrors },
    throughputPerSecond: Number((created / (durationMs / 1_000)).toFixed(2)),
    latencyMs: {
      p50: percentile(latencies, 50),
      p95: percentile(latencies, 95),
      max: latencies.length ? Math.max(...latencies) : 0,
    },
    finalCounts,
    integrity,
    resources: {
      cpuCount: cpus().length,
      minFreeMemoryMb: samples.length ? Math.min(...samples.map((sample) => sample.freeMemoryMb)) : 0,
      maxRssMb: samples.length ? Math.max(...samples.map((sample) => sample.rssMb)) : 0,
      rssGrowthMbPerMinute: growthPerMinute(samples.map((sample) => ({ atMs: sample.atMs, rssMb: sample.rssMb }))),
      load1Max: samples.length ? Math.max(...samples.map((sample) => sample.load1)) : 0,
      samples,
    },
    errors: errors.slice(0, 40),
  };
}

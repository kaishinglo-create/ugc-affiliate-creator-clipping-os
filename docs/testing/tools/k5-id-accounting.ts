/**
 * K.5 diagnostic: reconcile load-harness event counters with unique job IDs.
 *
 * The production harness (scripts/k5-queue-load.ts) reports `created`,
 * `claimed` and `completed` as event counters. A lease that expires before
 * completion is recovered and re-claimed, so completion *attempts* can exceed
 * the number of unique jobs. This tool runs the same queue transitions for a
 * short window and records unique IDs so the difference is measurable instead
 * of assumed.
 *
 * Read-only with respect to existing workspaces: it creates and deletes one
 * dedicated `k5-idacct-*` workspace and never touches other rows.
 *
 * Usage:
 *   node --env-file=.env node_modules/tsx/dist/cli.mjs \
 *     docs/testing/tools/k5-id-accounting.ts
 *
 * K5_ID_ACCT_MS overrides the run duration (default 45000 ms).
 */
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { prisma, withWorkspaceTransaction } from '../../../lib/db.js';
import {
  claimDueJobs,
  completeJob,
  createJob,
  getJobRuntimeStatus,
  heartbeatJob,
  recoverExpiredJobs,
} from '../../../src/jobs.js';

const durationMs = Math.max(10_000, Number(process.env.K5_ID_ACCT_MS ?? 45_000));
const reportPath = process.env.K5_ID_ACCT_REPORT
  ?? 'docs/testing/evidence/phase-k/soak-id-accounting.json';
const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

const workspaceId = `k5-idacct-${randomUUID()}`;
const createdIds = new Set<string>();
const claimedIds = new Set<string>();
const completedIds = new Set<string>();
let createdEvents = 0;
let claimEvents = 0;
let completionCalls = 0;
let duplicatesCompleted = 0;
let running = true;
let producing = true;
let sequence = 0;
const errors: string[] = [];

await prisma.workspace.create({ data: { id: workspaceId, name: 'K5 id accounting', slug: workspaceId } });

// Initial state of the fresh workspace is part of the proof.
const initial = await getJobRuntimeStatus(workspaceId);

const producer = (async () => {
  while (producing) {
    try {
      const status = await getJobRuntimeStatus(workspaceId);
      const backlog = status.counts.queued + status.counts.retryWait + status.counts.running;
      if (backlog < 200) {
        const batch = Array.from({ length: 10 }, (_, index) => sequence + index);
        sequence += batch.length;
        const jobs = await Promise.all(batch.map((value) => createJob({
          workspaceId,
          type: 'WORKFLOW_RUN',
          payload: { idAccounting: true, value },
          idempotencyKey: `idacct-${value}`,
          maxAttempts: 5,
        })));
        for (const job of jobs) createdIds.add(job.id);
        createdEvents += jobs.length;
      }
    } catch (error) {
      errors.push(`producer: ${String((error as Error)?.message ?? error).slice(0, 200)}`);
    }
    await sleep(250);
  }
})();

const worker = async (workerId: string) => {
  while (running) {
    try {
      const jobs = await claimDueJobs(workspaceId, workerId, {
        limit: 5,
        leaseTtlMs: 5_000,
        types: ['WORKFLOW_RUN'],
      });
      if (jobs.length === 0) { await sleep(25); continue; }
      claimEvents += jobs.length;
      for (const job of jobs) claimedIds.add(job.id);
      await Promise.all(jobs.map(async (job: any) => {
        await heartbeatJob(job.id, job.leaseId, workerId, { workspaceId, extendMs: 1_000 });
        completionCalls += 1;
        if (completedIds.has(job.id)) duplicatesCompleted += 1;
        const result = await completeJob(job.id, {
          workspaceId,
          leaseId: job.leaseId,
          workerId,
          actor: 'k5-id-accounting',
          reason: 'K5_ID_ACCOUNTING',
        });
        if (result?.status === 'SUCCEEDED') completedIds.add(job.id);
      }));
    } catch (error) {
      errors.push(`worker ${workerId}: ${String((error as Error)?.message ?? error).slice(0, 200)}`);
      await sleep(50);
    }
  }
};

const chaos = (async () => {
  let cycle = 0;
  while (running) {
    await sleep(3_000);
    if (!running) break;
    try {
      cycle += 1;
      const dedicated: any[] = await Promise.all(Array.from({ length: 3 }, (_, index) => createJob({
        workspaceId,
        type: 'PHASE_G_PIPELINE',
        payload: { idAccounting: true, crash: cycle, index },
        idempotencyKey: `idacct-crash-${cycle}-${index}`,
        maxAttempts: 5,
      })));
      for (const job of dedicated) createdIds.add(job.id);
      createdEvents += dedicated.length;
      const doomed = await claimDueJobs(workspaceId, `idacct-chaos-${cycle}`, {
        limit: dedicated.length,
        leaseTtlMs: 25,
        types: ['PHASE_G_PIPELINE'],
      });
      if (doomed.length === 0) continue;
      await sleep(60);
      await recoverExpiredJobs(workspaceId);
      const recovered: any[] = [];
      for (let attempt = 0; attempt < 3 && recovered.length < doomed.length; attempt += 1) {
        if (attempt > 0) await sleep(100);
        recovered.push(...await claimDueJobs(workspaceId, `idacct-recover-${cycle}-${attempt}`, {
          limit: doomed.length - recovered.length,
          leaseTtlMs: 5_000,
          types: ['PHASE_G_PIPELINE'],
        }));
      }
      claimEvents += recovered.length;
      for (const job of recovered) claimedIds.add(job.id);
      completionCalls += recovered.length;
      for (const job of recovered) {
        if (completedIds.has(job.id)) duplicatesCompleted += 1;
        const result = await completeJob(job.id, {
          workspaceId,
          leaseId: job.leaseId,
          workerId: `idacct-recover-${cycle}`,
          actor: 'k5-id-accounting',
          reason: 'K5_ID_ACCOUNTING_RECOVERED',
        });
        if (result?.status === 'SUCCEEDED') completedIds.add(job.id);
      }
    } catch (error) {
      errors.push(`chaos: ${String((error as Error)?.message ?? error).slice(0, 200)}`);
    }
  }
})();

const workers = Array.from({ length: 4 }, (_, index) => worker(`idacct-worker-${index + 1}`));
await sleep(durationMs);
running = false;
producing = false;
await Promise.all([producer, chaos, ...workers]);

// Drain remaining work through the same transitions.
const drainStart = Date.now();
let status = await getJobRuntimeStatus(workspaceId);
while (status.counts.queued + status.counts.retryWait + status.counts.running > 0
  && Date.now() - drainStart < 30_000) {
  await recoverExpiredJobs(workspaceId);
  const jobs = await claimDueJobs(workspaceId, 'idacct-drain', {
    limit: 50,
    leaseTtlMs: 5_000,
    types: ['WORKFLOW_RUN', 'PHASE_G_PIPELINE'],
  });
  if (jobs.length === 0) {
    await sleep(100);
    status = await getJobRuntimeStatus(workspaceId);
    continue;
  }
  claimEvents += jobs.length;
  for (const job of jobs) claimedIds.add(job.id);
  completionCalls += jobs.length;
  await Promise.all(jobs.map(async (job: any) => {
    if (completedIds.has(job.id)) duplicatesCompleted += 1;
    const result = await completeJob(job.id, {
      workspaceId,
      leaseId: job.leaseId,
      workerId: 'idacct-drain',
      actor: 'k5-id-accounting',
      reason: 'K5_ID_ACCOUNTING_DRAIN',
    });
    if (result?.status === 'SUCCEEDED') completedIds.add(job.id);
  }));
  status = await getJobRuntimeStatus(workspaceId);
}
await recoverExpiredJobs(workspaceId);
status = await getJobRuntimeStatus(workspaceId);

// Final DB truth: every row, its status and attempt count.
const rows: Array<{ id: string; status: string; attempts: number }> = await withWorkspaceTransaction(
  workspaceId,
  (tx: any) => tx.job.findMany({ where: { workspaceId }, select: { id: true, status: true, attempts: true } }),
);
const attemptSum = rows.reduce((sum, row) => sum + row.attempts, 0);
const statusCounts: Record<string, number> = {};
for (const row of rows) statusCounts[row.status] = (statusCounts[row.status] ?? 0) + 1;
const terminalStatuses = new Set(['SUCCEEDED', 'FAILED', 'CANCELLED', 'DEAD_LETTER']);
const terminalRows = rows.filter((row) => terminalStatuses.has(row.status));
const pendingRows = rows.filter((row) => !terminalStatuses.has(row.status));
const rowIds = new Set(rows.map((row) => row.id));
const createdNotInDb = [...createdIds].filter((id) => !rowIds.has(id));
const dbNotCreated = [...rowIds].filter((id) => !createdIds.has(id));
const completedNotCreated = [...completedIds].filter((id) => !createdIds.has(id));

const checks = {
  initialJobCountIsZero: initial.counts.total === 0,
  createdIdsUnique: createdIds.size === createdEvents,
  finalTotalEqualsUniqueCreated: status.counts.total === rows.length && rows.length === createdIds.size,
  terminalSumEqualsTotal: terminalRows.length === rows.length,
  noPendingJobs: pendingRows.length === 0,
  everyCreatedIdInFinalDb: createdNotInDb.length === 0,
  everyFinalIdWasCreated: dbNotCreated.length === 0,
  completedIdsSubsetOfCreated: completedNotCreated.length === 0,
  completionCallsAtLeastUniqueCompleted: completionCalls >= completedIds.size,
};
const outcome = Object.values(checks).every(Boolean) ? 'passed' : 'failed';

const report = {
  at: new Date().toISOString(),
  purpose: 'Reconcile K.5 event counters (created/claimed/completed) with unique job IDs.',
  workspaceId,
  durationMs,
  initialCounts: initial.counts,
  events: {
    created: createdEvents,
    claimed: claimEvents,
    completionCalls,
    duplicateCompletionCalls: duplicatesCompleted,
  },
  unique: {
    createdIds: createdIds.size,
    claimedIds: claimedIds.size,
    completedIds: completedIds.size,
    finalRows: rows.length,
    terminalRows: terminalRows.length,
    pendingRows: pendingRows.length,
    attemptSum,
  },
  accounting: {
    createdMinusFinalRows: createdEvents - rows.length,
    completionCallsMinusUniqueCompleted: completionCalls - completedIds.size,
    extraClaimsAboveOnePerJob: attemptSum - rows.length,
  },
  finalCounts: status.counts,
  statusCounts,
  checks,
  errors,
  outcome,
};

mkdirSync(dirname(reportPath), { recursive: true });
writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));

await prisma.workspace.deleteMany({ where: { id: workspaceId } }).catch(() => undefined);
await prisma.$disconnect();
if (outcome !== 'passed') process.exitCode = 1;

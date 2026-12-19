import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { rmSync, writeFileSync } from 'node:fs';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { claimDueJobs, createJob, failJob, getJob, retryJob, runSchedulerOnce } from '../src/jobs.js';

// MT-002 deepening (P0): the two gaps left open in
// docs/completion/master-a-t/evidence/MT-002-stop-no-dispatch-p0.md
//   (1) runSchedulerOnce isolated under STOP
//   (2) STOP race / retry: no dispatch on STOP flip or parallel claims
//
// Code facts under test (src/jobs.ts):
//   - claimDueJobs: entry STOP guard (~250) and second TX guard (~269) -> [].
//   - runSchedulerOnce (~803): NO entry STOP check. With an explicit
//     workspaceId it runs, per workspace: recoverExpiredJobs (DB recovery,
//     by design also available under STOP, see claim comment ~248-249),
//     kill-switch check in TX, then claimDueJobs (STOP -> []). Expected and
//     asserted here empirically: claimed == [] (no dispatch) while the
//     recovery path still moves an expired RUNNING lease to RETRY_WAIT.
//   - failJob (~425) / retryJob->requeueDeadLetterJob (~691/736): no STOP
//     check of their own. They only mutate DB state (RETRY_WAIT / QUEUED);
//     dispatch is prevented because claimDueJobs/runSchedulerOnce re-check
//     STOP at claim time. Asserted here as actual behaviour, not as an
//     invented contract.
//
// Fixture decision: REAL workspace via signup (same pattern as
// tests/jobs.test.ts), reused across the three tests, jobs cleaned up per
// test. Signup/buildServer can take ~10-30s in this environment, hence the
// explicit 180s/120s timeouts below.

const stopFiles: string[] = [];

function raiseStop(): string {
  const file = `/tmp/opencode/stop-race-retry-${process.pid}-${randomUUID()}`;
  writeFileSync(file, '');
  stopFiles.push(file);
  vi.stubEnv('UGC_STOP_FILE', file);
  return file;
}

function clearStop(): void {
  // Isolated missing path => STOP_CLEARED, independent of the repository
  // default STOP file (docs/completion/controller/STOP is present).
  vi.stubEnv('UGC_STOP_FILE', `/tmp/opencode/stop-race-retry-clear-${process.pid}-${randomUUID()}`);
}

describe('MT-002 STOP race/retry/scheduler (real DB fixture)', () => {
  let app: any;
  let ws: string;

  async function cleanupJobs(): Promise<void> {
    try {
      await withWorkspaceTransaction(ws, (tx: any) => tx.job.deleteMany({ where: { workspaceId: ws } }));
    } catch {
      // best-effort fixture cleanup only
    }
  }

  beforeAll(async () => {
    clearStop();
    app = await buildServer();
    const suffix = `${Date.now()}-${randomUUID().slice(0, 8)}`;
    const r = await app.inject({
      method: 'POST',
      url: '/api/auth/signup',
      payload: {
        email: `mt002-${suffix}@x.com`,
        password: 'password1234',
        workspaceName: 'MT002',
        workspaceSlug: `mt002-${suffix}`,
      },
    });
    expect([200, 201]).toContain(r.statusCode);
    ws = r.json().workspace.id;
    expect(typeof ws).toBe('string');
    expect(ws.length).toBeGreaterThan(0);
  }, 180_000);

  afterEach(async () => {
    await cleanupJobs();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    for (const f of stopFiles.splice(0)) rmSync(f, { force: true });
  });

  afterAll(async () => {
    await cleanupJobs();
    vi.unstubAllEnvs();
    await app.close();
    await prisma.$disconnect();
  }, 120_000);

  it('runSchedulerOnce under STOP (explicit workspaceId): claimed == [] while expired-lease recovery still runs', async () => {
    clearStop();
    // Job B: claimed RUNNING first (before any QUEUED job exists, so the
    // claim deterministically picks B), then its lease is expired directly
    // in the DB so scheduler recovery has observable work under STOP.
    const jobB = await createJob({
      workspaceId: ws, type: 'WORKFLOW_RUN', category: 'workflow', payload: { mt002: 'recover' },
      idempotencyKey: `mt002-sched-b-${randomUUID()}`,
    });
    const claimedB = await claimDueJobs(ws, 'mt002-prep-worker', { now: new Date(), limit: 1, leaseTtlMs: 60_000 });
    expect(claimedB.length).toBe(1);
    expect(claimedB[0].id).toBe(jobB.id);
    expect(claimedB[0].status).toBe('RUNNING');
    await withWorkspaceTransaction(ws, (tx: any) => tx.job.updateMany({
      where: { id: jobB.id, workspaceId: ws },
      data: { leaseExpiresAt: new Date(Date.now() - 5_000) },
    }));

    // Job A: plain QUEUED job that must NOT be dispatched under STOP.
    const jobA = await createJob({
      workspaceId: ws, type: 'WORKFLOW_RUN', category: 'workflow', payload: { mt002: 'queued' },
      idempotencyKey: `mt002-sched-a-${randomUUID()}`,
    });

    raiseStop();
    const claimed = await runSchedulerOnce({
      workspaceId: ws, workerId: 'mt002-scheduler', now: new Date(), batchSize: 5, leaseTtlMs: 60_000,
    });
    expect(claimed).toEqual([]);

    const afterA = await getJob(jobA.id, ws);
    expect(afterA.status).toBe('QUEUED');
    expect(afterA.leaseId).toBeNull();
    expect(afterA.leaseOwner).toBeNull();
    expect(afterA.attempts).toBe(0);

    // Recovery path (runSchedulerOnce -> recoverExpiredJobs, src/jobs.ts:819)
    // is by design available under STOP: expired RUNNING -> RETRY_WAIT,
    // lease cleared, but NOT claimed/dispatched in the same tick.
    const afterB = await getJob(jobB.id, ws);
    expect(afterB.status).toBe('RETRY_WAIT');
    expect(afterB.leaseId).toBeNull();
    expect(afterB.leaseOwner).toBeNull();
  }, 120_000);

  it('parallel claimDueJobs under STOP: all workers get [], QUEUED row and lease stay untouched', async () => {
    clearStop();
    const job = await createJob({
      workspaceId: ws, type: 'WORKFLOW_RUN', category: 'workflow', payload: { mt002: 'race' },
      idempotencyKey: `mt002-race-${randomUUID()}`,
    });
    expect(job.status).toBe('QUEUED');

    raiseStop();
    const results = await Promise.all(
      Array.from({ length: 5 }, (_, i) => claimDueJobs(ws, `mt002-race-worker-${i}`, { now: new Date(), limit: 1, leaseTtlMs: 60_000 })),
    );
    for (const rows of results) expect(rows).toEqual([]);
    expect(results.flat()).toEqual([]);

    const after = await getJob(job.id, ws);
    expect(after.status).toBe('QUEUED');
    expect(after.leaseId).toBeNull();
    expect(after.leaseOwner).toBeNull();
    expect(after.leaseExpiresAt).toBeNull();
    expect(after.attempts).toBe(0);
  }, 120_000);

  it('failJob under STOP: transitions to RETRY_WAIT only, no dispatch even after runAt passes while STOP stays active', async () => {
    clearStop();
    const job = await createJob({
      workspaceId: ws, type: 'WORKFLOW_RUN', category: 'workflow', payload: { mt002: 'retry' },
      idempotencyKey: `mt002-retry-${randomUUID()}`, maxAttempts: 3,
    });
    const claimed = await claimDueJobs(ws, 'mt002-retry-worker', { now: new Date(), limit: 1, leaseTtlMs: 60_000 });
    expect(claimed.length).toBe(1);
    expect(claimed[0].id).toBe(job.id);
    expect(claimed[0].status).toBe('RUNNING');

    // failJob itself has no STOP guard (src/jobs.ts:425ff): under STOP it
    // must only schedule a future retry (RETRY_WAIT + nextRunAt), never
    // dispatch. The claim path is what enforces STOP at dispatch time.
    raiseStop();
    const dueAt = new Date(Date.now() + 60_000);
    const retried = await failJob(
      job.id,
      { error: 'TRANSIENT', retryable: true, nextRunAt: dueAt },
      { workspaceId: ws, leaseId: claimed[0].leaseId, workerId: 'mt002-retry-worker' },
    );
    expect(retried.status).toBe('RETRY_WAIT');
    expect(retried.leaseId).toBeNull();
    expect(retried.leaseOwner).toBeNull();
    expect(new Date(retried.runAt).getTime()).toBeGreaterThanOrEqual(dueAt.getTime() - 1_000);

    // Even once runAt is due, STOP still blocks every claim.
    const blocked = await claimDueJobs(ws, 'mt002-retry-worker', {
      now: new Date(dueAt.getTime() + 5_000), limit: 1, leaseTtlMs: 60_000,
    });
    expect(blocked).toEqual([]);

    const after = await getJob(job.id, ws);
    expect(after.status).toBe('RETRY_WAIT');
    expect(after.leaseId).toBeNull();
    expect(after.attempts).toBe(1);
  }, 120_000);

  it('retryJob (requeue) under STOP: FAILED -> QUEUED state only, claimDueJobs under STOP still dispatches nothing', async () => {
    clearStop();
    const job = await createJob({
      workspaceId: ws, type: 'WORKFLOW_RUN', category: 'workflow', payload: { mt002: 'requeue' },
      idempotencyKey: `mt002-requeue-${randomUUID()}`, maxAttempts: 3,
    });
    const claimed = await claimDueJobs(ws, 'mt002-requeue-worker', { now: new Date(), limit: 1, leaseTtlMs: 60_000 });
    expect(claimed.length).toBe(1);
    const failed = await failJob(
      job.id,
      { error: 'PERMANENT', permanent: true },
      { workspaceId: ws, leaseId: claimed[0].leaseId, workerId: 'mt002-requeue-worker' },
    );
    expect(failed.status).toBe('FAILED');

    // retryJob -> requeueDeadLetterJob (src/jobs.ts:736-738, 691ff) has no
    // STOP guard of its own: under STOP it only resets DB state to QUEUED.
    // Dispatch remains blocked at claim time, asserted below.
    raiseStop();
    const requeued = await retryJob(job.id, { workspaceId: ws, reason: 'MT002_TEST' });
    expect(requeued.status).toBe('QUEUED');
    expect(requeued.leaseId).toBeNull();
    expect(requeued.leaseOwner).toBeNull();

    const blocked = await claimDueJobs(ws, 'mt002-requeue-worker', { now: new Date(), limit: 1, leaseTtlMs: 60_000 });
    expect(blocked).toEqual([]);

    const after = await getJob(job.id, ws);
    expect(after.status).toBe('QUEUED');
    expect(after.leaseId).toBeNull();
    expect(after.leaseOwner).toBeNull();
  }, 120_000);
});

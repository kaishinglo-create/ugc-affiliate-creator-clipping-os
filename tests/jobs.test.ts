import 'dotenv/config';
import path from 'node:path';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import {
  createJob,
  claimDueJobs,
  completeJob,
  completeJobFenced,
  failJob,
  cancelJob,
  heartbeatJob,
  recoverExpiredJobs,
} from '../src/jobs.js';
import {
  HYPERFRAMES_JOB_TIMEOUT_RESERVE_MS,
  hyperframesJobPayloadSchema,
  registerHyperframesRenderOutput,
} from '../src/hyperframes-render.js';
import { workspaceMediaRoot } from '../src/media-workspace.js';
import { createDefinition, executeRun, startRun } from '../src/workflows.js';

const HYPERFRAMES_JOB_PAYLOAD = {
  stage: 'queued',
  progress: 0,
  input: { render: { inputHtmlPath: 'in/render.html', output: { format: 'mp4', fileName: 'out.mp4' } } },
};

/**
 * The local dev database predates migration `20261215180000_hyperframes_render_job_type`,
 * so the `HYPERFRAMES_RENDER` JobType enum value is not available here (CI applies
 * all migrations). The scheduler/asset mechanisms under test are type-independent,
 * therefore the job rows are created as WORKFLOW_RUN.
 */
const SCHEDULER_TEST_JOB_TYPE = 'WORKFLOW_RUN' as const;

async function purgeWorkspace(workspaceId: string): Promise<void> {
  await withWorkspaceTransaction(workspaceId, async (tx: any) => {
    await tx.auditEvent.deleteMany({ where: { workspaceId } });
    await tx.assetVersion.deleteMany({ where: { workspaceId } });
    await tx.job.deleteMany({ where: { workspaceId } });
  }).catch(() => undefined);
}

describe('jobs', () => {
  let app: any;
  beforeAll(async () => { app = await buildServer(); });
  afterAll(async () => { await app.close(); await prisma.$disconnect(); });

  it('creates, claims, heartbeats and completes a job', async () => {
    const email = `job-${Date.now()}@x.com`;
    const slug = `job-${Date.now()}`;
    const r = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: 'JOB', workspaceSlug: slug } });
    const ws = r.json().workspace.id;

    const job = await createJob({ workspaceId: ws, type: 'WORKFLOW_RUN', category: 'workflow', payload: { hello: 'world' }, idempotencyKey: `job-key-${Date.now()}` });
    expect(job.status).toBe('QUEUED');

    const claimed = await claimDueJobs(ws, 'worker-test', { now: new Date(), limit: 1, leaseTtlMs: 60_000 });
    expect(claimed.length).toBe(1);
    expect(claimed[0].status).toBe('RUNNING');
    expect(claimed[0].leaseOwner).toBe('worker-test');
    expect(claimed[0].attempts).toBe(1);

    const hb = await heartbeatJob(claimed[0].id, claimed[0].leaseId, 'worker-test', { now: new Date(), workspaceId: ws });
    expect(hb.heartbeatAt).not.toBeNull();

    const done = await completeJob(claimed[0].id, { workspaceId: ws, leaseId: claimed[0].leaseId, workerId: 'worker-test' });
    expect(done.status).toBe('SUCCEEDED');

    await withWorkspaceTransaction(ws, (tx: any) => tx.job.deleteMany({ where: { workspaceId: ws } }));
  });

  it('retries with backoff and dead-letters after max attempts', async () => {
    const email = `jobr-${Date.now()}@x.com`;
    const slug = `jobr-${Date.now()}`;
    const r = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: 'JOBR', workspaceSlug: slug } });
    const ws = r.json().workspace.id;

    await createJob({ workspaceId: ws, type: 'WORKFLOW_RUN', category: 'workflow', payload: {}, idempotencyKey: `jobr-key-${Date.now()}`, maxAttempts: 2 });
    const claimed = await claimDueJobs(ws, 'worker-test', { now: new Date(), limit: 1, leaseTtlMs: 60_000 });
    const retry = await failJob(claimed[0].id, { error: 'TRANSIENT', retryable: true, maxAttempts: 2 }, { workspaceId: ws, leaseId: claimed[0].leaseId, workerId: 'worker-test' });
    expect(retry.status).toBe('RETRY_WAIT');
    expect(retry.attempts).toBe(1);

    const retryDue = new Date(Date.now() + 60_000);
    const claimed2 = await claimDueJobs(ws, 'worker-test', { now: retryDue, limit: 1, leaseTtlMs: 60_000 });
    expect(claimed2.length).toBe(1);
    const dead = await failJob(claimed2[0].id, { error: 'TRANSIENT', retryable: true, maxAttempts: 2 }, { workspaceId: ws, leaseId: claimed2[0].leaseId, workerId: 'worker-test' });
    expect(dead.status).toBe('DEAD_LETTER');
    expect(dead.attempts).toBe(2);

    await withWorkspaceTransaction(ws, (tx: any) => tx.job.deleteMany({ where: { workspaceId: ws } }));
  });

  it('rejects duplicate idempotency keys', async () => {
    const email = `jobi-${Date.now()}@x.com`;
    const slug = `jobi-${Date.now()}`;
    const r = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: 'JOBI', workspaceSlug: slug } });
    const ws = r.json().workspace.id;
    const key = `jobi-key-${Date.now()}`;
    const first = await createJob({ workspaceId: ws, type: 'WORKFLOW_RUN', category: 'workflow', payload: { a: 1 }, idempotencyKey: key });
    const second = await createJob({ workspaceId: ws, type: 'WORKFLOW_RUN', category: 'workflow', payload: { a: 1 }, idempotencyKey: key });
    expect(second.id).toBe(first.id);

    await withWorkspaceTransaction(ws, (tx: any) => tx.job.deleteMany({ where: { workspaceId: ws } }));
  });

  it('cancels a job and blocks workflow jobs via kill switch', async () => {
    const email = `jobk-${Date.now()}@x.com`;
    const slug = `jobk-${Date.now()}`;
    const r = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: 'JOBK', workspaceSlug: slug } });
    const ws = r.json().workspace.id;

    const def = await createDefinition(ws, 'Job kill', [{ name: 'step1', action: 'echo' }]);
    const run = await startRun(ws, def.id, { hello: 'block' }, `jobk-run-${Date.now()}`);
    const createdJobs: any = await withWorkspaceTransaction(ws, (tx: any) => tx.job.findMany({ where: { workflowRunId: run.id } }));
    expect(createdJobs.length).toBe(1);
    expect(createdJobs[0].type).toBe('WORKFLOW_RUN');

    const claimed = await claimDueJobs(ws, 'worker-test', { now: new Date(), limit: 1, leaseTtlMs: 60_000 });
    expect(claimed.length).toBe(1);
    const cancelled = await cancelJob(claimed[0].id, { reason: 'TEST_CANCEL', workspaceId: ws });
    expect(cancelled.status).toBe('CANCELLED');
    const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
    const cookie = login.headers['set-cookie'];
    const act = await app.inject({ method: 'POST', url: '/api/security/kill-switch/activate', headers: { cookie, 'x-workspace-id': ws }, payload: { reason: 'test-kill' } });
    expect(act.statusCode).toBe(200);
    const executed = await executeRun(ws, run.id);
    expect(executed.status).toBe('cancelled');
    const blockedJobs: any = await withWorkspaceTransaction(ws, (tx: any) => tx.job.findMany({ where: { workflowRunId: run.id } }));
    expect(blockedJobs[0].status).toBe('CANCELLED');

    await withWorkspaceTransaction(ws, (tx: any) => tx.job.deleteMany({ where: { workspaceId: ws } }));
  });

  // --- B5: a fenced completion that does not apply must never look like success.

  it('reports applied=false and writes no result when the lease is expired or wrong', async () => {
    const email = `jobf-${Date.now()}@x.com`;
    const slug = `jobf-${Date.now()}`;
    const signup = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: 'JOBF', workspaceSlug: slug } });
    const ws = signup.json().workspace.id;
    const job = await createJob({ workspaceId: ws, type: 'WORKFLOW_RUN', payload: { hello: 'world' }, idempotencyKey: `jobf-key-${Date.now()}` });
    const [claimed] = await claimDueJobs(ws, 'worker-test', { now: new Date(), limit: 1, leaseTtlMs: 60_000 });
    expect(claimed).toBeDefined();

    // Wrong lease/worker: the fence matches no row.
    const wrong = await completeJobFenced(job.id, {
      workspaceId: ws,
      leaseId: 'not-the-lease',
      workerId: 'worker-test',
      data: { outputPath: 'out/stale.mp4' },
    });
    expect(wrong.applied).toBe(false);
    expect(wrong.job.status).toBe('RUNNING');

    // Expired lease: lease id/owner match but the lease is no longer valid.
    await withWorkspaceTransaction(ws, (tx: any) => tx.job.update({
      where: { id: job.id },
      data: { leaseExpiresAt: new Date(Date.now() - 1_000) },
    }));
    const expired = await completeJobFenced(job.id, {
      workspaceId: ws,
      leaseId: claimed.leaseId,
      workerId: 'worker-test',
      data: { outputPath: 'out/stale.mp4' },
    });
    expect(expired.applied).toBe(false);
    expect(expired.job.status).toBe('RUNNING');
    expect(expired.job.leaseOwner).toBe('worker-test');
    // No result payload leaked into the job, and no legacy success either.
    expect(expired.job.payload).not.toHaveProperty('result');
    const legacy = await completeJob(job.id, { workspaceId: ws, leaseId: claimed.leaseId, workerId: 'worker-test', data: { outputPath: 'out/stale.mp4' } });
    expect(legacy.status).toBe('RUNNING');
    expect(legacy.payload).not.toHaveProperty('result');

    await purgeWorkspace(ws);
  });

  it('applies a fenced completion and persists the result payload exactly once', async () => {
    const email = `jobfa-${Date.now()}@x.com`;
    const slug = `jobfa-${Date.now()}`;
    const signup = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: 'JOBFA', workspaceSlug: slug } });
    const ws = signup.json().workspace.id;
    const job = await createJob({ workspaceId: ws, type: 'WORKFLOW_RUN', payload: { hello: 'world' }, idempotencyKey: `jobfa-key-${Date.now()}` });
    const [claimed] = await claimDueJobs(ws, 'worker-test', { now: new Date(), limit: 1, leaseTtlMs: 60_000 });

    const renderResult = { outputPath: 'workspace/out/test.mp4', bytes: 42, sha256: 'a'.repeat(64) };
    const first = await completeJobFenced(job.id, { workspaceId: ws, leaseId: claimed.leaseId, workerId: 'worker-test', data: renderResult });
    expect(first.applied).toBe(true);
    expect(first.job.status).toBe('SUCCEEDED');
    expect(first.job.payload).toMatchObject({ hello: 'world', result: renderResult });

    // A double completion is idempotent: no second applied transition.
    const second = await completeJobFenced(job.id, { workspaceId: ws, leaseId: claimed.leaseId, workerId: 'worker-test', data: { outputPath: 'out/other.mp4' } });
    expect(second.applied).toBe(false);
    expect(second.job.payload).toMatchObject({ hello: 'world', result: renderResult });

    await purgeWorkspace(ws);
  });

  // --- B3: the attempt deadline is armed at claim and cleared for every retry.

  it('arms timeoutAt at claim (not at enqueue) and clears it for a retry', async () => {
    const email = `jobt-${Date.now()}@x.com`;
    const slug = `jobt-${Date.now()}`;
    const signup = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: 'JOBT', workspaceSlug: slug } });
    const ws = signup.json().workspace.id;
    const job = await createJob({
      workspaceId: ws,
      type: SCHEDULER_TEST_JOB_TYPE,
      payload: HYPERFRAMES_JOB_PAYLOAD,
      idempotencyKey: `jobt-key-${Date.now()}`,
      timeoutMs: 60_000,
      maxAttempts: 3,
    });
    expect(job.timeoutAt).toBeNull();

    const claimedAt = new Date();
    const [claimed] = await claimDueJobs(ws, 'worker-test', { now: claimedAt, limit: 1, types: [SCHEDULER_TEST_JOB_TYPE], leaseTtlMs: 60_000 });
    expect(claimed).toBeDefined();
    expect(claimed.timeoutAt).not.toBeNull();
    expect(new Date(claimed.timeoutAt).getTime()).toBeGreaterThan(claimedAt.getTime());

    const retry = await failJob(claimed.id, { error: 'TRANSIENT', retryable: true }, { workspaceId: ws, leaseId: claimed.leaseId, workerId: 'worker-test' });
    expect(retry.status).toBe('RETRY_WAIT');
    // B3: the stale deadline is gone, so the claim filter cannot skip the job.
    expect(retry.timeoutAt).toBeNull();

    const reclaimed = await claimDueJobs(ws, 'worker-test', { now: new Date(Date.now() + 60_000), limit: 1, types: [SCHEDULER_TEST_JOB_TYPE], leaseTtlMs: 60_000 });
    expect(reclaimed.length).toBe(1);
    expect(reclaimed[0].id).toBe(job.id);
    expect(reclaimed[0].timeoutAt).not.toBeNull();

    await purgeWorkspace(ws);
  });

  it('recovers a timed-out job into RETRY_WAIT without leaving a stale deadline (no zombie)', async () => {
    const email = `jobz-${Date.now()}@x.com`;
    const slug = `jobz-${Date.now()}`;
    const signup = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: 'JOBZ', workspaceSlug: slug } });
    const ws = signup.json().workspace.id;
    const job = await createJob({
      workspaceId: ws,
      type: SCHEDULER_TEST_JOB_TYPE,
      payload: HYPERFRAMES_JOB_PAYLOAD,
      idempotencyKey: `jobz-key-${Date.now()}`,
      timeoutMs: 60_000,
      maxAttempts: 3,
    });
    const [claimed] = await claimDueJobs(ws, 'worker-test', { now: new Date(), limit: 1, types: [SCHEDULER_TEST_JOB_TYPE], leaseTtlMs: 600_000 });
    expect(claimed).toBeDefined();

    // The attempt deadline expired while the worker is still RUNNING.
    await withWorkspaceTransaction(ws, (tx: any) => tx.job.update({
      where: { id: job.id },
      data: { timeoutAt: new Date(Date.now() - 1_000) },
    }));
    await recoverExpiredJobs(ws, { now: new Date() });

    const recovered: any = await withWorkspaceTransaction(ws, (tx: any) => tx.job.findUnique({ where: { id: job.id } }));
    expect(recovered.status).toBe('RETRY_WAIT');
    expect(recovered.lastError).toBe('JOB_TIMEOUT');
    expect(recovered.timeoutAt).toBeNull();
    expect(recovered.leaseId).toBeNull();

    const reclaimed = await claimDueJobs(ws, 'worker-test', { now: new Date(Date.now() + 1_000), limit: 1, types: [SCHEDULER_TEST_JOB_TYPE], leaseTtlMs: 60_000 });
    expect(reclaimed.length).toBe(1);
    expect(reclaimed[0].id).toBe(job.id);
    expect(reclaimed[0].attempts).toBe(2);

    await purgeWorkspace(ws);
  });

  it('rejects a job payload whose timeoutMs does not cover the render timeout plus reserve', () => {
    const render = { inputHtmlPath: 'in/render.html', output: { format: 'mp4', fileName: 'out.mp4' }, timeoutMs: 120_000 };
    const tooLow = hyperframesJobPayloadSchema.safeParse({ render, timeoutMs: 120_000 + HYPERFRAMES_JOB_TIMEOUT_RESERVE_MS - 1 });
    expect(tooLow.success).toBe(false);
    if (!tooLow.success) {
      expect(tooLow.error.issues.some((issue) => issue.path.join('.') === 'timeoutMs')).toBe(true);
      expect(tooLow.error.issues.map((issue) => issue.message).join(' ')).toContain('JOB_TIMEOUT_TOO_LOW');
    }

    const exact = hyperframesJobPayloadSchema.safeParse({ render, timeoutMs: 120_000 + HYPERFRAMES_JOB_TIMEOUT_RESERVE_MS });
    expect(exact.success).toBe(true);

    // The guard must also work through the default job timeout (300_000).
    const defaulted = hyperframesJobPayloadSchema.safeParse({ render: { ...render, timeoutMs: 400_000 } });
    expect(defaulted.success).toBe(false);
    const defaultedOk = hyperframesJobPayloadSchema.safeParse({ render: { ...render, timeoutMs: 400_000 }, timeoutMs: 430_000 });
    expect(defaultedOk.success).toBe(true);
    expect(hyperframesJobPayloadSchema.safeParse({
      render,
      manifestPath: '/workspace/user-controlled-manifest.json',
      timeoutMs: 150_000,
    }).success).toBe(false);
  });

  it('does not settle a running job after its lease expires', async () => {
    const email = `jobfence-${Date.now()}@x.com`;
    const slug = `jobfence-${Date.now()}`;
    const signup = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: 'JOBFENCE', workspaceSlug: slug } });
    const ws = signup.json().workspace.id;
    const job = await createJob({
      workspaceId: ws,
      type: SCHEDULER_TEST_JOB_TYPE,
      payload: {},
      idempotencyKey: `jobfence-key-${Date.now()}`,
      maxAttempts: 2,
    });
    const [claimed] = await claimDueJobs(ws, 'worker-test', { now: new Date(), limit: 1, types: [SCHEDULER_TEST_JOB_TYPE], leaseTtlMs: 60_000 });
    await withWorkspaceTransaction(ws, (tx: any) => tx.job.update({
      where: { id: job.id },
      data: { leaseExpiresAt: new Date(Date.now() - 1_000) },
    }));

    const staleFailure = await failJob(job.id, {
      error: 'STALE_WORKER_FAILURE',
      retryable: false,
    }, { workspaceId: ws, leaseId: claimed.leaseId, workerId: 'worker-test' });
    expect(staleFailure.status).toBe('RUNNING');
    expect(staleFailure.leaseId).toBe(claimed.leaseId);
    expect(staleFailure.lastError).not.toBe('STALE_WORKER_FAILURE');

    await purgeWorkspace(ws);
  });

  // --- B4: one render completion registers exactly one asset and one success audit.

  it('registers exactly one asset and one success audit for a fenced render completion', async () => {
    const email = `joba-${Date.now()}@x.com`;
    const slug = `joba-${Date.now()}`;
    const signup = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: 'JOBA', workspaceSlug: slug } });
    const ws = signup.json().workspace.id;
    const job = await createJob({
      workspaceId: ws,
      type: SCHEDULER_TEST_JOB_TYPE,
      payload: HYPERFRAMES_JOB_PAYLOAD,
      idempotencyKey: `joba-key-${Date.now()}`,
      timeoutMs: 300_000,
      maxAttempts: 2,
    });
    const [claimed] = await claimDueJobs(ws, 'worker-test', { now: new Date(), limit: 1, types: [SCHEDULER_TEST_JOB_TYPE], leaseTtlMs: 60_000 });
    expect(claimed).toBeDefined();

    const workspaceRoot = workspaceMediaRoot(ws);
    const sha256 = 'b'.repeat(64);
    const result = {
      ok: true,
      outputPath: path.join(workspaceRoot, 'out', `render-${job.id.slice(-8)}.mp4`),
      bytes: 4_096,
      sha256,
      profile: 'PREVIEW',
      evidence: { manifest: { verified: true, errors: [], required: ['hyperframes'] }, quality: { ok: true, codecName: 'h264' } },
    };
    const completionOptions = {
      workspaceId: ws,
      leaseId: claimed.leaseId,
      workerId: 'worker-test',
      data: { ...result, releaseIntent: 'NOT_RELEASED' },
      onApplied: async (tx: any) => registerHyperframesRenderOutput({
        tx,
        workspaceId: ws,
        jobId: job.id,
        workerId: 'worker-test',
        attempts: Number(claimed.attempts ?? 1),
        workspaceRoot,
        result: result as any,
      }),
    };

    const first = await completeJobFenced(job.id, completionOptions);
    expect(first.applied).toBe(true);
    // Duplicate completion (retry / double settle) must not register anything twice.
    const second = await completeJobFenced(job.id, completionOptions);
    expect(second.applied).toBe(false);

    const assets: any[] = await withWorkspaceTransaction(ws, (tx: any) => tx.assetVersion.findMany({ where: { workspaceId: ws, type: 'hyperframes_render' } }));
    expect(assets.length).toBe(1);
    expect(assets[0].url).toBe(`out/render-${job.id.slice(-8)}.mp4`);
    expect(assets[0].status).toBe('rendered');

    const audits: any[] = await withWorkspaceTransaction(ws, (tx: any) => tx.auditEvent.findMany({ where: { workspaceId: ws, type: 'hyperframes_render_succeeded' } }));
    expect(audits.length).toBe(1);
    const auditData: any = audits[0].data;
    expect(auditData.jobId).toBe(job.id);
    expect(auditData.sha256).toBe(sha256);
    expect(auditData.outputPath).toBe(`out/render-${job.id.slice(-8)}.mp4`);
    expect(auditData.releaseIntent).toBe('NOT_RELEASED');
    expect(auditData.assetVersionId).toBe(assets[0].id);

    await purgeWorkspace(ws);
  });

  it('registers nothing when the completion fence does not apply', async () => {
    const email = `jobn-${Date.now()}@x.com`;
    const slug = `jobn-${Date.now()}`;
    const signup = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: 'JOBN', workspaceSlug: slug } });
    const ws = signup.json().workspace.id;
    const job = await createJob({
      workspaceId: ws,
      type: SCHEDULER_TEST_JOB_TYPE,
      payload: HYPERFRAMES_JOB_PAYLOAD,
      idempotencyKey: `jobn-key-${Date.now()}`,
      timeoutMs: 300_000,
      maxAttempts: 2,
    });
    const [claimed] = await claimDueJobs(ws, 'worker-test', { now: new Date(), limit: 1, types: [SCHEDULER_TEST_JOB_TYPE], leaseTtlMs: 60_000 });
    const workspaceRoot = workspaceMediaRoot(ws);
    const result = {
      ok: true,
      outputPath: path.join(workspaceRoot, 'out', `render-${job.id.slice(-8)}.mp4`),
      bytes: 1_024,
      sha256: 'c'.repeat(64),
      profile: 'PREVIEW',
      evidence: {},
    };
    await withWorkspaceTransaction(ws, (tx: any) => tx.job.update({ where: { id: job.id }, data: { leaseExpiresAt: new Date(Date.now() - 1_000) } }));

    const fenced = await completeJobFenced(job.id, {
      workspaceId: ws,
      leaseId: claimed.leaseId,
      workerId: 'worker-test',
      data: { ...result, releaseIntent: 'NOT_RELEASED' },
      onApplied: async (tx: any) => registerHyperframesRenderOutput({
        tx,
        workspaceId: ws,
        jobId: job.id,
        workerId: 'worker-test',
        attempts: 1,
        workspaceRoot,
        result: result as any,
      }),
    });
    expect(fenced.applied).toBe(false);
    expect(fenced.job.status).toBe('RUNNING');

    const assets: any[] = await withWorkspaceTransaction(ws, (tx: any) => tx.assetVersion.findMany({ where: { workspaceId: ws } }));
    expect(assets.length).toBe(0);
    const audits: any[] = await withWorkspaceTransaction(ws, (tx: any) => tx.auditEvent.findMany({ where: { workspaceId: ws, type: 'hyperframes_render_succeeded' } }));
    expect(audits.length).toBe(0);

    await purgeWorkspace(ws);
  });
});

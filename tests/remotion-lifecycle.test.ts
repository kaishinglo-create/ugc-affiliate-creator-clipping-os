import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { claimDueJobs, cancelJob, completeJob, failJob, heartbeatJob } from '../src/jobs.js';
import { remotionRenderPayload } from '../src/remotion-render.js';

/** REMOTION_RENDER job lifecycle: claim, heartbeat, retry, cancel, profiles. */
describe('remotion render job lifecycle', () => {
  let app: any;
  let workspaceId = '';
  const cleanupIds: string[] = [];

  beforeAll(async () => {
    process.env.UGC_STOP_FILE = `/tmp/opencode/ugc-stop-clear-${randomUUID()}`;
    rmSync(process.env.UGC_STOP_FILE, { force: true });
    app = await buildServer();
    const id = randomUUID().slice(0, 12);
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/signup',
      payload: { email: `remlc-${id}@example.test`, password: `Rem-${id}-pw`, name: 'Rem LC', workspaceName: 'Rem LC', workspaceSlug: `remlc-${id}` },
    });
    expect(res.statusCode).toBe(201);
    workspaceId = res.json().workspace.id;
  });

  afterAll(async () => {
    if (workspaceId) await withWorkspaceTransaction(workspaceId, (tx: any) => tx.job.deleteMany({ where: { workspaceId } })).catch(() => undefined);
    if (app) await app.close();
    await prisma.$disconnect();
  });

  async function enqueue(key: string, profile = 'PREVIEW') {
    // Use the domain function directly for lifecycle control; the API path is
    // covered by tests/remotion-e2e-job.test.ts.
    const { enqueueRemotionRender } = await import('../src/remotion-render.js');
    const job = await enqueueRemotionRender(workspaceId, {
      compositionId: 'CtaVideo', outputName: `lc-${key}`, profile, inputProps: {},
    }, `lc-${key}`);
    cleanupIds.push(job.id);
    return job;
  }

  it('normalizes render profiles and frame ranges through the schema', () => {
    const base = remotionRenderPayload.parse({ compositionId: 'CtaVideo', outputName: 'lc-normalized' });
    expect(base.profile).toBe('DRAFT');
    expect(base.project).toBe('my-video');
    expect(base.timeoutMs).toBeGreaterThanOrEqual(10_000);
    const preview = remotionRenderPayload.parse({ compositionId: 'CtaVideo', outputName: 'lc-normalized-2', profile: 'PREVIEW', frameRange: { start: 0, end: 5 } });
    expect(preview.profile).toBe('PREVIEW');
    expect(preview.frameRange).toEqual({ start: 0, end: 5 });
  });

  it('claims with lease, heartbeats, retries and cancels a render job', async () => {
    const job = await enqueue('claim');
    const claimed = await claimDueJobs(workspaceId, 'rem-worker', { now: new Date(), limit: 1, leaseTtlMs: 60_000, types: ['REMOTION_RENDER'] });
    const found = claimed.find((j: any) => j.id === job.id);
    expect(found).toBeTruthy();
    expect(found.status).toBe('RUNNING');
    expect(found.leaseOwner).toBe('rem-worker');

    const hb = await heartbeatJob(job.id, found.leaseId, 'rem-worker', { now: new Date(), workspaceId, extendMs: 60_000 });
    expect(hb.heartbeatAt).not.toBeNull();

    const retried = await failJob(job.id, { error: 'TRANSIENT_RENDER', retryable: true }, { workspaceId, workerId: 'rem-worker', leaseId: found.leaseId });
    expect(retried.status).toBe('RETRY_WAIT');

    const due = new Date(Date.now() + 120_000);
    const claimed2 = await claimDueJobs(workspaceId, 'rem-worker', { now: due, limit: 5, leaseTtlMs: 60_000, types: ['REMOTION_RENDER'] });
    const found2 = claimed2.find((j: any) => j.id === job.id);
    expect(found2).toBeTruthy();
    const cancelled = await cancelJob(job.id, { workspaceId, workerId: 'rem-worker', leaseId: found2.leaseId });
    expect(cancelled.status).toBe('CANCELLED');
  });

  it('fences a stale lease and does not complete a fenced-out render', async () => {
    const job = await enqueue('fence');
    const claimed = await claimDueJobs(workspaceId, 'rem-worker-1', { now: new Date(), limit: 5, leaseTtlMs: 60_000, types: ['REMOTION_RENDER'] });
    const found = claimed.find((j: any) => j.id === job.id);
    expect(found).toBeTruthy();
    // Wrong lease must not complete the job.
    const fenced = await completeJob(job.id, { workspaceId, workerId: 'rem-worker-2', leaseId: 'wrong-lease' } as any);
    expect(fenced.status).toBe('RUNNING');
    await cancelJob(job.id, { workspaceId, workerId: 'rem-worker-1', leaseId: found.leaseId });
  });
});

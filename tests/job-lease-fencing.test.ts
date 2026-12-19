import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { claimDueJobs, completeJob, createJob, failJob, heartbeatJob } from '../src/jobs.js';

const createdWorkspaces: string[] = [];

afterEach(async () => {
  if (createdWorkspaces.length) {
    const ids = createdWorkspaces.splice(0);
    await prisma.job.deleteMany({ where: { workspaceId: { in: ids } } }).catch(() => {});
    await prisma.workspace.deleteMany({ where: { id: { in: ids } } }).catch(() => {});
  }
  await prisma.$disconnect();
});

async function workspace(): Promise<string> {
  const id = `job-lease-${randomUUID()}`;
  createdWorkspaces.push(id);
  await prisma.workspace.create({ data: { id, name: 'Job Lease', slug: id } });
  return id;
}

describe('job lease/ownership fencing (real PostgreSQL)', () => {
  it('rejects stale worker heartbeat/complete/fail and keeps lease owner state', async () => {
    const workspaceId = await workspace();
    const job = await createJob({ workspaceId, type: 'WORKFLOW_RUN', payload: { a: 1 } } as any);
    const [claimed] = await claimDueJobs(workspaceId, 'worker-a', { leaseTtlMs: 60_000 });
    expect(claimed.id).toBe(job.id);

    const wrongLeaseHeartbeat = await heartbeatJob(job.id, 'wrong-lease', 'worker-a', { workspaceId, extendMs: 60_000 });
    expect(wrongLeaseHeartbeat.status).toBe('RUNNING');
    expect(wrongLeaseHeartbeat.leaseOwner).toBe('worker-a');

    const wrongWorkerComplete = await completeJob(job.id, { workspaceId, leaseId: claimed.leaseId, workerId: 'worker-b' } as any);
    expect(wrongWorkerComplete.status).toBe('RUNNING');
    expect(wrongWorkerComplete.leaseOwner).toBe('worker-a');

    const wrongLeaseFail = await failJob(job.id, { error: 'x', retryable: false }, { workspaceId, leaseId: 'wrong', workerId: 'worker-a' } as any);
    expect(wrongLeaseFail.status).toBe('RUNNING');

    const ok = await completeJob(job.id, { workspaceId, leaseId: claimed.leaseId, workerId: 'worker-a' } as any);
    expect(ok.status).toBe('SUCCEEDED');
  });

  it('does not heartbeat an expired lease', async () => {
    const workspaceId = await workspace();
    const job = await createJob({ workspaceId, type: 'WORKFLOW_RUN', payload: { a: 1 } } as any);
    const [claimed] = await claimDueJobs(workspaceId, 'worker-a', { leaseTtlMs: 1 });
    await new Promise((r) => setTimeout(r, 10));
    const hb = await heartbeatJob(job.id, claimed.leaseId, 'worker-a', { workspaceId, extendMs: 60_000, now: new Date(Date.now() + 1000) });
    // expired lease => no renewal/complete; should remain RUNNING with old lease and unchanged expiry
    expect(hb.status).toBe('RUNNING');
    expect(hb.leaseId).toBe(claimed.leaseId);
    expect(new Date(hb.leaseExpiresAt).getTime()).toBe(new Date(claimed.leaseExpiresAt).getTime());
  });

  it('rejects complete/fail when lease id is missing for a leased running job', async () => {
    const workspaceId = await workspace();
    const job = await createJob({ workspaceId, type: 'WORKFLOW_RUN', payload: { a: 1 } } as any);
    const [claimed] = await claimDueJobs(workspaceId, 'worker-a', { leaseTtlMs: 60_000 });
    expect(claimed.id).toBe(job.id);

    const noLeaseComplete = await completeJob(job.id, { workspaceId, workerId: 'worker-a' } as any);
    expect(noLeaseComplete.status).toBe('RUNNING');
    expect(noLeaseComplete.leaseOwner).toBe('worker-a');

    const noLeaseFail = await failJob(job.id, { error: 'x', retryable: false }, { workspaceId, workerId: 'worker-a' } as any);
    expect(noLeaseFail.status).toBe('RUNNING');
    expect(noLeaseFail.leaseOwner).toBe('worker-a');
  });

  it('isolates jobs by workspace', async () => {
    const wsA = await workspace();
    const wsB = await workspace();
    const jobA = await createJob({ workspaceId: wsA, type: 'WORKFLOW_RUN', payload: { a: 1 }, idempotencyKey: 'k' } as any);
    const jobB = await createJob({ workspaceId: wsB, type: 'WORKFLOW_RUN', payload: { b: 1 }, idempotencyKey: 'k' } as any);
    expect(jobA.id).not.toBe(jobB.id);
    const aJobs = await withWorkspaceTransaction<Array<{ id: string }>>(wsA, (tx) =>
      tx.job.findMany({ where: { workspaceId: wsA }, select: { id: true } }),
    );
    const bJobs = await withWorkspaceTransaction<Array<{ id: string }>>(wsB, (tx) =>
      tx.job.findMany({ where: { workspaceId: wsB }, select: { id: true } }),
    );
    expect(aJobs).toHaveLength(1);
    expect(bJobs).toHaveLength(1);
    expect(aJobs[0]?.id).toBe(jobA.id);
    expect(bJobs[0]?.id).toBe(jobB.id);
  });
});

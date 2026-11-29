import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { recordIncident } from '../src/incident-monitor.js';
import { approveRecovery, executeRecovery, planRecovery, rollbackRecovery } from '../src/recovery-engine.js';

let app: any;
const workspaceIds: string[] = [];
beforeAll(async () => { app = await buildServer(); });
afterAll(async () => {
  if (app) await app.close();
  await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  await prisma.$disconnect();
});

async function createWorkspace() {
  const suffix = randomUUID();
  const response = await app.inject({
    method: 'POST', url: '/api/auth/signup',
    payload: { email: `phase-j-rollback-${suffix}@example.com`,
      password: 'password1234', workspaceName: 'J rollback', workspaceSlug: `jr-${suffix}` },
  });
  expect(response.statusCode).toBe(201);
  const id = response.json().workspace.id as string;
  workspaceIds.push(id);
  return id;
}

describe('Phase J.5 recovery rollback hardening', () => {
  it('refuses to rewind a job claimed by a new worker, atomically', async () => {
    const workspaceId = await createWorkspace();
    const earlier = new Date(Date.now() - 15_000);
    const jobs: any[] = await withWorkspaceTransaction(workspaceId, async (tx: any) => [
      await tx.job.create({ data: { workspaceId, status: 'RETRY_WAIT', payload: {}, runAt: earlier } }),
      await tx.job.create({ data: { workspaceId, status: 'RETRY_WAIT', payload: {}, runAt: earlier } }),
    ]);
    const incident = await recordIncident({
      workspaceId, kind: 'due_retry_wait', severity: 'warning', evidence: { test: 'concurrent-worker' },
    });
    const planned = await planRecovery({ workspaceId, incidentId: incident.incident.id, actor: 'operator' });
    await approveRecovery({ workspaceId, recoveryRunId: planned.id, actor: 'operator' });
    const executed = await executeRecovery({ workspaceId, recoveryRunId: planned.id, actor: 'operator' });
    expect(executed.result.promoted).toBe(2);

    await withWorkspaceTransaction(workspaceId, async (tx: any) =>
      tx.job.update({ where: { id: jobs[1].id }, data: { status: 'RUNNING', leaseId: 'new-worker' } }));
    await expect(rollbackRecovery(workspaceId, planned.id, 'operator')).rejects.toThrow('ROLLBACK_CONFLICT');

    const state = await withWorkspaceTransaction(workspaceId, (tx: any) => Promise.all([
      tx.job.findUnique({ where: { id: jobs[0].id } }),
      tx.job.findUnique({ where: { id: jobs[1].id } }),
      tx.recoveryRun.findUnique({ where: { id: planned.id } }),
      tx.auditEvent.count({ where: { workspaceId, type: 'recovery_rolled_back' } }),
    ]));
    expect(state[0].status).toBe('QUEUED');
    expect(state[1].status).toBe('RUNNING');
    expect(state[2].status).toBe('succeeded');
    expect(state[3]).toBe(0);
  });

  it('does not silently approve repeat rollbacks', async () => {
    const workspaceId = await createWorkspace();
    const incident = await recordIncident({
      workspaceId, kind: 'due_retry_wait', severity: 'warning', evidence: { test: 'idempotency' },
    });
    const planned = await planRecovery({ workspaceId, incidentId: incident.incident.id, actor: 'operator' });
    await approveRecovery({ workspaceId, recoveryRunId: planned.id, actor: 'operator' });
    await executeRecovery({ workspaceId, recoveryRunId: planned.id, actor: 'operator' });
    expect((await rollbackRecovery(workspaceId, planned.id, 'operator'))?.status).toBe('rolled_back');
    await expect(rollbackRecovery(workspaceId, planned.id, 'operator')).rejects.toThrow('ROLLBACK_STATE_INVALID');
  });
});

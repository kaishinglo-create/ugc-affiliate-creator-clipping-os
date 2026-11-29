import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { hostCapacity, operationsSnapshot, quotaObservation, recoveryDailyLimit, workspaceOperations } from '../src/phase-j-capacity.js';

const workspaceIds: string[] = [];
let app: any;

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
    payload: {
      email: `phase-j-${suffix}@example.com`,
      password: 'password1234',
      workspaceName: 'J capacity',
      workspaceSlug: `j-${suffix}`,
    },
  });
  expect(response.statusCode).toBe(201);
  const id = response.json().workspace.id as string;
  workspaceIds.push(id);
  return id;
}

describe('Phase J.4 quota and J.6 observability', () => {
  it('uses the exact recovery-engine daily cap with bounded parsing', () => {
    expect(recoveryDailyLimit({} as NodeJS.ProcessEnv)).toBe(20);
    expect(recoveryDailyLimit({ PHASE_I_MAX_RECOVERIES_PER_WORKSPACE_DAILY: '5' } as NodeJS.ProcessEnv)).toBe(5);
    expect(recoveryDailyLimit({ PHASE_I_MAX_RECOVERIES_PER_WORKSPACE_DAILY: '999999' } as NodeJS.ProcessEnv)).toBe(1000);
    expect(recoveryDailyLimit({ PHASE_I_MAX_RECOVERIES_PER_WORKSPACE_DAILY: 'invalid' } as NodeJS.ProcessEnv)).toBe(20);
  });

  it('never reports negative remaining quota and rejects malformed counters', () => {
    expect(quotaObservation('ai_requests', 7, 5)).toMatchObject({ used: 7, remaining: 0, exhausted: true });
    expect(quotaObservation('ai_requests', 0, 0).exhausted).toBe(true);
    expect(() => quotaObservation('recoveries', -1, 5)).toThrow('INVALID_QUOTA_OBSERVATION');
  });

  it('reports real host observations separately from workspace counters', () => {
    const host = hostCapacity();
    expect(host.scope).toBe('host');
    expect(host.cpus).toBeGreaterThan(0);
    expect(host.memoryBytes.total).toBeGreaterThan(0);
    expect(host.filesystemBytes.total).toBeGreaterThan(0);
  });

  it('keeps audit-backed quotas and incidents separate across explicit workspaces', async () => {
    const first = await createWorkspace();
    const second = await createWorkspace();
    await withWorkspaceTransaction(first, async (tx: any) => {
      await tx.auditEvent.create({ data: { workspaceId: first, type: 'ai_request', data: { outcome: 'reserved' } } });
      await tx.auditEvent.create({ data: { workspaceId: first, type: 'incident_detected' } });
      await tx.incident.create({ data: { workspaceId: first, title: 'test', severity: 'critical', status: 'open' } });
      await tx.job.create({ data: { workspaceId: first, payload: {}, status: 'QUEUED' } });
    });
    const firstReport = await workspaceOperations(first);
    const secondReport = await workspaceOperations(second);
    expect(firstReport.quotas[0].used).toBe(1);
    expect(firstReport.jobs.queued).toBe(1);
    expect(firstReport.incidents).toMatchObject({ open: 1, criticalOpen: 1, detected24h: 1 });
    expect(firstReport.recovery.durations).toEqual({ sampleSize: 0, p95Ms: null });
    expect(secondReport.quotas[0].used).toBe(0);
    expect(secondReport.jobs.queued).toBe(0);
    expect(secondReport.incidents.open).toBe(0);
    expect((await operationsSnapshot([first, second])).workspaces.map(w => w.workspaceId)).toEqual([first, second]);
    await expect(operationsSnapshot([first, first])).rejects.toThrow('INVALID_WORKSPACE_INVENTORY');
    await expect(operationsSnapshot(['bad ID'])).rejects.toThrow('INVALID_WORKSPACE_INVENTORY');
  });
});

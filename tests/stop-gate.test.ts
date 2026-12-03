import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { rmSync, writeFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { assertStopClear, stopGateActive, stopGateStatus } from '../src/stop-gate.js';
import { recoveryStopped, approveRecovery, executeRecovery, planRecovery } from '../src/recovery-engine.js';
import { claimDueJobs, createJob } from '../src/jobs.js';
import { runEngineTick } from '../src/engine.js';
import { assertAutonomousAction } from '../src/k4-governance.js';
import { executePhaseGPipelineJob } from '../src/phase-g-pipeline.js';
import { recordIncident } from '../src/incident-monitor.js';
import { refreshStopped } from '../src/account-refresh-scheduler.js';

const createdWorkspaces: string[] = [];
const stopFiles: string[] = [];

afterEach(async () => {
  vi.unstubAllEnvs();
  for (const file of stopFiles.splice(0)) rmSync(file, { force: true });
  if (createdWorkspaces.length) {
    await prisma.workspace.deleteMany({ where: { id: { in: createdWorkspaces.splice(0) } } });
  }
  await prisma.$disconnect();
});

async function workspace(): Promise<string> {
  const id = `stop-${randomUUID()}`;
  createdWorkspaces.push(id);
  await prisma.workspace.create({ data: { id, name: 'STOP', slug: id } });
  return id;
}

function raiseStop(): string {
  const file = `/tmp/opencode/stop-gate-${process.pid}-${randomUUID()}`;
  writeFileSync(file, '');
  stopFiles.push(file);
  vi.stubEnv('UGC_STOP_FILE', file);
  return file;
}

describe('authoritative global STOP gate', () => {
  it('is fail-closed and read at call time', () => {
    const file = raiseStop();
    expect(stopGateActive()).toBe(true);
    expect(stopGateStatus()).toMatchObject({ active: true, reason: 'STOP_FILE_PRESENT' });
    expect(() => assertStopClear('test')).toThrow('STOP_ACTIVE:test');
    expect(recoveryStopped()).toBe(true);
    rmSync(file, { force: true });
    expect(stopGateActive()).toBe(false);
  });

  it('blocks job claims and engine work but keeps settlement paths available', async () => {
    const workspaceId = await workspace();
    await createJob({ workspaceId, type: 'WORKFLOW_RUN', payload: { kind: 'stop-test' } });
    raiseStop();
    expect(await claimDueJobs(workspaceId, 'stop-worker')).toEqual([]);
    const tick = await runEngineTick({ workspaceId, workerId: 'stop-worker' });
    expect(tick).toMatchObject({ stopped: true, claimed: 0, succeeded: 0 });
    const remaining: any[] = await withWorkspaceTransaction(workspaceId, (tx: any) =>
      tx.job.findMany({ where: { workspaceId } }));
    expect(remaining).toHaveLength(1);
    expect(remaining[0].status).toBe('QUEUED');
  });

  it('denies K4 actions under STOP with an isolated configuration', async () => {
    const workspaceId = await workspace();
    raiseStop();
    const decision = await assertAutonomousAction({ workspaceId, actor: 'operator', actionType: 'local_inspection' });
    expect(decision).toMatchObject({ allowed: false, reason: 'STOP_POLICY_ACTIVE' });
  });

  it('never rewrites the repository STOP flag', () => {
    raiseStop();
    expect(stopGateStatus().source).toMatch(/^\/tmp\/opencode\//);
  });

  it('skips a leased Phase G pipeline job instead of starting media work', async () => {
    const workspaceId = await workspace();
    const created = await createJob({
      workspaceId,
      type: 'PHASE_G_PIPELINE',
      category: 'MEDIA',
      payload: {
        stage: 'queued',
        progress: 0,
        input: { sourceName: 'source.mp4', outputPrefix: 'studio', profile: '9:16', rightsStatus: 'AUTHORIZED', highlights: [] },
      },
    });
    const [claimed] = await claimDueJobs(workspaceId, 'phase-g-worker', { types: ['PHASE_G_PIPELINE'], leaseTtlMs: 60_000 });
    expect(claimed?.id).toBe(created.id);

    raiseStop();
    const outcome = await executePhaseGPipelineJob(
      workspaceId,
      { id: claimed.id, leaseId: claimed.leaseId, payload: claimed.payload },
      'phase-g-worker',
      60_000,
    );
    expect(outcome).toEqual({ outcome: 'skipped', error: 'STOP_ACTIVE' });
    const after: any = await withWorkspaceTransaction(workspaceId, (tx: any) => tx.job.findUnique({ where: { id: created.id } }));
    expect(after.status).toBe('RUNNING');
    expect(after.payload.stage).toBe('queued');
  });

  it('blocks a recovery execution that has no time window while STOP is active', async () => {
    const workspaceId = await workspace();
    const incident = await recordIncident({ workspaceId, kind: 'INC-PH-01', severity: 'warning', evidence: { stopGate: true } });
    const plan = await planRecovery({ workspaceId, incidentId: incident.incident.id, actor: 'operator' });
    expect(plan.windowStart ?? null).toBeNull();
    const approved = await approveRecovery({ workspaceId, recoveryRunId: plan.id, actor: 'operator' });

    raiseStop();
    await expect(executeRecovery({ workspaceId, recoveryRunId: approved.id, actor: 'operator' }))
      .rejects.toThrow('RECOVERY_STOPPED');
    const after: any = await withWorkspaceTransaction(workspaceId, (tx: any) => tx.recoveryRun.findUnique({ where: { id: approved.id } }));
    expect(after.status).toBe('approved');
  });

  it('reports the account refresh scan as stopped under the same isolated gate', async () => {
    const file = raiseStop();
    expect(refreshStopped()).toBe(true);
    rmSync(file, { force: true });
    expect(refreshStopped()).toBe(false);
  });
});

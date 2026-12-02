import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { rmSync, writeFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { assertStopClear, stopGateActive, stopGateStatus } from '../src/stop-gate.js';
import { recoveryStopped } from '../src/recovery-engine.js';
import { claimDueJobs, createJob } from '../src/jobs.js';
import { runEngineTick } from '../src/engine.js';
import { assertAutonomousAction } from '../src/k4-governance.js';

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
});

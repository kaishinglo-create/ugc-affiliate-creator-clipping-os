import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { createJob } from '../src/jobs.js';

const createdWorkspaces: string[] = [];

afterEach(async () => {
  if (createdWorkspaces.length) {
    const ids = createdWorkspaces.splice(0);
    await prisma.job.deleteMany({ where: { workspaceId: { in: ids } } }).catch(() => {});
    await prisma.agentTask.deleteMany({ where: { workspaceId: { in: ids } } }).catch(() => {});
    await prisma.workflowRun.deleteMany({ where: { workspaceId: { in: ids } } }).catch(() => {});
    await prisma.workflowDefinition.deleteMany({ where: { workspaceId: { in: ids } } }).catch(() => {});
    await prisma.workspace.deleteMany({ where: { id: { in: ids } } }).catch(() => {});
  }
  await prisma.$disconnect();
});

async function workspace(name: string): Promise<string> {
  const id = `${name}-${randomUUID()}`;
  createdWorkspaces.push(id);
  await prisma.workspace.create({ data: { id, name, slug: id } });
  return id;
}

describe('job workspace reference isolation', () => {
  it('rejects cross-workspace parent/workflowRun/agentTask references', async () => {
    const wsA = await workspace('wsa');
    const wsB = await workspace('wsb');

    const { runA, taskA } = await withWorkspaceTransaction(wsA, async (tx) => {
      const def = await tx.workflowDefinition.create({ data: { workspaceId: wsA, name: 'd', steps: [] as any } });
      const run = await tx.workflowRun.create({ data: { workspaceId: wsA, definitionId: def.id, status: 'queued', input: {} as any } });
      const task = await tx.agentTask.create({ data: { workspaceId: wsA, name: 't', status: 'queued' } });
      return { runA: run, taskA: task };
    });

    const jobA = await createJob({ workspaceId: wsA, type: 'WORKFLOW_RUN', payload: { a: 1 } } as any);

    await expect(createJob({ workspaceId: wsB, type: 'WORKFLOW_RUN', payload: { b: 1 }, parentJobId: jobA.id } as any))
      .rejects.toThrow('JOB_PARENT_NOT_FOUND');

    await expect(createJob({ workspaceId: wsB, type: 'WORKFLOW_RUN', payload: { b: 1 }, workflowRunId: runA.id } as any))
      .rejects.toThrow('WORKFLOW_RUN_NOT_FOUND');

    await expect(createJob({ workspaceId: wsB, type: 'WORKFLOW_RUN', payload: { b: 1 }, agentTaskId: taskA.id } as any))
      .rejects.toThrow('AGENT_TASK_NOT_FOUND');

    const bJobs = await withWorkspaceTransaction(wsB, (tx) => tx.job.findMany({ where: { workspaceId: wsB } }));
    expect(bJobs).toHaveLength(0);
  });

  it('rejects non-existing references', async () => {
    const ws = await workspace('wsn');
    const missing = `missing-${randomUUID()}`;

    await expect(createJob({ workspaceId: ws, type: 'WORKFLOW_RUN', payload: {}, parentJobId: missing } as any))
      .rejects.toThrow('JOB_PARENT_NOT_FOUND');
    await expect(createJob({ workspaceId: ws, type: 'WORKFLOW_RUN', payload: {}, workflowRunId: missing } as any))
      .rejects.toThrow('WORKFLOW_RUN_NOT_FOUND');
    await expect(createJob({ workspaceId: ws, type: 'WORKFLOW_RUN', payload: {}, agentTaskId: missing } as any))
      .rejects.toThrow('AGENT_TASK_NOT_FOUND');

    const jobs = await withWorkspaceTransaction(ws, (tx) => tx.job.findMany({ where: { workspaceId: ws } }));
    expect(jobs).toHaveLength(0);
  });

  it('accepts valid same-workspace references for all three ref types', async () => {
    const ws = await workspace('wsv');
    const { run, task } = await withWorkspaceTransaction(ws, async (tx) => {
      const def = await tx.workflowDefinition.create({ data: { workspaceId: ws, name: 'd', steps: [] as any } });
      const run = await tx.workflowRun.create({ data: { workspaceId: ws, definitionId: def.id, status: 'queued', input: {} as any } });
      const task = await tx.agentTask.create({ data: { workspaceId: ws, name: 't', status: 'queued' } });
      return { run, task };
    });

    const parent = await createJob({ workspaceId: ws, type: 'WORKFLOW_RUN', payload: { p: 1 } } as any);
    const child = await createJob({
      workspaceId: ws,
      type: 'WORKFLOW_RUN',
      payload: { c: 1 },
      parentJobId: parent.id,
      workflowRunId: run.id,
      agentTaskId: task.id,
    } as any);

    expect(child.parentJobId).toBe(parent.id);
    expect(child.workflowRunId).toBe(run.id);
    expect(child.agentTaskId).toBe(task.id);
  });

  it('keeps external transaction usable after invalid ref and supports idempotent replay', async () => {
    const ws = await workspace('wstx');
    const other = await workspace('wsother');
    const foreignParent = await createJob({ workspaceId: other, type: 'WORKFLOW_RUN', payload: { x: 1 } } as any);

    const result = await withWorkspaceTransaction(ws, async (tx) => {
      await expect(createJob({ workspaceId: ws, type: 'WORKFLOW_RUN', payload: { bad: 1 }, parentJobId: foreignParent.id } as any, tx))
        .rejects.toThrow('JOB_PARENT_NOT_FOUND');

      // tx must remain usable (validation threw before any write/savepoint)
      const ok = await createJob({ workspaceId: ws, type: 'WORKFLOW_RUN', payload: { ok: 1 }, idempotencyKey: 'idem-ref-1' } as any, tx);
      const replay = await createJob({ workspaceId: ws, type: 'WORKFLOW_RUN', payload: { ok: 1 }, idempotencyKey: 'idem-ref-1' } as any, tx);
      return { ok, replay };
    });

    expect(result.replay.id).toBe(result.ok.id);
    const jobs = await withWorkspaceTransaction(ws, (tx) => tx.job.findMany({ where: { workspaceId: ws } }));
    expect(jobs).toHaveLength(1);
  });
});

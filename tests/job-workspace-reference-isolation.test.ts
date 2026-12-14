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
  it('rejects cross-workspace parent/workflowRun references', async () => {
    const wsA = await workspace('wsa');
    const wsB = await workspace('wsb');

    const runA = await withWorkspaceTransaction(wsA, async (tx) => {
      const def = await tx.workflowDefinition.create({ data: { workspaceId: wsA, name: 'd', steps: [] as any } });
      return tx.workflowRun.create({ data: { workspaceId: wsA, definitionId: def.id, status: 'queued', input: {} as any } });
    });

    const jobA = await createJob({ workspaceId: wsA, type: 'WORKFLOW_RUN', payload: { a: 1 } } as any);

    await expect(createJob({ workspaceId: wsB, type: 'WORKFLOW_RUN', payload: { b: 1 }, parentJobId: jobA.id } as any))
      .rejects.toThrow('JOB_PARENT_NOT_FOUND');

    await expect(createJob({ workspaceId: wsB, type: 'WORKFLOW_RUN', payload: { b: 1 }, workflowRunId: runA.id } as any))
      .rejects.toThrow('WORKFLOW_RUN_NOT_FOUND');

    const bJobs = await withWorkspaceTransaction(wsB, (tx) => tx.job.findMany({ where: { workspaceId: wsB } }));
    expect(bJobs).toHaveLength(0);
  });
});

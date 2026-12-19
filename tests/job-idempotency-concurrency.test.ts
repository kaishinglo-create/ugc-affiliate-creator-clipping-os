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
    await prisma.workspace.deleteMany({ where: { id: { in: ids } } }).catch(() => {});
  }
  await prisma.$disconnect();
});

async function workspace(): Promise<string> {
  const id = `job-idem-${randomUUID()}`;
  createdWorkspaces.push(id);
  await prisma.workspace.create({ data: { id, name: 'Job Idem', slug: id } });
  return id;
}

describe('createJob idempotency under real PostgreSQL concurrency', () => {
  it('returns same job for concurrent external-transaction creates with same idempotency key', async () => {
    const workspaceId = await workspace();
    const idempotencyKey = 'same-key-race';

    let release!: () => void;
    const barrier = new Promise<void>((r) => { release = r; });
    let entered = 0;

    const makeTx = (tx: any) => {
      let findCount = 0;
      return new Proxy(tx, {
        get(target, prop) {
          if (prop === 'job') {
            return new Proxy(target.job, {
              get(jt: any, jp: string) {
                if (jp === 'findUnique') {
                  return async (args: any) => {
                    findCount++;
                    // Force the race deterministically: both tx pre-checks miss.
                    if (findCount === 1) {
                      entered++;
                      if (entered < 2) await barrier; else release();
                      return null;
                    }
                    return jt.findUnique(args);
                  };
                }
                return jt[jp];
              },
            });
          }
          return (target as any)[prop];
        },
      });
    };

    const run = async (name: string) =>
      withWorkspaceTransaction(workspaceId, async (tx) => {
        const wrapped = makeTx(tx);
        const job = await createJob(
          { workspaceId, type: 'WORKFLOW_RUN', payload: { name }, idempotencyKey } as any,
          wrapped,
        );
        // Outer transaction must remain usable after conflict recovery.
        const count = await tx.job.count({ where: { workspaceId } });
        return { name, id: job.id, countAfter: count };
      });

    const [a, b] = await Promise.all([run('a'), run('b')]);
    expect(a.id).toBe(b.id);
    expect(a.countAfter).toBe(1);
    expect(b.countAfter).toBe(1);

    const jobs: any[] = await withWorkspaceTransaction(workspaceId, (tx) =>
      tx.job.findMany({ where: { workspaceId } }),
    );
    expect(jobs).toHaveLength(1);
    expect(jobs[0].id).toBe(a.id);
  });
});

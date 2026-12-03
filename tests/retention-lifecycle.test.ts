import 'dotenv/config';
import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { pruneExpiredSessions, runScheduledRetentionPurge } from '../src/data-governance.js';
import { runEngineTick } from '../src/engine.js';

let app: any;
const workspaceIds: string[] = [];

beforeAll(async () => {
  app = await buildServer();
});

afterAll(async () => {
  if (app) await app.close();
  if (workspaceIds.length) {
    await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  }
  await prisma.$disconnect();
});

async function signup(prefix: string) {
  const suffix = randomUUID();
  const email = `${prefix}-${suffix}@x.com`;
  const slug = `${prefix}-${suffix}`;
  const res = await app.inject({
    method: 'POST', url: '/api/auth/signup',
    payload: { email, password: 'password1234', workspaceName: prefix, workspaceSlug: slug },
  });
  expect(res.statusCode).toBe(201);
  const workspaceId = res.json().workspace.id as string;
  workspaceIds.push(workspaceId);
  return { workspaceId, userId: res.json().user.id as string };
}

/** Polls until `check` holds; other workers may perform the same global prune. */
async function waitFor(check: () => Promise<boolean>, timeoutMs = 5_000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    if (await check()) return true;
    if (Date.now() >= deadline) return false;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

describe('automatic retention deletion', () => {
  it('prunes expired sessions and keeps valid ones', async () => {
    const { userId } = await signup('prune-user');
    const expired = await prisma.session.create({
      data: { userId, tokenHash: randomBytes(32).toString('hex'), expiresAt: new Date(Date.now() - 60_000) },
    });
    const valid = await prisma.session.create({
      data: { userId, tokenHash: randomBytes(32).toString('hex'), expiresAt: new Date(Date.now() + 60 * 60_000) },
    });

    await pruneExpiredSessions(new Date());

    // Other workers may run the same global prune concurrently, so the row has
    // to be gone rather than "gone because this call removed it".
    const gone = await waitFor(async () => (await prisma.session.findUnique({ where: { id: expired.id } })) === null);
    expect(gone).toBe(true);
    expect(await prisma.session.findUnique({ where: { id: valid.id } })).not.toBeNull();

    // Cleanup so the assertion above stays isolated.
    await prisma.session.deleteMany({ where: { id: valid.id } });
  });

  it('does not remove sessions that have not expired yet', async () => {
    const { userId } = await signup('prune-valid-user');
    const kept = await prisma.session.create({
      data: { userId, tokenHash: randomBytes(32).toString('hex'), expiresAt: new Date(Date.now() + 60 * 60_000) },
    });

    await pruneExpiredSessions(new Date(Date.now() - 3_600_000));
    expect(await prisma.session.findUnique({ where: { id: kept.id } })).not.toBeNull();

    await prisma.session.deleteMany({ where: { id: kept.id } });
  });

  it('purges only rows that state an expired retention period', async () => {
    const { workspaceId } = await signup('retention-ws');
    const expiredKey = `expired-${randomUUID()}`;
    const activeKey = `active-${randomUUID()}`;
    const noPeriodKey = `noperiod-${randomUUID()}`;

    await withWorkspaceTransaction(workspaceId, async (tx: any) => {
      await tx.enterpriseMemory.create({
        data: {
          workspaceId, key: expiredKey, content: { note: 'x' }, sourceType: 'test',
          provenance: {}, allowedDepartments: [], retentionUntil: new Date(Date.now() - 60_000),
        },
      });
      await tx.enterpriseMemory.create({
        data: {
          workspaceId, key: activeKey, content: { note: 'y' }, sourceType: 'test',
          provenance: {}, allowedDepartments: [], retentionUntil: new Date(Date.now() + 60 * 60_000),
        },
      });
      await tx.enterpriseMemory.create({
        data: { workspaceId, key: noPeriodKey, content: { note: 'z' }, sourceType: 'test', provenance: {}, allowedDepartments: [] },
      });
    });

    const result = await runScheduledRetentionPurge({ workspaceId });
    expect(result.expiredMemory).toBeGreaterThanOrEqual(1);

    const keys = await withWorkspaceTransaction(workspaceId, async (tx: any) =>
      (await tx.enterpriseMemory.findMany({ where: { workspaceId }, select: { key: true } })).map((r: any) => r.key));

    expect(keys).not.toContain(expiredKey);
    expect(keys).toContain(activeKey);
    // Rows without a stated period are never deleted automatically.
    expect(keys).toContain(noPeriodKey);
  });

  it('reports retention and session cleanup through an engine tick', async () => {
    const { workspaceId, userId } = await signup('retention-tick');
    const expiredKey = `tick-expired-${randomUUID()}`;

    await withWorkspaceTransaction(workspaceId, async (tx: any) => {
      await tx.enterpriseMemory.create({
        data: {
          workspaceId, key: expiredKey, content: { note: 'x' }, sourceType: 'test',
          provenance: {}, allowedDepartments: [], retentionUntil: new Date(Date.now() - 60_000),
        },
      });
    });
    const staleSession = await prisma.session.create({
      data: { userId, tokenHash: randomBytes(32).toString('hex'), expiresAt: new Date(Date.now() - 60_000) },
    });

    const summary = await runEngineTick({ workspaceId, workerId: 'retention-test', batchSize: 1, concurrency: 1 });

    // Workspace-scoped retention is asserted strictly; the session counter is
    // global and other workers may have reclaimed the row first.
    expect(summary.retentionPurged).toBeGreaterThanOrEqual(1);
    expect(typeof summary.sessionsPruned).toBe('number');
    const sessionGone = await waitFor(async () => (await prisma.session.findUnique({ where: { id: staleSession.id } })) === null);
    expect(sessionGone).toBe(true);

    const keys = await withWorkspaceTransaction(workspaceId, async (tx: any) =>
      (await tx.enterpriseMemory.findMany({ where: { workspaceId }, select: { key: true } })).map((r: any) => r.key));
    expect(keys).not.toContain(expiredKey);
  });

  it('performs no deletion while STOP is active', async () => {
    const { workspaceId, userId } = await signup('retention-stop');
    const stopFile = `/tmp/opencode/retention-stop-${process.pid}`;
    const { writeFile, rm } = await import('node:fs/promises');
    await writeFile(stopFile, 'STOP');
    vi.stubEnv('UGC_STOP_FILE', stopFile);

    try {
      const expiredKey = `stop-expired-${randomUUID()}`;
      await withWorkspaceTransaction(workspaceId, async (tx: any) => {
        await tx.enterpriseMemory.create({
          data: {
            workspaceId, key: expiredKey, content: { note: 'x' }, sourceType: 'test',
            provenance: {}, allowedDepartments: [], retentionUntil: new Date(Date.now() - 60_000),
          },
        });
      });
      const staleSession = await prisma.session.create({
        data: { userId, tokenHash: randomBytes(32).toString('hex'), expiresAt: new Date(Date.now() - 60_000) },
      });

      const summary = await runEngineTick({ workspaceId, workerId: 'retention-stopped' });
      expect(summary.stopped).toBe(true);
      expect(summary.retentionPurged).toBe(0);
      expect(summary.sessionsPruned).toBe(0);

      // The rows are still there: STOP prevented the side effect.
      expect(await prisma.session.findUnique({ where: { id: staleSession.id } })).not.toBeNull();
      const keys = await withWorkspaceTransaction(workspaceId, async (tx: any) =>
        (await tx.enterpriseMemory.findMany({ where: { workspaceId }, select: { key: true } })).map((r: any) => r.key));
      expect(keys).toContain(expiredKey);
    } finally {
      vi.unstubAllEnvs();
      await rm(stopFile, { force: true });
    }
  });
});

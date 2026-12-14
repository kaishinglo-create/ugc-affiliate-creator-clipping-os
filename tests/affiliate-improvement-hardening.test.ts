import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';

describe('affiliate improvement task hardening (O.9)', () => {
  let app: Awaited<ReturnType<typeof buildServer>>;

  beforeAll(async () => { app = await buildServer(); });
  afterAll(async () => { await app.close(); await prisma.$disconnect(); });

  async function signup() {
    const email = `aff-imp-${randomUUID()}@example.com`;
    const slug = `aff-imp-${randomUUID().slice(0, 8)}`;
    const res = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: 'AFF', workspaceSlug: slug } });
    const body = res.json();
    return { cookie: String(res.headers['set-cookie'] ?? ''), workspaceId: String(body?.workspace?.id ?? '') };
  }

  it('finds matching task outside previous 500-limit and updates evidence without duplicate', async () => {
    const a = await signup();
    const headers = { cookie: a.cookie, 'x-workspace-id': a.workspaceId };

    // Old matching task (same stable key) - should be found even if many newer open tasks exist.
    await withWorkspaceTransaction(a.workspaceId, (tx: any) => tx.improvementTask.create({
      data: {
        workspaceId: a.workspaceId,
        title: 'Affiliate: unattributed conversions need click binding',
        evidence: { key: 'affiliate.unattributed_conversions', metric: 'unattributedConversions', value: 1, verified: true },
        priorityScore: 30,
        risk: 'low',
        effort: 'small',
        status: 'proposed',
        createdAt: new Date('2020-01-01T00:00:00Z'),
      },
    }));

    // 520 newer open tasks with different keys to exceed old 500-scan window.
    await withWorkspaceTransaction(a.workspaceId, async (tx: any) => {
      const data = Array.from({ length: 520 }, (_, i) => ({
        workspaceId: a.workspaceId,
        title: `Noise ${i}`,
        evidence: { key: `noise.${i}`, metric: 'noise', value: i, verified: true },
        priorityScore: 1,
        risk: 'low',
        effort: 'small',
        status: 'proposed',
      }));
      await tx.improvementTask.createMany({ data });
    });

    // Seed verified unattributed conversion (value becomes 1 in summary but evidence should be updated timestamp/fields; key stays same)
    await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers, payload: { amountCents: 1000, idempotencyKey: 'k1' } });
    await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers, payload: { amountCents: 1200, idempotencyKey: 'k2' } });

    const evalRes = await app.inject({ method: 'POST', url: '/api/affiliate/attribution/evaluate', headers });
    expect(evalRes.statusCode).toBe(200);

    const matches: any[] = await withWorkspaceTransaction(a.workspaceId, (tx: any) => tx.improvementTask.findMany({
      where: { workspaceId: a.workspaceId, status: 'proposed' },
    }));
    const keyed = matches.filter((t) => String((t.evidence as any)?.key ?? '') === 'affiliate.unattributed_conversions');
    expect(keyed).toHaveLength(1);
    expect(Number((keyed[0].evidence as any).value)).toBe(2); // updated to current verified metric
    expect(keyed[0].priorityScore).toBe(60);
  }, 120000);

  it('handles parallel evaluations without duplicating tasks (same business identity)', async () => {
    const a = await signup();
    const headers = { cookie: a.cookie, 'x-workspace-id': a.workspaceId };
    await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers, payload: { amountCents: 1000, idempotencyKey: 'p1' } });

    const [r1, r2] = await Promise.all([
      app.inject({ method: 'POST', url: '/api/affiliate/attribution/evaluate', headers }),
      app.inject({ method: 'POST', url: '/api/affiliate/attribution/evaluate', headers }),
    ]);
    expect(r1.statusCode).toBe(200);
    expect(r2.statusCode).toBe(200);

    const tasks: any[] = await withWorkspaceTransaction(a.workspaceId, (tx: any) => tx.improvementTask.findMany({ where: { workspaceId: a.workspaceId } }));
    const keys = tasks.map((t) => String((t.evidence as any)?.key ?? '')).filter(Boolean);
    expect(keys.filter((k) => k === 'affiliate.unattributed_conversions')).toHaveLength(1);
  });

  it('enforces STOP, role/auth and workspace isolation', async () => {
    const a = await signup();
    const b = await signup();
    const ha = { cookie: a.cookie, 'x-workspace-id': a.workspaceId };
    const hb = { cookie: b.cookie, 'x-workspace-id': b.workspaceId };

    await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers: ha, payload: { amountCents: 1000, idempotencyKey: 'iso1' } });

    const noAuth = await app.inject({ method: 'POST', url: '/api/affiliate/attribution/evaluate', headers: { 'x-workspace-id': a.workspaceId } });
    expect(noAuth.statusCode).toBe(401);

    // other workspace cannot see/create from A's data
    const evalB = await app.inject({ method: 'POST', url: '/api/affiliate/attribution/evaluate', headers: hb });
    expect(evalB.statusCode).toBe(200);
    expect(evalB.json().tasks).toHaveLength(0);
    const bTasks: any[] = await withWorkspaceTransaction(b.workspaceId, (tx: any) => tx.improvementTask.findMany({ where: { workspaceId: b.workspaceId } }));
    expect(bTasks).toHaveLength(0);

    // STOP active blocks evaluation
    const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
    const { join } = await import('node:path');
    const { tmpdir } = await import('node:os');
    const stopDir = mkdtempSync(join(tmpdir(), 'ugc-stop-'));
    const stopFile = join(stopDir, 'STOP');
    writeFileSync(stopFile, 'stop');
    const prev = process.env.UGC_STOP_FILE;
    process.env.UGC_STOP_FILE = stopFile;
    try {
      const stopped = await app.inject({ method: 'POST', url: '/api/affiliate/attribution/evaluate', headers: ha });
      expect(stopped.statusCode).toBe(409);
    } finally {
      if (prev === undefined) delete process.env.UGC_STOP_FILE; else process.env.UGC_STOP_FILE = prev;
      rmSync(stopDir, { recursive: true, force: true });
    }
  });
});

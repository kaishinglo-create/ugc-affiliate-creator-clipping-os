import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma } from '../lib/db.js';
import { budgetUsage, finalizeBudget, releaseBudget, reserveBudget } from '../src/budget-enforcement.js';

describe('budget enforcement (simulated, no real money)', () => {
  let app: any;
  let ws = '';
  const id = randomUUID().slice(0, 12);

  beforeAll(async () => {
    app = await buildServer();
    const res = await app.inject({
      method: 'POST', url: '/api/auth/signup',
      payload: { email: `budget-${id}@example.test`, password: `Budget-${id}-pw`, name: 'Budget', workspaceName: 'Budget', workspaceSlug: `budget-${id}` },
    });
    expect(res.statusCode).toBe(201);
    ws = res.json().workspace.id;
  });

  afterAll(async () => {
    if (ws) await prisma.workspace.deleteMany({ where: { id: ws } }).catch(() => undefined);
    if (app) await app.close();
    await prisma.$disconnect();
  });

  it('reserves transactionally, idempotently and blocks overrun', async () => {
    const a = await reserveBudget(ws, `job-a-${id}`, 3000, 5000);
    expect(a.status).toBe('RESERVED');
    const duplicate = await reserveBudget(ws, `job-a-${id}`, 3000, 5000);
    expect(duplicate.id).toBe(a.id);
    let blocked = false;
    try { await reserveBudget(ws, `job-b-${id}`, 3000, 5000); } catch (e: any) { blocked = e.code === 'BUDGET_EXCEEDED'; }
    expect(blocked).toBe(true);
    const usage = await budgetUsage(ws);
    expect(usage.reservedCents).toBe(3000);
  });

  it('releases on abort and records actual cost on finalize', async () => {
    const r = await reserveBudget(ws, `job-c-${id}`, 1000, 5000);
    expect(r.status).toBe('RESERVED');
    const released = await releaseBudget(ws, `job-c-${id}`);
    expect(released.status).toBe('RELEASED');
    const usageAfterRelease = await budgetUsage(ws);
    expect(usageAfterRelease.reservedCents).toBe(3000);

    const f = await reserveBudget(ws, `job-d-${id}`, 1500, 5000);
    expect(f.status).toBe('RESERVED');
    const finalized = await finalizeBudget(ws, `job-d-${id}`, 1200);
    expect(finalized.status).toBe('FINALIZED');
    expect(finalized.amountCents).toBe(1200);
    const usage = await budgetUsage(ws);
    expect(usage.finalizedCents).toBe(1200);
  });

  it('blocks unknown currency and invalid amounts', async () => {
    let fxBlocked = false;
    try { await reserveBudget(ws, `fx-${id}`, 100, 5000, 'USD'); } catch (e: any) { fxBlocked = e.code === 'UNKNOWN_CURRENCY_NO_FX'; }
    expect(fxBlocked).toBe(true);
    let invalid = false;
    try { await reserveBudget(ws, `bad-${id}`, -1, 5000); } catch (e: any) { invalid = e.code === 'INVALID_AMOUNT'; }
    expect(invalid).toBe(true);
  });
});

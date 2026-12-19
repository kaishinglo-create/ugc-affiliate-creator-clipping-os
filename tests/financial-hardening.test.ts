import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { convertCents, getFinancialReport } from '../src/financial-engine.js';

describe('financial hardening (isolated DB)', () => {
  let app: any; let ws = '';
  const id = randomUUID().slice(0, 12);
  beforeAll(async () => {
    app = await buildServer();
    const res = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email: `finhard-${id}@example.test`, password: `Fin-${id}-pw`, name: 'FH', workspaceName: 'FH', workspaceSlug: `finhard-${id}` } });
    expect(res.statusCode).toBe(201); ws = res.json().workspace.id;
  });
  afterAll(async () => {
    if (ws) await prisma.workspace.deleteMany({ where: { id: ws } }).catch(() => undefined);
    if (app) await app.close(); await prisma.$disconnect();
  });

  it('uses integer rounding and explicit timestamped rates', () => {
    expect(convertCents(1, 1_500_000)).toBe(2);
    expect(convertCents(100, 920_000)).toBe(92);
  });

  it('reports UNKNOWN for zero revenue and ROI without cost basis', async () => {
    const r = await getFinancialReport(ws);
    expect(r.revenue.net.amountCents).toBe(0);
    expect(r.roiPercent).toBeNull();
    expect(r.breakEvenCents).toBeNull();
    const fx = await withWorkspaceTransaction(ws, (tx: any) => tx.fxRate.findMany({ where: { workspaceId: ws } }));
    expect(fx).toEqual([]);
  });

  it('keeps append-only adjustments and blocks duplicate keys', async () => {
    await withWorkspaceTransaction(ws, (tx: any) => tx.revenueAdjustment.create({ data: { workspaceId: ws, kind: 'PARTIAL_REFUND', amountCents: 100, currency: 'EUR', status: 'CONFIRMED', externalId: `adj-${id}` } }));
    let dup = false;
    try { await withWorkspaceTransaction(ws, (tx: any) => tx.revenueAdjustment.create({ data: { workspaceId: ws, kind: 'REFUND', amountCents: 100, currency: 'EUR', status: 'CONFIRMED', externalId: `adj-${id}` } })); } catch { dup = true; }
    expect(dup).toBe(true);
    const rows = await withWorkspaceTransaction(ws, (tx: any) => tx.revenueAdjustment.findMany({ where: { workspaceId: ws } }));
    expect(rows).toHaveLength(1);
  });
});

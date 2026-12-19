import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { convertCents, getFinancialReport } from '../src/financial-engine.js';

describe('financial engine (isolated local DB)', () => {
  let app: any;
  let ws = '';
  const id = randomUUID().slice(0, 12);

  beforeAll(async () => {
    app = await buildServer();
    const res = await app.inject({
      method: 'POST', url: '/api/auth/signup',
      payload: { email: `fin-${id}@example.test`, password: `Fin-${id}-pw`, name: 'Finance', workspaceName: 'Finance', workspaceSlug: `fin-${id}` },
    });
    expect(res.statusCode).toBe(201);
    ws = res.json().workspace.id;
  });

  afterAll(async () => {
    if (ws) await prisma.workspace.deleteMany({ where: { id: ws } }).catch(() => undefined);
    if (app) await app.close();
    await prisma.$disconnect();
  });

  it('converts with explicit FX and marks missing rates UNKNOWN', async () => {
    expect(convertCents(10000, 1_100_000)).toBe(11000);
    await withWorkspaceTransaction(ws, (tx: any) => tx.fxRate.create({
      data: { workspaceId: ws, base: 'USD', quote: 'EUR', rateMicros: 920000, source: 'TEST_FIXTURE' },
    }));
    await withWorkspaceTransaction(ws, (tx: any) => tx.revenueEvent.create({
      data: { workspaceId: ws, source: 'CUSTOMER', dimension: 'customer:acme', amountCents: 10000, currency: 'USD', status: 'CONFIRMED', externalId: `usd-${id}` },
    }));
    await withWorkspaceTransaction(ws, (tx: any) => tx.revenueEvent.create({
      data: { workspaceId: ws, source: 'CUSTOMER', dimension: 'product:p1', amountCents: 5000, currency: 'GBP', status: 'CONFIRMED', externalId: `gbp-${id}` },
    }));
    const report = await getFinancialReport(ws);
    expect(report.revenue.gross).toBe(9200); // USD converted, GBP unknown excluded
    expect(report.unknown).toBe(true);
    expect(report.profitability['customer:acme'].revenueCents).toBe(9200);
    expect(report.profitability['product:p1'].revenueCents).toBeNull();
  });

  it('records refunds, worklogs and computes cashflow/ROI/break-even', async () => {
    // Remove the intentionally unknown-FX row so this test isolates known values.
    await withWorkspaceTransaction(ws, (tx: any) => tx.revenueEvent.deleteMany({ where: { externalId: `gbp-${id}` } }));
    await withWorkspaceTransaction(ws, (tx: any) => tx.revenueAdjustment.create({
      data: { workspaceId: ws, kind: 'PARTIAL_REFUND', amountCents: 2000, currency: 'EUR', status: 'CONFIRMED', externalId: `refund-${id}` },
    }));
    await withWorkspaceTransaction(ws, async (tx: any) => {
      await tx.costBucket.create({ data: { workspaceId: ws, category: 'RENDERING', dimension: 'product:p1', amountCents: 1000, currency: 'EUR', status: 'CONFIRMED', externalId: `cost-${id}` } });
      await tx.costBucket.create({ data: { workspaceId: ws, category: 'FIXED', amountCents: 2000, currency: 'EUR', status: 'CONFIRMED', externalId: `fixed-${id}` } });
      await tx.workLog.create({ data: { workspaceId: ws, agentId: 'video-agent', minutesWorked: 60, hourlyRateCents: 5000, externalId: `work-${id}` } });
    });
    const report = await getFinancialReport(ws);
    // Gross 9200 (USD CONFIRMED, GBP unknown removed), refund 2000 => net recognized 7200; costs 1000+2000+5000=8000.
    // Cashflow is PAID/COMPLETED cash movement only (engine contract): CONFIRMED!=PAID => paid cashflow 0.
    // Realized profit remains net recognized minus actual costs = -800.
    expect(report.revenue.refunds).toBe(2000);
    expect(report.revenue.net.amountCents).toBe(7200);
    expect(report.costs.totalCents).toBe(8000);
    expect(report.revenue.paidCents).toBe(0);
    expect(report.costs.paidExpenseCents).toBe(0);
    expect(report.cashflowCents).toBe(0);
    expect(report.realizedProfitCents).toBe(-800);
    expect(report.contributionMarginCents).toBe(6200);
    expect(report.costByAgent['video-agent']).toBe(5000);
    expect(report.roiPercent).toBeLessThan(0);
    expect(report.breakEvenCents).toBeGreaterThan(0);

    // Recognized income/expense are not cash until explicitly settled.
    await withWorkspaceTransaction(ws, async (tx: any) => {
      await tx.revenueEvent.updateMany({ where: { workspaceId: ws, externalId: `usd-${id}` }, data: { status: 'PAID' } });
      await tx.revenueAdjustment.updateMany({ where: { workspaceId: ws, externalId: `refund-${id}` }, data: { status: 'PAID' } });
      await tx.costBucket.updateMany({ where: { workspaceId: ws, externalId: `cost-${id}` }, data: { status: 'PAID' } });
    });
    const settled = await getFinancialReport(ws);
    expect(settled.revenue.paidCents).toBe(7200);
    expect(settled.costs.paidExpenseCents).toBe(1000);
    expect(settled.cashflowCents).toBe(6200);
    expect(settled.realizedProfitCents).toBe(-800);
  });

  it('rejects duplicate adjustments via unique externalId', async () => {
    let blocked = false;
    try {
      await withWorkspaceTransaction(ws, (tx: any) => tx.revenueAdjustment.create({
        data: { workspaceId: ws, kind: 'REFUND', amountCents: 100, currency: 'EUR', status: 'CONFIRMED', externalId: `refund-${id}` },
      }));
    } catch { blocked = true; }
    expect(blocked).toBe(true);
  });
});

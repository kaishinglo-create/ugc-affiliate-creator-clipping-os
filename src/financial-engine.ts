/**
 * Financial engine: precise integer-cent calculations, explicit FX rates,
 * append-only corrections and honest UNKNOWN markers for missing inputs.
 * No real money movement; no fabricated rates or costs.
 */
import { withWorkspaceTransaction } from '../lib/db.js';

export const BASE_CURRENCY = process.env.FINANCE_BASE_CURRENCY || 'EUR';
const SCALE = 1_000_000;
const CONFIRMED = new Set(['CONFIRMED', 'PAID', 'COMPLETED']);
const CASH_SETTLED = new Set(['PAID', 'COMPLETED']);
const REFUND_KINDS = new Set(['REFUND', 'PARTIAL_REFUND', 'CANCELLATION', 'AFFILIATE_RETURN']);

export type Money = { amountCents: number | null; currency: string; state: 'KNOWN' | 'UNKNOWN'; source?: string };

export function convertCents(amountCents: number, rateMicros: number): number {
  return Math.round((amountCents * rateMicros) / SCALE);
}

async function resolveRate(tx: any, workspaceId: string, from: string, to: string): Promise<number | null> {
  if (from === to) return SCALE;
  const row = await tx.fxRate.findUnique({ where: { workspaceId_base_quote: { workspaceId, base: from, quote: to } } });
  return row ? Number(row.rateMicros) : null;
}

export async function getFinancialReport(workspaceId: string, tx?: any) {
  const build = async (db: any) => {
    const [revenues, costs, adjustments, workLogs, conversions, fxRows, renderedVideos] = await Promise.all([
      db.revenueEvent.findMany({ where: { workspaceId } }) as any[],
      db.costBucket.findMany({ where: { workspaceId } }) as any[],
      db.revenueAdjustment.findMany({ where: { workspaceId } }) as any[],
      db.workLog.findMany({ where: { workspaceId } }) as any[],
      db.affiliateConversion.findMany({ where: { workspaceId }, select: { amountCents: true, commissionCents: true, status: true } }) as any[],
      db.fxRate.findMany({ where: { workspaceId } }) as any[],
      db.job.count({ where: { workspaceId, type: 'REMOTION_RENDER', status: 'SUCCEEDED' } }).catch(() => 0),
    ]);
    const rateFor = async (currency: string) => resolveRate(db, workspaceId, currency || BASE_CURRENCY, BASE_CURRENCY);
    const convert = async (amountCents: number | null | undefined, currency: string | null): Promise<Money> => {
      if (amountCents === null || amountCents === undefined) return { amountCents: null, currency: currency || BASE_CURRENCY, state: 'UNKNOWN' };
      const rate = await rateFor(currency || BASE_CURRENCY);
      if (rate === null) return { amountCents: null, currency: currency || BASE_CURRENCY, state: 'UNKNOWN', source: 'FX_RATE_MISSING' };
      return { amountCents: convertCents(amountCents, rate), currency: BASE_CURRENCY, state: 'KNOWN' };
    };

    const confirmedRevenueRows = revenues.filter((r) => CONFIRMED.has(String(r.status).toUpperCase()));
    let grossRevenue = 0; let revenueUnknown = false;
    for (const r of confirmedRevenueRows) {
      const m = await convert(r.amountCents, r.currency);
      if (m.state === 'UNKNOWN') revenueUnknown = true; else grossRevenue += m.amountCents ?? 0;
    let paidRevenue = 0; let paidRevenueUnknown = false;
    for (const r of confirmedRevenueRows) {
      const m = await convert(r.amountCents, r.currency);
      if (m.state === 'UNKNOWN') revenueUnknown = true; else grossRevenue += m.amountCents ?? 0;
      if (CASH_SETTLED.has(String(r.status).toUpperCase())) {
        if (m.state === 'UNKNOWN') paidRevenueUnknown = true; else paidRevenue += m.amountCents ?? 0;
      }
    }
    let refunds = 0; let refundsUnknown = false;
    for (const a of adjustments.filter((x) => REFUND_KINDS.has(String(x.kind).toUpperCase()) && CONFIRMED.has(String(x.status).toUpperCase()))) {
      const m = await convert(a.amountCents, a.currency);
      if (m.state === 'UNKNOWN') refundsUnknown = true; else refunds += m.amountCents ?? 0;
      if (CASH_SETTLED.has(String(a.status).toUpperCase())) {
        if (m.state === 'UNKNOWN') paidRevenueUnknown = true; else paidRevenue -= m.amountCents ?? 0;
      }
    }
    const netRevenue: Money = revenueUnknown || refundsUnknown
      ? { amountCents: null, currency: BASE_CURRENCY, state: 'UNKNOWN' }
      : { amountCents: grossRevenue - refunds, currency: BASE_CURRENCY, state: 'KNOWN' };

    let variableCosts = 0; let fixedCosts = 0; let costsUnknown = false;
    for (const c of costs.filter((x) => CONFIRMED.has(String(x.status).toUpperCase()))) {
      const m = await convert(c.amountCents, c.currency);
    let paidExpenses = 0; let paidExpensesUnknown = false;
    for (const c of costs.filter((x) => CONFIRMED.has(String(x.status).toUpperCase()))) {
      const m = await convert(c.amountCents, c.currency);
      if (CASH_SETTLED.has(String(c.status).toUpperCase())) {
        if (m.state === 'UNKNOWN') paidExpensesUnknown = true; else paidExpenses += m.amountCents ?? 0;
      }
      if (m.state === 'UNKNOWN') { costsUnknown = true; continue; }
      if (String(c.category).toUpperCase() === 'FIXED') fixedCosts += m.amountCents ?? 0; else variableCosts += m.amountCents ?? 0;
    }
    let laborCosts = 0;
    for (const w of workLogs) {
      const cents = Math.round((Number(w.minutesWorked) / 60) * Number(w.hourlyRateCents));
      if (Number.isFinite(cents)) laborCosts += cents; else costsUnknown = true;
    }
    const totalCosts = costsUnknown ? null : variableCosts + fixedCosts + laborCosts;
    const profit = netRevenue.amountCents === null || totalCosts === null ? null : netRevenue.amountCents - totalCosts;
    const paidCents = paidRevenueUnknown ? null : paidRevenue;
    const paidExpenseCents = paidExpensesUnknown ? null : paidExpenses;
    const cashflow = paidCents === null || paidExpenseCents === null ? null : paidCents - paidExpenseCents;
    const contribution = netRevenue.amountCents === null || costsUnknown ? null : netRevenue.amountCents - variableCosts;
    const breakEvenCents = contribution !== null && netRevenue.amountCents && fixedCosts > 0
      ? Math.round((fixedCosts * netRevenue.amountCents) / contribution) : null;
    const roiPercent = profit !== null && totalCosts ? Math.round((profit / totalCosts) * 10000) / 100 : null;

    const byDimension: Record<string, { revenueCents: number | null; costCents: number | null; profitCents: number | null }> = {};
    for (const r of confirmedRevenueRows) {
      const key = r.dimension || 'UNGROUPED';
      const m = await convert(r.amountCents, r.currency);
      byDimension[key] ??= { revenueCents: 0, costCents: 0, profitCents: null };
      if (m.state === 'KNOWN') byDimension[key].revenueCents = (byDimension[key].revenueCents ?? 0) + (m.amountCents ?? 0);
      else byDimension[key].revenueCents = null;
    }
    for (const c of costs.filter((x) => CONFIRMED.has(String(x.status).toUpperCase()))) {
      const key = c.dimension || 'UNGROUPED';
      const m = await convert(c.amountCents, c.currency);
      byDimension[key] ??= { revenueCents: null, costCents: 0, profitCents: null };
      if (m.state === 'KNOWN') byDimension[key].costCents = (byDimension[key].costCents ?? 0) + (m.amountCents ?? 0);
      else byDimension[key].costCents = null;
    }
    for (const [, v] of Object.entries(byDimension)) {
      v.profitCents = v.revenueCents === null || v.costCents === null ? null : v.revenueCents - v.costCents;
    }

    const costByAgent: Record<string, number> = {};
    for (const w of workLogs) {
      const agent = w.agentId || 'UNASSIGNED';
      const cents = Math.round((Number(w.minutesWorked) / 60) * Number(w.hourlyRateCents));
      costByAgent[agent] = (costByAgent[agent] || 0) + cents;
    }

    const commission = (statuses: string[]) => conversions.filter((c) => statuses.includes(String(c.status).toLowerCase()))
      .reduce((a, c) => a + (c.commissionCents ?? c.amountCents ?? 0), 0);

    return {
      workspaceId,
      baseCurrency: BASE_CURRENCY,
      fxRates: fxRows.map((r) => ({ base: r.base, quote: r.quote, rateMicros: Number(r.rateMicros), source: r.source, observedAt: r.observedAt })),
      revenue: { gross: grossRevenue, refunds, net: netRevenue, confirmed: commission(['confirmed', 'paid']), open: commission(['pending', 'open']) },
      costs: { variableCents: variableCosts, fixedCents: fixedCosts, laborCents: laborCosts, totalCents: totalCosts },
      cashflowCents: profit,
      revenue: { gross: grossRevenue, refunds, net: netRevenue, paidCents, confirmed: commission(['confirmed', 'paid']), open: commission(['pending', 'open']) },
      costs: { variableCents: variableCosts, fixedCents: fixedCosts, laborCents: laborCosts, totalCents: totalCosts, paidExpenseCents },
      cashflowCents: cashflow,
      realizedProfitCents: profit,
      contributionMarginCents: contribution,
      breakEvenCents,
      roiPercent,
      profitability: byDimension,
      costByAgent,
      costPerVideoCents: renderedVideos > 0 && totalCosts !== null ? Math.round(totalCosts / renderedVideos) : null,
      videoCount: renderedVideos,
      unknown: revenueUnknown || refundsUnknown || costsUnknown || netRevenue.state === 'UNKNOWN',
    };
  };
  if (tx) return build(tx);
  return withWorkspaceTransaction(workspaceId, build);
}

export async function recordAdjustment(workspaceId: string, input: { kind: string; amountCents: number; currency: string; revenueEventId?: string; externalId: string; status?: string }) {
  return withWorkspaceTransaction(workspaceId, (tx: any) => tx.revenueAdjustment.create({
    data: {
      workspaceId, kind: input.kind, amountCents: input.amountCents, currency: input.currency,
      revenueEventId: input.revenueEventId ?? null, externalId: input.externalId, status: input.status ?? 'CONFIRMED',
    },
  }));
}

export async function recordWorkLog(workspaceId: string, input: { minutesWorked: number; hourlyRateCents: number; agentId?: string; externalId: string; description?: string }) {
  return withWorkspaceTransaction(workspaceId, (tx: any) => tx.workLog.create({
    data: {
      workspaceId, minutesWorked: input.minutesWorked, hourlyRateCents: input.hourlyRateCents,
      agentId: input.agentId ?? null, externalId: input.externalId, description: input.description ?? null,
    },
  }));
}

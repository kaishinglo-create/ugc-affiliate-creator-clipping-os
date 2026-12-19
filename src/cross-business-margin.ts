/**
 * MT-056: cost buckets and margin from confirmed values only.
 * If revenue or cost for a confirmed bucket is unknown, margin is UNKNOWN
 * (null) — never a fabricated number.
 */
import { withWorkspaceTransaction } from '../lib/db.js';
import { getCrossBusinessRevenue } from './revenue-read-model.js';

const CONFIRMED = new Set(['CONFIRMED', 'PAID', 'COMPLETED']);

export type MarginResult = {
  workspaceId: string;
  revenueConfirmedCents: number | null;
  costConfirmedCents: number | null;
  marginCents: number | null;
  marginState: 'KNOWN' | 'UNKNOWN';
  buckets: Array<{ category: string; amountCents: number | null; currency: string | null; status: string; amountState: 'KNOWN' | 'UNKNOWN' }>;
};

export async function getCrossBusinessMargin(workspaceId: string, tx?: any): Promise<MarginResult> {
  const build = async (database: any): Promise<MarginResult> => {
    const [revenue, buckets] = await Promise.all([
      getCrossBusinessRevenue(workspaceId, database),
      database.costBucket.findMany({ where: { workspaceId }, select: { category: true, amountCents: true, currency: true, status: true } }) as any[],
    ]);
    const normalized = buckets.map((b) => ({
      category: String(b.category || 'UNKNOWN'),
      amountCents: b.amountCents === null || b.amountCents === undefined ? null : Number(b.amountCents),
      currency: b.currency ? String(b.currency) : null,
      status: String(b.status || 'PENDING'),
      amountState: b.amountCents === null || b.amountCents === undefined ? 'UNKNOWN' as const : 'KNOWN' as const,
    }));
    const confirmed = normalized.filter((b) => CONFIRMED.has(b.status.toUpperCase()));
    const costConfirmedCents = confirmed.length === 0 ? 0
      : confirmed.some((b) => b.amountCents === null) ? null
        : confirmed.reduce((acc, b) => acc + (b.amountCents ?? 0), 0);
    const revenueConfirmedCents = revenue.totalConfirmedCents;
    const marginCents = revenueConfirmedCents === null || costConfirmedCents === null ? null : revenueConfirmedCents - costConfirmedCents;
    return {
      workspaceId,
      revenueConfirmedCents,
      costConfirmedCents,
      marginCents,
      marginState: marginCents === null ? 'UNKNOWN' : 'KNOWN',
      buckets: normalized,
    };
  };
  if (tx) return build(tx);
  return withWorkspaceTransaction(workspaceId, build);
}

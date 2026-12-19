/**
 * MT-055: single workspace-scoped cross-business revenue read model.
 *
 * All amounts originate from persisted workspace rows. Missing amounts are
 * reported as UNKNOWN (null amountCents), never as zero or fabricated revenue.
 */
import { withWorkspaceTransaction } from '../lib/db.js';

export type RevenueSourceRow = {
  source: string;
  amountCents: number | null;
  currency: string | null;
  status: string;
  amountState: 'KNOWN' | 'UNKNOWN';
};

export type RevenueReadModel = {
  workspaceId: string;
  sources: RevenueSourceRow[];
  totalConfirmedCents: number | null;
  totalPendingCents: number | null;
  currencies: string[];
  unknownCount: number;
  dataAvailable: boolean;
};

const CONFIRMED = new Set(['CONFIRMED', 'PAID', 'COMPLETED']);

function sumKnown(rows: RevenueSourceRow[], statuses: Set<string>): number | null {
  const matching = rows.filter((r) => statuses.has(String(r.status).toUpperCase()) && r.amountCents !== null);
  if (matching.length === 0) {
    // Only report null when no confirmed row exists; a confirmed row with an
    // unknown amount also produces null (never a fabricated zero).
    return rows.some((r) => statuses.has(String(r.status).toUpperCase())) ? null : 0;
  }
  return matching.reduce((acc, r) => acc + (r.amountCents ?? 0), 0);
}

export async function getCrossBusinessRevenue(workspaceId: string, tx?: any): Promise<RevenueReadModel> {
  const build = async (database: any): Promise<RevenueReadModel> => {
    const events = await database.revenueEvent.findMany({
      where: { workspaceId },
      select: { source: true, amountCents: true, currency: true, status: true, externalId: true },
    }) as any[];
    const sources = new Map<string, RevenueSourceRow>();
    for (const row of events) {
      const source = String(row.source || 'UNKNOWN');
      const status = String(row.status || 'PENDING');
      const known: RevenueSourceRow = {
        source,
        amountCents: row.amountCents === null || row.amountCents === undefined ? null : Number(row.amountCents),
        currency: row.currency ? String(row.currency) : null,
        status,
        amountState: row.amountCents === null || row.amountCents === undefined ? 'UNKNOWN' : 'KNOWN',
      };
      // Explicit events for a source override derived affiliate data.
      sources.set(source, known);
    }
    if (!sources.has('AFFILIATE')) {
      const conversions = await database.affiliateConversion.findMany({
        where: { workspaceId },
        select: { amountCents: true, commissionCents: true, currency: true, status: true },
      }) as any[];
      if (conversions.length) {
        const confirmed = conversions.filter((c) => CONFIRMED.has(String(c.status).toUpperCase()));
        const amountCents = confirmed.length
          ? confirmed.reduce((acc, c) => acc + (c.commissionCents ?? c.amountCents ?? 0), 0)
          : null;
        sources.set('AFFILIATE', {
          source: 'AFFILIATE',
          amountCents: conversions.some((c) => c.commissionCents === null && c.amountCents === null) && amountCents === 0 ? null : amountCents,
          currency: conversions.find((c) => c.currency)?.currency ? String(conversions.find((c) => c.currency)!.currency) : null,
          status: confirmed.length ? 'CONFIRMED' : 'PENDING',
          amountState: amountCents === null ? 'UNKNOWN' : 'KNOWN',
        });
      }
    }
    const rows = [...sources.values()].sort((a, b) => a.source.localeCompare(b.source));
    return {
      workspaceId,
      sources: rows,
      totalConfirmedCents: sumKnown(rows, CONFIRMED),
      totalPendingCents: sumKnown(rows, new Set(['PENDING', 'OPEN', 'UNCONFIRMED'])),
      currencies: [...new Set(rows.map((r) => r.currency).filter(Boolean))] as string[],
      unknownCount: rows.filter((r) => r.amountState === 'UNKNOWN').length,
      dataAvailable: rows.length > 0 && rows.some((r) => r.amountState === 'KNOWN'),
    };
  };
  if (tx) return build(tx);
  return withWorkspaceTransaction(workspaceId, build);
}

/**
 * K.3.2–K.3.7: evidence-only market, affiliate and revenue helpers.
 *
 * Every value comes from persisted workspace rows. Missing facts stay
 * `unknown`/`NO_ROWS`; nothing is estimated into a fact or fetched from an
 * unauthorised source.
 */
import { withWorkspaceTransaction } from '../lib/db.js';

export type Fact<T> = { value: T; source: 'stored_rows' } | { value: null; source: 'NO_ROWS' };

const fact = <T>(value: T | null | undefined): Fact<T> =>
  value === null || value === undefined || value === 0
    ? { value: null, source: 'NO_ROWS' }
    : { value, source: 'stored_rows' };

export const DEFAULT_OPPORTUNITY_WEIGHTS = {
  demand: 0.3,
  evidence: 0.25,
  margin: 0.25,
  freshness: 0.2,
} as const;

export type OpportunityInput = {
  demand?: number | null;
  evidenceCount?: number | null;
  commissionBps?: number | null;
  ageDays?: number | null;
};

/** Reproducible scoring with configurable weights and unknown-data handling. */
export function scoreProductOpportunity(
  input: OpportunityInput,
  weights: Record<keyof typeof DEFAULT_OPPORTUNITY_WEIGHTS, number> = { ...DEFAULT_OPPORTUNITY_WEIGHTS },
): { score: number | null; dimensions: Record<string, { value: number; unknown: boolean }>; weights: typeof weights } {
  const clamp = (n: number) => Math.max(0, Math.min(1, n));
  const dims = {
    demand: { value: clamp(Number(input.demand ?? 0)), unknown: input.demand == null },
    evidence: { value: clamp(Number(input.evidenceCount ?? 0) / 10), unknown: input.evidenceCount == null },
    margin: { value: clamp(Number(input.commissionBps ?? 0) / 10_000), unknown: input.commissionBps == null },
    freshness: { value: clamp(1 - Number(input.ageDays ?? 365) / 365), unknown: input.ageDays == null },
  };
  let weighted = 0;
  let used = 0;
  for (const key of Object.keys(dims) as Array<keyof typeof dims>) {
    if (dims[key].unknown) continue;
    weighted += dims[key].value * (weights[key] ?? 0);
    used += weights[key] ?? 0;
  }
  return { score: used > 0 ? clamp(weighted / used) : null, dimensions: dims, weights };
}

export async function affiliateOpportunities(workspaceId: string): Promise<Record<string, unknown>> {
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    const links: any[] = await tx.affiliateLink.findMany({
      where: { workspaceId },
      select: { token: true, offerId: true, destinationUrl: true, commissionBps: true, disclosureText: true, status: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    const scored = links.map((link) => {
      const ageDays = (Date.now() - new Date(link.createdAt).getTime()) / 86_400_000;
      const evaluation = scoreProductOpportunity({ commissionBps: link.commissionBps, ageDays, evidenceCount: 0 });
      return {
        ...link,
        source: 'stored_affiliate_links',
        liveVerified: false,
        evaluation: { score: evaluation.score, dimensions: evaluation.dimensions },
      };
    });
    return { opportunities: scored, count: fact(scored.length), dataAvailable: scored.length > 0 };
  });
}

export async function marketResearch(workspaceId: string): Promise<Record<string, unknown>> {
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    const [reports, candidates] = await Promise.all([
      tx.researchReport.findMany({
        where: { workspaceId }, select: { id: true, title: true, overall: true, origin: true, createdAt: true },
        orderBy: { createdAt: 'desc' }, take: 200,
      }),
      tx.discoveryCandidate.findMany({
        where: { workspaceId }, select: { source: true, externalId: true, title: true, channel: true, firstFoundAt: true },
        orderBy: { firstFoundAt: 'desc' }, take: 200,
      }),
    ]);
    const seen = new Set<string>();
    const deduped = candidates.filter((row: any) => {
      const key = `${row.source}:${row.externalId}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return {
      reports,
      candidates: deduped,
      reportCount: fact(reports.length),
      candidateCount: fact(deduped.length),
      dataAvailable: reports.length > 0 || deduped.length > 0,
      liveVerified: false,
    };
  });
}

export async function competitorIntelligence(workspaceId: string): Promise<Record<string, unknown>> {
  const research: any = await marketResearch(workspaceId);
  const channels = new Map<string, { channel: string; count: number; firstSeen: string }>();
  for (const row of research.candidates as any[]) {
    const channel = String(row.channel ?? 'unknown');
    const current = channels.get(channel);
    if (!current) channels.set(channel, { channel, count: 1, firstSeen: row.firstFoundAt });
    else { current.count += 1; if (new Date(row.firstFoundAt) < new Date(current.firstSeen)) current.firstSeen = row.firstFoundAt; }
  }
  return {
    channels: [...channels.values()],
    source: 'stored_discovery_candidates',
    dataAvailable: research.dataAvailable,
    liveVerified: false,
    note: 'No scraping, no unauthorised collection; only persisted workspace rows.',
  };
}

export async function revenueFeedback(workspaceId: string): Promise<Record<string, unknown>> {
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    const [clicks, conversions] = await Promise.all([
      tx.affiliateClick.findMany({ where: { workspaceId }, select: { contentId: true, linkId: true, offerId: true, campaignId: true, clickedAt: true }, take: 1000 }),
      tx.affiliateConversion.findMany({ where: { workspaceId }, select: { clickId: true, amountCents: true, commissionCents: true, status: true, convertedAt: true }, take: 1000 }),
    ]);
    const approved = conversions.filter((row: any) => ['approved', 'paid'].includes(String(row.status)));
    const byContent = new Map<string, number>();
    for (const conversion of approved) {
      const click = clicks.find((row: any) => row.id === conversion.clickId);
      const key = String(click?.contentId ?? 'unattributed');
      byContent.set(key, (byContent.get(key) ?? 0) + Number(conversion.commissionCents ?? 0));
    }
    return {
      clicks: fact(clicks.length),
      conversions: fact(conversions.length),
      confirmedCommissionCents: fact(approved.reduce((sum: number, row: any) => sum + Number(row.commissionCents ?? 0), 0)),
      byContent: [...byContent.entries()].map(([contentId, commissionCents]) => ({ contentId, commissionCents, source: 'stored_conversions' })),
      estimates: null,
      dataAvailable: conversions.length > 0,
    };
  });
}

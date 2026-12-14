/**
 * Affiliate attribution and payout helpers.
 *
 * The database stores the raw facts only: clicks carry the content/offer they
 * belong to, conversions optionally carry the click that caused them. These
 * helpers derive attribution and payout views from those rows; they never
 * invent revenue for missing data.
 */

export const AFFILIATE_PAYOUT_ACTIONS = ['approve', 'pay', 'reject'] as const;
export type AffiliatePayoutAction = (typeof AFFILIATE_PAYOUT_ACTIONS)[number];

export type AffiliateClickRow = {
  id: string;
  contentId: string | null;
  offerId: string | null;
  clickedAt: Date | string;
  /** Phase H: optional, privacy-safe attribution dimensions. */
  linkId?: string | null;
  postId?: string | null;
  campaignId?: string | null;
  creatorId?: string | null;
  productId?: string | null;
  platform?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  utmContent?: string | null;
  utmTerm?: string | null;
  referrer?: string | null;
  externalEventId?: string | null;
};

export type AffiliateConversionRow = {
  id: string;
  clickId: string | null;
  amountCents: number;
  status: string;
  convertedAt: Date | string;
  /** Phase H: only a real, supplied commission is ever counted. */
  commissionCents?: number | null;
  currency?: string | null;
  payoutReference?: string | null;
  paidAt?: Date | string | null;
  externalEventId?: string | null;
};

export type AffiliateLinkRow = {
  id: string;
  token: string;
  campaignId?: string | null;
  creatorId?: string | null;
  productId?: string | null;
  offerId: string;
  destinationUrl: string;
  commissionBps?: number | null;
  disclosureText?: string | null;
  status?: string;
};

type StatusTotal = { count: number; amountCents: number };

type AttributionBucket = {
  clicks: number;
  conversions: number;
  pendingCents: number;
  approvedCents: number;
  paidCents: number;
  rejectedCents: number;
  otherCents: number;
};

export type CurrencyTotal = { currency: string; count: number; amountCents: number; commissionCents: number; commissionCount: number };

export type AttributionSummary = {
  clicks: number;
  conversions: number;
  attributedConversions: number;
  unattributedConversions: number;
  unresolvedClickIds: number;
  conversionRate: number;
  revenueCents: number;
  pendingCents: number;
  approvedCents: number;
  paidCents: number;
  rejectedCents: number;
  commissionCents: number;
  commissionCount: number;
  statusTotals: Array<StatusTotal & { status: string }>;
  byCurrency: CurrencyTotal[];
  byContent: AttributionBucketView[];
  byOffer: AttributionBucketView[];
};

export type PayoutSummary = {
  pending: StatusTotal;
  approved: StatusTotal;
  paid: StatusTotal;
  rejected: StatusTotal;
  other: StatusTotal;
  unpaidCents: number;
  payableCents: number;
  paidCents: number;
  commissionCents: number;
  commissionCount: number;
  statusTotals: Array<StatusTotal & { status: string }>;
  byCurrency: CurrencyTotal[];
};

export function isAffiliatePayoutAction(value: unknown): value is AffiliatePayoutAction {
  return typeof value === 'string' && (AFFILIATE_PAYOUT_ACTIONS as readonly string[]).includes(value);
}

export function resolvePayoutTransition(
  currentStatus: string,
  action: AffiliatePayoutAction,
): { ok: true; status: 'approved' | 'paid' | 'rejected' } | { ok: false; error: 'INVALID_PAYOUT_TRANSITION' } {
  if (action === 'approve' && currentStatus === 'pending') return { ok: true, status: 'approved' };
  if (action === 'pay' && currentStatus === 'approved') return { ok: true, status: 'paid' };
  if (action === 'reject' && (currentStatus === 'pending' || currentStatus === 'approved')) {
    return { ok: true, status: 'rejected' };
  }
  return { ok: false, error: 'INVALID_PAYOUT_TRANSITION' };
}

function emptyBucket(): AttributionBucket {
  return { clicks: 0, conversions: 0, pendingCents: 0, approvedCents: 0, paidCents: 0, rejectedCents: 0, otherCents: 0 };
}

function addAmount(target: { pendingCents: number; approvedCents: number; paidCents: number; rejectedCents: number; otherCents: number }, status: string, amountCents: number): void {
  if (status === 'pending') target.pendingCents += amountCents;
  else if (status === 'approved') target.approvedCents += amountCents;
  else if (status === 'paid') target.paidCents += amountCents;
  else if (status === 'rejected') target.rejectedCents += amountCents;
  else target.otherCents += amountCents;
}

function addStatusTotal(target: Map<string, StatusTotal>, status: string, amountCents: number): void {
  const current = target.get(status) ?? { count: 0, amountCents: 0 };
  current.count += 1;
  current.amountCents += amountCents;
  target.set(status, current);
}

function statusTotal(target: Map<string, StatusTotal>, status: string): StatusTotal {
  return target.get(status) ?? { count: 0, amountCents: 0 };
}

function currencyKey(currency: unknown): string {
  const c = String(currency ?? '').trim().toUpperCase();
  return c || 'UNKNOWN';
}

function addCurrencyTotal(target: Map<string, CurrencyTotal>, row: AffiliateConversionRow): void {
  const key = currencyKey(row.currency);
  const cur = target.get(key) ?? { currency: key, count: 0, amountCents: 0, commissionCents: 0, commissionCount: 0 };
  cur.count += 1;
  cur.amountCents += Number.isFinite(row.amountCents) ? row.amountCents : 0;
  if (row.commissionCents !== null && row.commissionCents !== undefined && Number.isFinite(Number(row.commissionCents))) {
    cur.commissionCents += Number(row.commissionCents);
    cur.commissionCount += 1;
  }
  target.set(key, cur);
}

function finalizeCurrencyTotals(target: Map<string, CurrencyTotal>): CurrencyTotal[] {
  return [...target.values()].sort((a, b) => a.currency.localeCompare(b.currency));
}

function commissionTotals(rows: AffiliateConversionRow[]): { commissionCents: number; commissionCount: number } {
  let commissionCents = 0;
  let commissionCount = 0;
  for (const row of rows) {
    if (row.commissionCents !== null && row.commissionCents !== undefined && Number.isFinite(Number(row.commissionCents))) {
      commissionCents += Number(row.commissionCents);
      commissionCount += 1;
    }
  }
  return { commissionCents, commissionCount };
}

function roundRate(value: number): number {
  return Number(value.toFixed(4));
}

type AttributionBucketView = AttributionBucket & { revenueCents: number; contentId?: string; offerId?: string };

function bucketList(buckets: Map<string, AttributionBucket>, keyName: 'contentId' | 'offerId'): AttributionBucketView[] {
  return [...buckets.entries()]
    .map(([key, bucket]) => {
      const revenueCents = bucket.approvedCents + bucket.paidCents;
      return keyName === 'contentId'
        ? { contentId: key, ...bucket, revenueCents }
        : { offerId: key, ...bucket, revenueCents };
    })
    .sort((a, b) => b.revenueCents - a.revenueCents || b.conversions - a.conversions || b.clicks - a.clicks);
}

export function summarizeAttribution(clicks: AffiliateClickRow[], conversions: AffiliateConversionRow[]): AttributionSummary {
  const clickById = new Map(clicks.map((click) => [click.id, click]));
  const statusTotals = new Map<string, StatusTotal>();
  const byCurrency = new Map<string, CurrencyTotal>();
  const byContent = new Map<string, AttributionBucket>();
  const byOffer = new Map<string, AttributionBucket>();

  for (const click of clicks) {
    if (click.contentId) {
      const bucket = byContent.get(click.contentId) ?? emptyBucket();
      bucket.clicks += 1;
      byContent.set(click.contentId, bucket);
    }
    if (click.offerId) {
      const bucket = byOffer.get(click.offerId) ?? emptyBucket();
      bucket.clicks += 1;
      byOffer.set(click.offerId, bucket);
    }
  }

  let attributedConversions = 0;
  let unattributedConversions = 0;
  let unresolvedClickIds = 0;

  for (const conversion of conversions) {
    const amountCents = Number.isFinite(conversion.amountCents) ? conversion.amountCents : 0;
    const status = String(conversion.status || 'pending');
    addStatusTotal(statusTotals, status, amountCents);
    addCurrencyTotal(byCurrency, conversion);

    const click = conversion.clickId ? clickById.get(conversion.clickId) : undefined;
    if (!click) {
      unattributedConversions += 1;
      if (conversion.clickId) unresolvedClickIds += 1;
      continue;
    }

    attributedConversions += 1;
    if (click.contentId) {
      const bucket = byContent.get(click.contentId) ?? emptyBucket();
      bucket.conversions += 1;
      addAmount(bucket, status, amountCents);
      byContent.set(click.contentId, bucket);
    }
    if (click.offerId) {
      const bucket = byOffer.get(click.offerId) ?? emptyBucket();
      bucket.conversions += 1;
      addAmount(bucket, status, amountCents);
      byOffer.set(click.offerId, bucket);
    }
  }

  const pending = statusTotal(statusTotals, 'pending');
  const approved = statusTotal(statusTotals, 'approved');
  const paid = statusTotal(statusTotals, 'paid');
  const rejected = statusTotal(statusTotals, 'rejected');
  const commission = commissionTotals(conversions);

  return {
    clicks: clicks.length,
    conversions: conversions.length,
    attributedConversions,
    unattributedConversions,
    unresolvedClickIds,
    conversionRate: clicks.length ? roundRate(conversions.length / clicks.length) : 0,
    revenueCents: approved.amountCents + paid.amountCents,
    pendingCents: pending.amountCents,
    approvedCents: approved.amountCents,
    paidCents: paid.amountCents,
    rejectedCents: rejected.amountCents,
    commissionCents: commission.commissionCents,
    commissionCount: commission.commissionCount,
    statusTotals: [...statusTotals.entries()]
      .map(([status, totals]) => ({ status, ...totals }))
      .sort((a, b) => a.status.localeCompare(b.status)),
    byCurrency: finalizeCurrencyTotals(byCurrency),
    byContent: bucketList(byContent, 'contentId'),
    byOffer: bucketList(byOffer, 'offerId'),
  };
}

export function summarizePayouts(conversions: AffiliateConversionRow[]): PayoutSummary {
  const statusTotals = new Map<string, StatusTotal>();
  const byCurrency = new Map<string, CurrencyTotal>();
  for (const conversion of conversions) {
    const amountCents = Number.isFinite(conversion.amountCents) ? conversion.amountCents : 0;
    addStatusTotal(statusTotals, String(conversion.status || 'pending'), amountCents);
    addCurrencyTotal(byCurrency, conversion);
  }

  const pending = statusTotal(statusTotals, 'pending');
  const approved = statusTotal(statusTotals, 'approved');
  const paid = statusTotal(statusTotals, 'paid');
  const rejected = statusTotal(statusTotals, 'rejected');
  const knownStatuses = new Set(['pending', 'approved', 'paid', 'rejected']);
  const other = [...statusTotals.entries()]
    .filter(([status]) => !knownStatuses.has(status))
    .reduce((sum, [, totals]) => ({ count: sum.count + totals.count, amountCents: sum.amountCents + totals.amountCents }), { count: 0, amountCents: 0 });
  const commission = commissionTotals(conversions);

  return {
    pending,
    approved,
    paid,
    rejected,
    other,
    unpaidCents: pending.amountCents + approved.amountCents,
    payableCents: approved.amountCents,
    paidCents: paid.amountCents,
    commissionCents: commission.commissionCents,
    commissionCount: commission.commissionCount,
    statusTotals: [...statusTotals.entries()]
      .map(([status, totals]) => ({ status, ...totals }))
      .sort((a, b) => a.status.localeCompare(b.status)),
    byCurrency: finalizeCurrencyTotals(byCurrency),
  };
}

/* -------------------------------------------------------------------------- *
 * Phase H.4: links, UTM, disclosure and truth-only revenue dimensions.
 * Every number below is derived from stored rows. No rate is applied to a
 * conversion that did not already carry a real commission value.
 * -------------------------------------------------------------------------- */

export const UTM_FIELDS = {
  utm_source: 'utmSource',
  utm_medium: 'utmMedium',
  utm_campaign: 'utmCampaign',
  utm_content: 'utmContent',
  utm_term: 'utmTerm',
} as const;

export type UtmParams = Partial<Record<keyof typeof UTM_FIELDS, string>>;

export function normalizeUtm(value: unknown): UtmParams {
  const source = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const out: UtmParams = {};
  for (const [param, field] of Object.entries(UTM_FIELDS)) {
    const raw = source[param] ?? source[field];
    if (typeof raw === 'string' && raw.trim()) out[param as keyof typeof UTM_FIELDS] = raw.trim().slice(0, 200);
  }
  return out;
}

export function appendUtm(destinationUrl: string, utm: UtmParams): string | null {
  try {
    const parsed = new URL(destinationUrl);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return null;
    for (const [key, value] of Object.entries(utm)) {
      if (value) parsed.searchParams.set(key, value);
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function affiliateCommissionCents(conversion: AffiliateConversionRow): number | null {
  const value = conversion.commissionCents;
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.round(value) : null;
}

export type RevenueDimension = {
  key: string;
  clicks: number;
  conversions: number;
  revenueCents: number;
  commissionCents: number | null;
};

export type AffiliateRevenueSummary = {
  byClip: RevenueDimension[];
  byCreator: RevenueDimension[];
  byPlatform: RevenueDimension[];
  byCampaign: RevenueDimension[];
  byUtmSource: RevenueDimension[];
  totalCommissionCents: number | null;
  disclosedClicks: number;
  undisclosedClicks: number;
  duplicateExternalEvents: number;
};

type DimensionMap = Map<string, RevenueDimension>;

function dimension(map: DimensionMap, key: string | null | undefined): RevenueDimension | null {
  if (!key) return null;
  const normalized = String(key).trim().slice(0, 128);
  if (!normalized) return null;
  const row = map.get(normalized) ?? { key: normalized, clicks: 0, conversions: 0, revenueCents: 0, commissionCents: null };
  map.set(normalized, row);
  return row;
}

function dimensionList(map: DimensionMap): RevenueDimension[] {
  return [...map.values()].sort(
    (a, b) => b.revenueCents - a.revenueCents || b.conversions - a.conversions || b.clicks - a.clicks || a.key.localeCompare(b.key),
  );
}

function countDuplicateEvents(rows: Array<{ externalEventId?: string | null }>): number {
  const seen = new Map<string, number>();
  for (const row of rows) {
    if (!row.externalEventId) continue;
    const key = String(row.externalEventId);
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  return [...seen.values()].reduce((sum, count) => sum + Math.max(0, count - 1), 0);
}

/**
 * Revenue is approved + paid conversion amounts only. Commissions are added
 * only when the conversion actually carries a real commissionCents value.
 */

export type ReconciliationIssue = {
  type: string;
  severity: 'info' | 'warning' | 'error';
  conversionId?: string;
  message: string;
  evidence: Record<string, unknown>;
};

export type CurrencyStatusBucket = { count: number; amountCents: number; commissionCents: number; commissionCount: number };

export type PayoutReconciliation = {
  dataAvailable: boolean;
  currencies: string[];
  byCurrency: Array<{
    currency: string;
    conversions: number;
    commissionMissingCount: number;
    byStatus: Record<string, CurrencyStatusBucket>;
  }>;
  totals: {
    conversions: number;
    attributedConversions: number;
    unattributedConversions: number;
    unresolvedClickIds: number;
    commissionCount: number;
    commissionsMissingCount: number;
    paidCount: number;
    paidMissingReferenceCount: number;
    payoutReferenceReuseCount: number;
    /** Global money totals are intentionally not aggregated across currencies. */
    amountCentsRecorded: 'NOT_AGGREGATED_CROSS_CURRENCY';
    commissionCentsRecorded: 'NOT_AGGREGATED_CROSS_CURRENCY';
    paidAmountCents: 'NOT_AGGREGATED_CROSS_CURRENCY';
  };
  issues: ReconciliationIssue[];
  limitations: string[];
};

export function reconcileAffiliatePayouts(input: {
  clicks: AffiliateClickRow[];
  conversions: AffiliateConversionRow[];
}): PayoutReconciliation {
  const clicksById = new Map(input.clicks.map((c) => [c.id, c]));
  const issues: ReconciliationIssue[] = [];
  const byCurrency = new Map<string, {
    currency: string;
    conversions: number;
    commissionMissingCount: number;
    byStatus: Map<string, CurrencyStatusBucket>;
  }>();
  const refCounts = new Map<string, { reference: string; conversionIds: string[]; currencies: Set<string> }>();

  let attributedConversions = 0;
  let unattributedConversions = 0;
  let unresolvedClickIds = 0;
  let commissionCount = 0;
  let commissionsMissingCount = 0;
  let paidCount = 0;
  let paidMissingReferenceCount = 0;

  const ensureStatus = (row: { byStatus: Map<string, CurrencyStatusBucket> }, status: string) => {
    const cur = row.byStatus.get(status) ?? { count: 0, amountCents: 0, commissionCents: 0, commissionCount: 0 };
    row.byStatus.set(status, cur);
    return cur;
  };

  for (const conv of input.conversions) {
    const currency = currencyKey(conv.currency);
    const row = byCurrency.get(currency) ?? { currency, conversions: 0, commissionMissingCount: 0, byStatus: new Map<string, CurrencyStatusBucket>() };
    row.conversions += 1;
    const amount = Number.isFinite(conv.amountCents) ? conv.amountCents : 0;
    const status = String(conv.status || 'pending');
    const bucket = ensureStatus(row, status);
    bucket.count += 1;
    bucket.amountCents += amount;

    const hasCommission = conv.commissionCents !== null && conv.commissionCents !== undefined && Number.isFinite(Number(conv.commissionCents));
    if (hasCommission) {
      const commission = Number(conv.commissionCents);
      bucket.commissionCents += commission;
      bucket.commissionCount += 1;
      commissionCount += 1;
    } else {
      commissionsMissingCount += 1;
      row.commissionMissingCount += 1;
      issues.push({
        type: 'COMMISSION_MISSING',
        severity: 'warning',
        conversionId: conv.id,
        message: 'Conversion has no commissionCents; commission not verifiable.',
        evidence: { conversionId: conv.id, currency, amountCents: amount, status },
      });
    }

    if (status === 'paid') {
      paidCount += 1;
      const ref = String(conv.payoutReference ?? '').trim();
      if (!ref) {
        paidMissingReferenceCount += 1;
        issues.push({
          type: 'PAID_MISSING_REFERENCE',
          severity: 'error',
          conversionId: conv.id,
          message: 'Paid conversion missing payout reference.',
          evidence: { conversionId: conv.id, currency, amountCents: amount },
        });
      } else {
        const entry = refCounts.get(ref) ?? { reference: ref, conversionIds: [], currencies: new Set<string>() };
        entry.conversionIds.push(conv.id);
        entry.currencies.add(currency);
        refCounts.set(ref, entry);
      }
    }

    if (conv.clickId) {
      if (clicksById.has(conv.clickId)) attributedConversions += 1;
      else {
        unattributedConversions += 1;
        unresolvedClickIds += 1;
        issues.push({
          type: 'UNRESOLVED_CLICK_ID',
          severity: 'error',
          conversionId: conv.id,
          message: 'Conversion references clickId that is not present in workspace.',
          evidence: { conversionId: conv.id, clickId: conv.clickId },
        });
      }
    } else {
      unattributedConversions += 1;
      issues.push({
        type: 'UNATTRIBUTED_CONVERSION',
        severity: 'warning',
        conversionId: conv.id,
        message: 'Conversion has no clickId attribution.',
        evidence: { conversionId: conv.id, currency, amountCents: amount },
      });
    }

    if (!String(conv.currency ?? '').trim()) {
      issues.push({
        type: 'CURRENCY_UNKNOWN',
        severity: 'warning',
        conversionId: conv.id,
        message: 'Conversion currency missing; grouped as UNKNOWN (not mixed into known currencies).',
        evidence: { conversionId: conv.id, amountCents: amount, status },
      });
    }

    byCurrency.set(currency, row);
  }

  let payoutReferenceReuseCount = 0;
  for (const entry of refCounts.values()) {
    if (entry.conversionIds.length > 1) {
      payoutReferenceReuseCount += 1;
      issues.push({
        type: 'POTENTIAL_PAYOUT_REFERENCE_REUSE',
        severity: 'warning',
        message: 'Payout reference is reused by multiple conversions; may be a legitimate batch payout but is NOT_VERIFIED without provider evidence.',
        evidence: {
          reference: entry.reference,
          conversionIds: entry.conversionIds,
          count: entry.conversionIds.length,
          currencies: [...entry.currencies].sort(),
          verified: 'NOT_VERIFIED',
        },
      });
    }
  }

  return {
    dataAvailable: input.conversions.length > 0 || input.clicks.length > 0,
    currencies: [...byCurrency.keys()].sort(),
    byCurrency: [...byCurrency.values()].map((row) => ({
      currency: row.currency,
      conversions: row.conversions,
      commissionMissingCount: row.commissionMissingCount,
      byStatus: Object.fromEntries([...row.byStatus.entries()].sort((a, b) => a[0].localeCompare(b[0]))),
    })).sort((a, b) => a.currency.localeCompare(b.currency)),
    totals: {
      conversions: input.conversions.length,
      attributedConversions,
      unattributedConversions,
      unresolvedClickIds,
      commissionCount,
      commissionsMissingCount,
      paidCount,
      paidMissingReferenceCount,
      payoutReferenceReuseCount,
      amountCentsRecorded: 'NOT_AGGREGATED_CROSS_CURRENCY',
      commissionCentsRecorded: 'NOT_AGGREGATED_CROSS_CURRENCY',
      paidAmountCents: 'NOT_AGGREGATED_CROSS_CURRENCY',
    },
    issues,
    limitations: [
      'No external provider/payment confirmation available; reconciliation is based on recorded workspace data only.',
      'Amounts/commissions are not aggregated across currencies; per-currency byStatus breakdown is authoritative.',
      'UNKNOWN currency is reported separately and never mixed into known currencies.',
      'Shared payout references may indicate batch payouts; treated as potential discrepancy and NOT_VERIFIED without provider evidence.',
      'Partial payments are NOT_SUPPORTED by current data model (status is per conversion).',
      'Expected-vs-provider-confirmed payout delta is NOT_VERIFIED without provider evidence.',
    ],
  };
}

export function summarizeAffiliateRevenue(input: {
  clicks: AffiliateClickRow[];
  conversions: AffiliateConversionRow[];
  links?: AffiliateLinkRow[];
  posts?: Array<{ id: string; platform: string }>;
}): AffiliateRevenueSummary {
  const clickById = new Map(input.clicks.map((click) => [click.id, click]));
  const linkById = new Map((input.links ?? []).map((link) => [link.id, link]));
  const postPlatform = new Map((input.posts ?? []).map((post) => [String(post.id), String(post.platform)]));
  const maps = {
    byClip: new Map<string, RevenueDimension>(),
    byCreator: new Map<string, RevenueDimension>(),
    byPlatform: new Map<string, RevenueDimension>(),
    byCampaign: new Map<string, RevenueDimension>(),
    byUtmSource: new Map<string, RevenueDimension>(),
  };

  const keysForClick = (click: AffiliateClickRow) => {
    const link = click.linkId ? linkById.get(String(click.linkId)) : undefined;
    return {
      clip: click.postId ?? click.contentId,
      creator: click.creatorId ?? link?.creatorId,
      platform: click.platform ?? (click.postId ? postPlatform.get(String(click.postId)) : undefined),
      campaign: click.campaignId ?? link?.campaignId,
      utmSource: click.utmSource,
    };
  };

  for (const click of input.clicks) {
    const keys = keysForClick(click);
    for (const [map, key] of [
      [maps.byClip, keys.clip], [maps.byCreator, keys.creator], [maps.byPlatform, keys.platform],
      [maps.byCampaign, keys.campaign], [maps.byUtmSource, keys.utmSource],
    ] as Array<[DimensionMap, string | null | undefined]>) {
      const row = dimension(map, key);
      if (row) row.clicks += 1;
    }
  }

  let commissionSeen = 0;
  let totalCommissionCents = 0;
  let disclosedClicks = 0;
  let undisclosedClicks = 0;

  for (const conversion of input.conversions) {
    const click = conversion.clickId ? clickById.get(String(conversion.clickId)) : undefined;
    const commission = affiliateCommissionCents(conversion);
    if (commission !== null) {
      commissionSeen += 1;
      if (conversion.status === 'approved' || conversion.status === 'paid') totalCommissionCents += commission;
    }
    if (!click || (conversion.status !== 'approved' && conversion.status !== 'paid')) continue;
    const revenue = Number.isFinite(conversion.amountCents) && conversion.amountCents > 0 ? conversion.amountCents : 0;
    const keys = keysForClick(click);
    for (const [map, key] of [
      [maps.byClip, keys.clip], [maps.byCreator, keys.creator], [maps.byPlatform, keys.platform],
      [maps.byCampaign, keys.campaign], [maps.byUtmSource, keys.utmSource],
    ] as Array<[DimensionMap, string | null | undefined]>) {
      const row = dimension(map, key);
      if (!row) continue;
      row.conversions += 1;
      row.revenueCents += revenue;
      if (commission !== null) row.commissionCents = (row.commissionCents ?? 0) + commission;
    }
  }

  for (const click of input.clicks) {
    const link = click.linkId ? linkById.get(String(click.linkId)) : undefined;
    if (link?.disclosureText?.trim()) disclosedClicks += 1;
    else undisclosedClicks += 1;
  }

  return {
    byClip: dimensionList(maps.byClip),
    byCreator: dimensionList(maps.byCreator),
    byPlatform: dimensionList(maps.byPlatform),
    byCampaign: dimensionList(maps.byCampaign),
    byUtmSource: dimensionList(maps.byUtmSource),
    totalCommissionCents: commissionSeen > 0 ? totalCommissionCents : null,
    disclosedClicks,
    undisclosedClicks,
    duplicateExternalEvents: countDuplicateEvents(input.clicks) + countDuplicateEvents(input.conversions),
  };
}

import type { Prisma } from './generated/prisma/index.js';
import { affiliateCommissionCents } from './affiliate.js';

export async function readFinancialReport(tx: Prisma.TransactionClient, workspaceId: string) {
  const conversions = await tx.affiliateConversion.findMany({
    where: { workspaceId, status: { in: ['approved', 'paid'] } },
    select: { id: true, clickId: true, amountCents: true, convertedAt: true, commissionCents: true, currency: true, status: true },
  });
  const byCurrency = new Map<string, { currency: string; approvedCents: number | null; paidCents: number | null }>();
  let missingCommission = 0;
  let missingCurrency = 0;
  for (const conversion of conversions) {
    const cents = affiliateCommissionCents(conversion);
    const currency = conversion.currency?.trim().toUpperCase();
    if (cents === null) missingCommission += 1;
    if (!currency) missingCurrency += 1;
    if (cents === null || !currency) continue;
    const totals = byCurrency.get(currency) ?? { currency, approvedCents: null, paidCents: null };
    if (conversion.status === 'paid') totals.paidCents = (totals.paidCents ?? 0) + cents;
    else totals.approvedCents = (totals.approvedCents ?? 0) + cents;
    byCurrency.set(currency, totals);
  }
  return { conversions: conversions.length, missingCommission, missingCurrency, totals: [...byCurrency.values()].sort((a, b) => a.currency.localeCompare(b.currency)) };
}

export async function readAffiliateMonitoring(tx: Prisma.TransactionClient, workspaceId: string) {
  const links = await tx.affiliateLink.findMany({
    where: { workspaceId },
    select: { offerId: true, status: true, disclosureText: true },
  });
  const active = links.filter((link) => link.status === 'active');
  return {
    activeLinks: active.length,
    inactiveLinks: links.length - active.length,
    missingDisclosureOffers: [...new Set(active.filter((link) => !link.disclosureText?.trim()).map((link) => link.offerId))].sort(),
  };
}

import { describe, expect, it, vi } from 'vitest';
import type { Prisma } from '../src/generated/prisma/index.js';
import { readAffiliateMonitoring, readFinancialReport } from '../src/report-agents.js';

describe('specialist agent reports', () => {
  it('keeps statuses and currencies separate and counts unavailable fields', async () => {
    const findMany = vi.fn().mockResolvedValue([
      { commissionCents: 150, currency: 'eur', status: 'approved' },
      { commissionCents: 250, currency: 'EUR', status: 'paid' },
      { commissionCents: 350, currency: 'USD', status: 'paid' },
      { commissionCents: null, currency: 'EUR', status: 'paid' },
      { commissionCents: 400, currency: null, status: 'paid' },
    ]);
    const tx = { affiliateConversion: { findMany } } as unknown as Prisma.TransactionClient;

    await expect(readFinancialReport(tx, 'workspace-1')).resolves.toEqual({
      conversions: 5, missingCommission: 1, missingCurrency: 1,
      totals: [
        { currency: 'EUR', approvedCents: 150, paidCents: 250 },
        { currency: 'USD', approvedCents: null, paidCents: 350 },
      ],
    });
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { workspaceId: 'workspace-1', status: { in: ['approved', 'paid'] } },
    }));
  });

  it('flags missing disclosures on active links only and deduplicates offers', async () => {
    const findMany = vi.fn().mockResolvedValue([
      { offerId: 'a', status: 'active', disclosureText: null },
      { offerId: 'a', status: 'active', disclosureText: ' ' },
      { offerId: 'b', status: 'active', disclosureText: 'Affiliate link' },
      { offerId: 'c', status: 'inactive', disclosureText: null },
    ]);
    const tx = { affiliateLink: { findMany } } as unknown as Prisma.TransactionClient;

    await expect(readAffiliateMonitoring(tx, 'workspace-1')).resolves.toEqual({
      activeLinks: 3, inactiveLinks: 1, missingDisclosureOffers: ['a'],
    });
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { workspaceId: 'workspace-1' } }));
  });
});

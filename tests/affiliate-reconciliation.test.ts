import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { buildServer } from '../src/index.js';
import { prisma } from '../lib/db.js';

describe('affiliate payout reconciliation (O.9)', () => {
  let app: Awaited<ReturnType<typeof buildServer>>;

  beforeAll(async () => { app = await buildServer(); });
  afterAll(async () => { await app.close(); await prisma.$disconnect(); });

  async function signup() {
    const email = `aff-rec-${randomUUID()}@example.com`;
    const slug = `aff-rec-${randomUUID().slice(0, 8)}`;
    const res = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: 'AFF', workspaceSlug: slug } });
    const body = res.json();
    return { cookie: String(res.headers['set-cookie'] ?? ''), workspaceId: String(body?.workspace?.id ?? '') };
  }

  it('separates currencies/statuses and does not aggregate money across currencies', async () => {
    const a = await signup();
    const headers = { cookie: a.cookie, 'x-workspace-id': a.workspaceId };

    const click = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers, payload: { contentId: 'c1', offerId: 'o1' } });
    const clickId = click.json().click.id;

    // USD attributed, commission present (paid)
    const usd = await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers, payload: { clickId, amountCents: 5000, commissionCents: 500, currency: 'USD', idempotencyKey: 'usd1' } });
    // EUR unattributed, missing commission (pending)
    await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers, payload: { amountCents: 3000, currency: 'EUR', idempotencyKey: 'eur1' } });
    // Unknown currency (missing) + paid without reference
    const unk = await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers, payload: { amountCents: 700, idempotencyKey: 'unk1' } });

    await app.inject({ method: 'POST', url: `/api/affiliate/conversions/${usd.json().conversion.id}/payout`, headers, payload: { action: 'approve' } });
    await app.inject({ method: 'POST', url: `/api/affiliate/conversions/${usd.json().conversion.id}/payout`, headers, payload: { action: 'pay', reference: 'PAY-1' } });
    await app.inject({ method: 'POST', url: `/api/affiliate/conversions/${unk.json().conversion.id}/payout`, headers, payload: { action: 'approve' } });
    await app.inject({ method: 'POST', url: `/api/affiliate/conversions/${unk.json().conversion.id}/payout`, headers, payload: { action: 'pay' } });

    const res = await app.inject({ method: 'GET', url: '/api/affiliate/payouts/reconciliation', headers });
    expect(res.statusCode).toBe(200);
    const r = res.json().reconciliation;
    expect(r.dataAvailable).toBe(true);
    expect(r.currencies).toEqual(['EUR', 'UNKNOWN', 'USD']);

    // global money totals must not be mixed across currencies
    expect(r.totals.amountCentsRecorded).toBe('NOT_AGGREGATED_CROSS_CURRENCY');
    expect(r.totals.commissionCentsRecorded).toBe('NOT_AGGREGATED_CROSS_CURRENCY');
    expect(r.totals.paidAmountCents).toBe('NOT_AGGREGATED_CROSS_CURRENCY');
    // counts remain allowed
    expect(r.totals.conversions).toBe(3);

    const usdRow = r.byCurrency.find((x: any) => x.currency === 'USD');
    const eurRow = r.byCurrency.find((x: any) => x.currency === 'EUR');
    const unkRow = r.byCurrency.find((x: any) => x.currency === 'UNKNOWN');

    expect(usdRow.byStatus.paid.amountCents).toBe(5000);
    expect(usdRow.byStatus.paid.commissionCents).toBe(500);
    expect(usdRow.byStatus.pending).toBeUndefined();

    expect(eurRow.byStatus.pending.amountCents).toBe(3000);
    expect(eurRow.byStatus.pending.commissionCents).toBe(0);
    expect(eurRow.commissionMissingCount).toBe(1);

    expect(unkRow.byStatus.paid.amountCents).toBe(700);
    expect(unkRow.byStatus.paid.commissionCount).toBe(0);

    expect(r.totals.paidMissingReferenceCount).toBe(1);
    expect(r.totals.unattributedConversions).toBe(2);
    expect(r.totals.commissionsMissingCount).toBe(2);

    const types = r.issues.map((i: any) => i.type);
    expect(types).toContain('PAID_MISSING_REFERENCE');
    expect(types).toContain('COMMISSION_MISSING');
    expect(types).toContain('UNATTRIBUTED_CONVERSION');
    expect(types).toContain('CURRENCY_UNKNOWN');
    expect(types).not.toContain('DUPLICATE_PAYOUT_REFERENCE');

    expect(r.limitations.join(' ')).toMatch(/not aggregated across currencies/i);
    expect(r.limitations.join(' ')).toMatch(/NOT_VERIFIED/);
  });

  it('treats shared payout reference as potential batch-payout reuse (not confirmed duplicate) and keeps workspace isolation', async () => {
    const a = await signup();
    const b = await signup();
    const ha = { cookie: a.cookie, 'x-workspace-id': a.workspaceId };
    const hb = { cookie: b.cookie, 'x-workspace-id': b.workspaceId };

    const c1 = await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers: ha, payload: { amountCents: 1000, currency: 'USD', idempotencyKey: 'd1', commissionCents: 100 } });
    const c2 = await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers: ha, payload: { amountCents: 1200, currency: 'USD', idempotencyKey: 'd2', commissionCents: 120 } });
    for (const c of [c1, c2]) {
      await app.inject({ method: 'POST', url: `/api/affiliate/conversions/${c.json().conversion.id}/payout`, headers: ha, payload: { action: 'approve' } });
      await app.inject({ method: 'POST', url: `/api/affiliate/conversions/${c.json().conversion.id}/payout`, headers: ha, payload: { action: 'pay', reference: 'BATCH-REF' } });
    }

    const ra = await app.inject({ method: 'GET', url: '/api/affiliate/payouts/reconciliation', headers: ha });
    expect(ra.statusCode).toBe(200);
    const r = ra.json().reconciliation;
    expect(r.totals.payoutReferenceReuseCount).toBe(1);
    const reuse = r.issues.find((i: any) => i.type === 'POTENTIAL_PAYOUT_REFERENCE_REUSE');
    expect(reuse).toBeTruthy();
    expect(reuse.severity).toBe('warning');
    expect(reuse.evidence.verified).toBe('NOT_VERIFIED');
    expect(reuse.evidence.reference).toBe('BATCH-REF');
    expect(reuse.evidence.count).toBe(2);

    const rb = await app.inject({ method: 'GET', url: '/api/affiliate/payouts/reconciliation', headers: hb });
    expect(rb.statusCode).toBe(200);
    expect(rb.json().reconciliation.totals.conversions).toBe(0);
    expect(rb.json().reconciliation.issues).toHaveLength(0);
  });
});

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

  it('reports reconciliation by currency with discrepancies and no mixed-currency totals', async () => {
    const a = await signup();
    const headers = { cookie: a.cookie, 'x-workspace-id': a.workspaceId };

    const click = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers, payload: { contentId: 'c1', offerId: 'o1' } });
    const clickId = click.json().click.id;

    // USD attributed, commission present
    const usd = await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers, payload: { clickId, amountCents: 5000, commissionCents: 500, currency: 'USD', idempotencyKey: 'usd1' } });
    // EUR unattributed, missing commission, missing currency case handled separately below
    await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers, payload: { amountCents: 3000, currency: 'EUR', idempotencyKey: 'eur1' } });
    // Unknown currency (missing) + paid without reference
    const unk = await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers, payload: { amountCents: 700, idempotencyKey: 'unk1' } });

    // Approve+pay USD with reference
    await app.inject({ method: 'POST', url: `/api/affiliate/conversions/${usd.json().conversion.id}/payout`, headers, payload: { action: 'approve' } });
    await app.inject({ method: 'POST', url: `/api/affiliate/conversions/${usd.json().conversion.id}/payout`, headers, payload: { action: 'pay', reference: 'PAY-1' } });
    // Approve+pay unknown-currency conversion without reference
    await app.inject({ method: 'POST', url: `/api/affiliate/conversions/${unk.json().conversion.id}/payout`, headers, payload: { action: 'approve' } });
    await app.inject({ method: 'POST', url: `/api/affiliate/conversions/${unk.json().conversion.id}/payout`, headers, payload: { action: 'pay' } });

    const res = await app.inject({ method: 'GET', url: '/api/affiliate/payouts/reconciliation', headers });
    expect(res.statusCode).toBe(200);
    const r = res.json().reconciliation;
    expect(r.dataAvailable).toBe(true);
    expect(r.currencies).toEqual(['EUR', 'UNKNOWN', 'USD']);

    const usdRow = r.byCurrency.find((x: any) => x.currency === 'USD');
    const eurRow = r.byCurrency.find((x: any) => x.currency === 'EUR');
    const unkRow = r.byCurrency.find((x: any) => x.currency === 'UNKNOWN');
    expect(usdRow.paidAmountCents).toBe(5000);
    expect(usdRow.commissionCents).toBe(500);
    expect(eurRow.amountCents).toBe(3000);
    expect(eurRow.commissionCount).toBe(0);
    expect(unkRow.paidWithoutReferenceCount).toBe(1);

    expect(r.totals.paidMissingReferenceCount).toBe(1);
    expect(r.totals.unattributedConversions).toBe(2);
    expect(r.totals.commissionsMissingCount).toBe(2);

    const types = r.issues.map((i: any) => i.type);
    expect(types).toContain('PAID_MISSING_REFERENCE');
    expect(types).toContain('COMMISSION_MISSING');
    expect(types).toContain('UNATTRIBUTED_CONVERSION');
    expect(types).toContain('CURRENCY_UNKNOWN');

    // no mixed-currency single total is exposed as "revenue"; limitations are explicit
    expect(r.limitations.join(' ')).toMatch(/not converted across currencies/i);
    expect(r.limitations.join(' ')).toMatch(/NOT_VERIFIED/);
  });

  it('flags duplicate payout references and keeps workspace isolation', async () => {
    const a = await signup();
    const b = await signup();
    const ha = { cookie: a.cookie, 'x-workspace-id': a.workspaceId };
    const hb = { cookie: b.cookie, 'x-workspace-id': b.workspaceId };

    const c1 = await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers: ha, payload: { amountCents: 1000, currency: 'USD', idempotencyKey: 'd1', commissionCents: 100 } });
    const c2 = await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers: ha, payload: { amountCents: 1200, currency: 'USD', idempotencyKey: 'd2', commissionCents: 120 } });
    for (const c of [c1, c2]) {
      await app.inject({ method: 'POST', url: `/api/affiliate/conversions/${c.json().conversion.id}/payout`, headers: ha, payload: { action: 'approve' } });
      await app.inject({ method: 'POST', url: `/api/affiliate/conversions/${c.json().conversion.id}/payout`, headers: ha, payload: { action: 'pay', reference: 'DUP-REF' } });
    }

    const ra = await app.inject({ method: 'GET', url: '/api/affiliate/payouts/reconciliation', headers: ha });
    expect(ra.statusCode).toBe(200);
    expect(ra.json().reconciliation.totals.duplicatePayoutReferenceCount).toBe(1);
    expect(ra.json().reconciliation.issues.some((i: any) => i.type === 'DUPLICATE_PAYOUT_REFERENCE')).toBe(true);

    const rb = await app.inject({ method: 'GET', url: '/api/affiliate/payouts/reconciliation', headers: hb });
    expect(rb.statusCode).toBe(200);
    expect(rb.json().reconciliation.totals.conversions).toBe(0);
    expect(rb.json().reconciliation.issues).toHaveLength(0);
  });
});

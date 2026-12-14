import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { buildServer } from '../src/index.js';
import { prisma } from '../lib/db.js';

describe('affiliate conversion dedupe/evidence (O.9)', () => {
  let app: Awaited<ReturnType<typeof buildServer>>;

  beforeAll(async () => { app = await buildServer(); });
  afterAll(async () => { await app.close(); await prisma.$disconnect(); });

  async function signup() {
    const email = `aff-conv-${randomUUID()}@example.com`;
    const slug = `aff-conv-${randomUUID().slice(0, 8)}`;
    const res = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: 'AFF', workspaceSlug: slug } });
    const body = res.json();
    return { cookie: String(res.headers['set-cookie'] ?? ''), workspaceId: String(body?.workspace?.id ?? '') };
  }

  it('dedupes same idempotency key and returns same conversion', async () => {
    const a = await signup();
    const headers = { cookie: a.cookie, 'x-workspace-id': a.workspaceId };
    const payload = { amountCents: 1234, idempotencyKey: 'conv-k1', externalEventId: 'conv-ext-1', commissionCents: 123, currency: 'USD' };
    const r1 = await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers, payload });
    const r2 = await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers, payload });
    expect(r1.statusCode).toBe(201);
    expect(r2.statusCode).toBe(200);
    expect(r2.json().duplicate).toBe(true);
    expect(r2.json().conversion.id).toBe(r1.json().conversion.id);
  });

  it('returns 409 when same idempotency key is reused with different payload', async () => {
    const a = await signup();
    const headers = { cookie: a.cookie, 'x-workspace-id': a.workspaceId };
    const r1 = await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers, payload: { amountCents: 1000, idempotencyKey: 'conv-k2' } });
    expect(r1.statusCode).toBe(201);
    const r2 = await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers, payload: { amountCents: 2000, idempotencyKey: 'conv-k2' } });
    expect(r2.statusCode).toBe(409);
  });

  it('returns 409 when key points to record without externalEventId and externalEventId points to another record', async () => {
    const a = await signup();
    const headers = { cookie: a.cookie, 'x-workspace-id': a.workspaceId };
    const r1 = await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers, payload: { amountCents: 1000, idempotencyKey: 'k-noext' } });
    expect(r1.statusCode).toBe(201);
    expect(r1.json().conversion.externalEventId).toBeNull();
    const r2 = await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers, payload: { amountCents: 1000, idempotencyKey: 'k-withext', externalEventId: 'evt-owned' } });
    expect(r2.statusCode).toBe(201);
    const conflict = await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers, payload: { amountCents: 1000, idempotencyKey: 'k-noext', externalEventId: 'evt-owned' } });
    expect(conflict.statusCode).toBe(409);
  });

  it('keeps workspace isolation and returns attribution evidence', async () => {
    const a = await signup();
    const b = await signup();
    const ha = { cookie: a.cookie, 'x-workspace-id': a.workspaceId };
    const hb = { cookie: b.cookie, 'x-workspace-id': b.workspaceId };

    const click = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers: ha, payload: { contentId: 'content-1', offerId: 'offer-1' } });
    expect(click.statusCode).toBe(201);
    const clickId = click.json().click.id;

    const conv = await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers: ha, payload: { amountCents: 5000, clickId, commissionCents: 500, currency: 'USD', idempotencyKey: 'conv-iso-1' } });
    expect(conv.statusCode).toBe(201);
    expect(conv.json().attribution.attributed).toBe(true);
    expect(conv.json().attribution.contentId).toBe('content-1');

    // other workspace cannot read evidence
    const other = await app.inject({ method: 'GET', url: `/api/affiliate/conversions/${conv.json().conversion.id}/evidence`, headers: hb });
    expect(other.statusCode).toBe(404);

    const evidence = await app.inject({ method: 'GET', url: `/api/affiliate/conversions/${conv.json().conversion.id}/evidence`, headers: ha });
    expect(evidence.statusCode).toBe(200);
    expect(evidence.json().evidence.conversion.id).toBe(conv.json().conversion.id);
    expect(evidence.json().evidence.click.id).toBe(clickId);
    expect(evidence.json().evidence.attribution.offerId).toBe('offer-1');
    expect(evidence.json().evidence.auditEvents.some((e: any) => e.type === 'affiliate_conversion_recorded')).toBe(true);
  });

  it('rejects conversion bound to click from another workspace', async () => {
    const a = await signup();
    const b = await signup();
    const ha = { cookie: a.cookie, 'x-workspace-id': a.workspaceId };
    const hb = { cookie: b.cookie, 'x-workspace-id': b.workspaceId };
    const click = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers: ha, payload: { contentId: 'c1', offerId: 'o1' } });
    const clickId = click.json().click.id;
    const conv = await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers: hb, payload: { amountCents: 1000, clickId } });
    expect(conv.statusCode).toBe(400);
    expect(conv.json().error).toBe('INVALID_CLICK_ID');
  });
});

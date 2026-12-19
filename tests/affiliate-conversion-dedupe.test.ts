import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';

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

  it('handles concurrent same-idempotency conversion requests (real PG race)', async () => {
    const a = await signup();
    const headers = { cookie: a.cookie, 'x-workspace-id': a.workspaceId };
    const key = `race-conv-${randomUUID()}`;
    const payload = { amountCents: 3210, idempotencyKey: key, externalEventId: `evt-${key}`, commissionCents: 321, currency: 'USD' };

    const [r1, r2] = await Promise.all([
      app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers, payload }),
      app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers, payload }),
    ]);

    const codes = [r1.statusCode, r2.statusCode].sort();
    expect(codes).toEqual([200, 201]);
    expect(r1.json().conversion?.id).toBe(r2.json().conversion?.id);

    const rows: any[] = await withWorkspaceTransaction(a.workspaceId, (tx: any) => tx.affiliateConversion.findMany({ where: { workspaceId: a.workspaceId, idempotencyKey: key } }));
    expect(rows).toHaveLength(1);
    expect(rows[0].amountCents).toBe(3210);
  });

  it('evaluation is STOP-gated, role-gated, workspace-isolated and idempotent under concurrency', async () => {
    const a = await signup();
    const b = await signup();
    const ha = { cookie: a.cookie, 'x-workspace-id': a.workspaceId };
    const hb = { cookie: b.cookie, 'x-workspace-id': b.workspaceId };

    // Seed verified issue: unattributed conversion + approved unpaid backlog.
    await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers: ha, payload: { amountCents: 1000, idempotencyKey: 'eval-k1', currency: 'USD', commissionCents: 100 } });
    const approvedConv = await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers: ha, payload: { amountCents: 2000, idempotencyKey: 'eval-k2', currency: 'USD' } });
    const paidConv = await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers: ha, payload: { amountCents: 500, idempotencyKey: 'eval-k3', currency: 'USD' } });
    // approve k2 (backlog) and approve+pay k3 (partially paid out overall)
    expect((await app.inject({ method: 'POST', url: `/api/affiliate/conversions/${approvedConv.json().conversion.id}/payout`, headers: ha, payload: { action: 'approve' } })).statusCode).toBe(200);
    expect((await app.inject({ method: 'POST', url: `/api/affiliate/conversions/${paidConv.json().conversion.id}/payout`, headers: ha, payload: { action: 'approve' } })).statusCode).toBe(200);
    expect((await app.inject({ method: 'POST', url: `/api/affiliate/conversions/${paidConv.json().conversion.id}/payout`, headers: ha, payload: { action: 'pay' } })).statusCode).toBe(200);

    // role gate: create member-like context not available here; simulate by missing auth
    const noAuth = await app.inject({ method: 'POST', url: '/api/affiliate/attribution/evaluate', headers: { 'x-workspace-id': a.workspaceId } });
    expect(noAuth.statusCode).toBe(401);

    // workspace isolation: other workspace cannot evaluate/read A's data
    const evalB = await app.inject({ method: 'POST', url: '/api/affiliate/attribution/evaluate', headers: hb });
    expect(evalB.statusCode).toBe(200);
    expect(evalB.json().tasks).toHaveLength(0);
    expect(evalB.json().attribution.conversions).toBe(0);

    // STOP gate (file-based, isolated)
    const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
    const { join } = await import('node:path');
    const { tmpdir } = await import('node:os');
    const stopDir = mkdtempSync(join(tmpdir(), 'ugc-stop-'));
    const stopFile = join(stopDir, 'STOP');
    writeFileSync(stopFile, 'stop');
    const prev = process.env.UGC_STOP_FILE;
    process.env.UGC_STOP_FILE = stopFile;
    try {
      const stopped = await app.inject({ method: 'POST', url: '/api/affiliate/attribution/evaluate', headers: ha });
      expect(stopped.statusCode).toBe(409);
    } finally {
      if (prev === undefined) delete process.env.UGC_STOP_FILE; else process.env.UGC_STOP_FILE = prev;
      rmSync(stopDir, { recursive: true, force: true });
    }

    // concurrent evaluations should not create duplicate open tasks for same stable key
    const [e1, e2] = await Promise.all([
      app.inject({ method: 'POST', url: '/api/affiliate/attribution/evaluate', headers: ha }),
      app.inject({ method: 'POST', url: '/api/affiliate/attribution/evaluate', headers: ha }),
    ]);
    expect(e1.statusCode).toBe(200);
    expect(e2.statusCode).toBe(200);
    // approved backlog detected even when some conversions are already paid out
    expect(e1.json().attribution.approvedCents).toBe(2000);
    expect(e1.json().attribution.paidCents).toBe(500);
    const tasks: any[] = await withWorkspaceTransaction(a.workspaceId, (tx: any) => tx.improvementTask.findMany({ where: { workspaceId: a.workspaceId, status: 'proposed' } }));
    const keys = tasks.map((t: any) => String((t.evidence as any)?.key ?? '')).filter(Boolean).sort();
    expect(keys).toEqual([...new Set(keys)]);
    expect(keys).toContain('affiliate.approved_unpaid_backlog');
    expect(keys).toContain('affiliate.unattributed_conversions');
  });
});

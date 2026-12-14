import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';

describe('affiliate click dedupe', () => {
  let app: any;
  const workspaceIds: string[] = [];

  beforeAll(async () => { app = await buildServer(); });
  afterAll(async () => {
    await app.close();
    if (workspaceIds.length) {
      await prisma.affiliateClick.deleteMany({ where: { workspaceId: { in: workspaceIds } } }).catch(() => {});
      await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  async function signup() {
    const email = `aff-${Date.now()}-${randomUUID().slice(0, 8)}@x.com`;
    const slug = `aff-${Date.now()}-${randomUUID().slice(0, 8)}`;
    const r = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: 'AFF', workspaceSlug: slug } });
    const body = r.json();
    workspaceIds.push(body.workspace.id);
    return { cookie: r.headers['set-cookie'], workspaceId: body.workspace.id as string };
  }

  it('dedupes clicks by idempotencyKey and externalEventId; rejects conflicting payload', async () => {
    const a = await signup();
    const headers = { cookie: a.cookie, 'x-workspace-id': a.workspaceId };

    const first = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers, payload: { contentId: 'c1', offerId: 'o1', idempotencyKey: 'k1', externalEventId: 'evt-1' } });
    expect(first.statusCode).toBe(201);
    const second = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers, payload: { contentId: 'c1', offerId: 'o1', idempotencyKey: 'k1', externalEventId: 'evt-1' } });
    expect(second.statusCode).toBe(200);
    expect(second.json().duplicate).toBe(true);
    expect(second.json().click.id).toBe(first.json().click.id);

    // externalEventId-only dedupe
    const third = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers, payload: { contentId: 'c1', offerId: 'o1', externalEventId: 'evt-2' } });
    expect(third.statusCode).toBe(201);
    const fourth = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers, payload: { contentId: 'c1', offerId: 'o1', externalEventId: 'evt-2' } });
    expect(fourth.statusCode).toBe(200);
    expect(fourth.json().duplicate).toBe(true);

    // same externalEventId, different idempotencyKey => dedupe (same event)
    const fifth = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers, payload: { contentId: 'c1', offerId: 'o1', idempotencyKey: 'k-other', externalEventId: 'evt-2' } });
    expect(fifth.statusCode).toBe(200);
    expect(fifth.json().duplicate).toBe(true);
    expect(fifth.json().click.id).toBe(third.json().click.id);

    // conflicting payload for same key => 409
    const conflict = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers, payload: { contentId: 'DIFFERENT', offerId: 'o1', idempotencyKey: 'k1', externalEventId: 'evt-1' } });
    expect(conflict.statusCode).toBe(409);
  });

  it('enforces DB unique constraints and workspace isolation', async () => {
    const a = await signup();
    const b = await signup();
    const ext = `evt-${randomUUID()}`;
    const key = `k-${randomUUID()}`;

    await withWorkspaceTransaction(a.workspaceId, (tx) => tx.affiliateClick.create({
      data: { workspaceId: a.workspaceId, contentId: 'c1', offerId: 'o1', externalEventId: ext, idempotencyKey: key },
    }));

    // same workspace + same externalEventId => unique violation
    await expect(withWorkspaceTransaction(a.workspaceId, (tx) => tx.affiliateClick.create({
      data: { workspaceId: a.workspaceId, contentId: 'c1', offerId: 'o1', externalEventId: ext, idempotencyKey: `k-${randomUUID()}` },
    }))).rejects.toMatchObject({ code: 'P2002' });

    // same workspace + same idempotencyKey => unique violation
    await expect(withWorkspaceTransaction(a.workspaceId, (tx) => tx.affiliateClick.create({
      data: { workspaceId: a.workspaceId, contentId: 'c1', offerId: 'o1', externalEventId: `evt-${randomUUID()}`, idempotencyKey: key },
    }))).rejects.toMatchObject({ code: 'P2002' });

    // different workspace same keys => allowed (isolation)
    const other = await withWorkspaceTransaction<any>(b.workspaceId, (tx) => tx.affiliateClick.create({
      data: { workspaceId: b.workspaceId, contentId: 'c1', offerId: 'o1', externalEventId: ext, idempotencyKey: key },
    }));
    expect((other as any).workspaceId).toBe(b.workspaceId);
  });

  it('returns 409 when key points to record without externalEventId and externalEventId points to another record', async () => {
    const a = await signup();
    const headers = { cookie: a.cookie, 'x-workspace-id': a.workspaceId };

    const r1 = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers, payload: { contentId: 'c1', offerId: 'o1', idempotencyKey: 'k-noext' } });
    expect(r1.statusCode).toBe(201);
    expect(r1.json().click.externalEventId).toBeNull();
    const r2 = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers, payload: { contentId: 'c1', offerId: 'o1', idempotencyKey: 'k-withext', externalEventId: 'evt-owned' } });
    expect(r2.statusCode).toBe(201);

    // combined request: key resolves to first record, externalEventId resolves to second => 409
    const conflict = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers, payload: { contentId: 'c1', offerId: 'o1', idempotencyKey: 'k-noext', externalEventId: 'evt-owned' } });
    expect(conflict.statusCode).toBe(409);
  });

  it('returns 409 when idempotencyKey and externalEventId resolve to different existing records', async () => {
    const a = await signup();
    const headers = { cookie: a.cookie, 'x-workspace-id': a.workspaceId };

    const r1 = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers, payload: { contentId: 'c1', offerId: 'o1', idempotencyKey: 'k-a', externalEventId: 'evt-a' } });
    expect(r1.statusCode).toBe(201);
    const r2 = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers, payload: { contentId: 'c1', offerId: 'o1', idempotencyKey: 'k-b', externalEventId: 'evt-b' } });
    expect(r2.statusCode).toBe(201);

    // key from A + externalEventId from B => different existing records
    const conflict = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers, payload: { contentId: 'c1', offerId: 'o1', idempotencyKey: 'k-a', externalEventId: 'evt-b' } });
    expect(conflict.statusCode).toBe(409);
  });

  it('handles concurrent requests with same externalEventId and different idempotencyKeys', async () => {
    const a = await signup();
    const headers = { cookie: a.cookie, 'x-workspace-id': a.workspaceId };
    const ext = `race-ext-${randomUUID()}`;

    const [r1, r2] = await Promise.all([
      app.inject({ method: 'POST', url: '/api/analytics/clicks', headers, payload: { contentId: 'c1', offerId: 'o1', idempotencyKey: 'k-race-1', externalEventId: ext } }),
      app.inject({ method: 'POST', url: '/api/analytics/clicks', headers, payload: { contentId: 'c1', offerId: 'o1', idempotencyKey: 'k-race-2', externalEventId: ext } }),
    ]);
    const codes = [r1.statusCode, r2.statusCode].sort();
    expect(codes).toEqual([200, 201]);
    expect(r1.json().click?.id).toBe(r2.json().click?.id);
    const rows = await withWorkspaceTransaction(a.workspaceId, (tx) => tx.affiliateClick.findMany({ where: { workspaceId: a.workspaceId, externalEventId: ext } }));
    expect(rows).toHaveLength(1);
  });

  it('handles concurrent same-event requests (real PG race)', async () => {
    const a = await signup();
    const headers = { cookie: a.cookie, 'x-workspace-id': a.workspaceId };
    const ext = `race-${randomUUID()}`;

    const payload = { contentId: 'c1', offerId: 'o1', externalEventId: ext };
    const [r1, r2] = await Promise.all([
      app.inject({ method: 'POST', url: '/api/analytics/clicks', headers, payload }),
      app.inject({ method: 'POST', url: '/api/analytics/clicks', headers, payload }),
    ]);

    const codes = [r1.statusCode, r2.statusCode].sort();
    expect(codes).toEqual([200, 201]);
    const id1 = r1.json().click?.id;
    const id2 = r2.json().click?.id;
    expect(id1).toBe(id2);
    const rows = await withWorkspaceTransaction(a.workspaceId, (tx) => tx.affiliateClick.findMany({ where: { workspaceId: a.workspaceId, externalEventId: ext } }));
    expect(rows).toHaveLength(1);
  });
});

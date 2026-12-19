import 'dotenv/config';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma } from '../lib/db.js';

// B-004 gaps not covered by tests/affiliate.test.ts: click idempotency,
// invalid click payload, unauthenticated + foreign-workspace on click/revenue.

describe('B-004 affiliate click contracts', () => {
  let app: any;
  let cookieA: string, cookieB: string, wsA: string, wsB: string;
  const h = (cookie: string, ws: string) => ({ cookie, 'x-workspace-id': ws });

  beforeAll(async () => {
    app = await buildServer();
    const mk = async (tag: string) => {
      const email = `b004-${tag}-${Date.now()}@x.com`;
      const slug = `b004-${tag}-${Date.now()}`;
      const r = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: tag, workspaceSlug: slug } });
      const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
      return { id: r.json().workspace.id, cookie: login.headers['set-cookie'] };
    };
    ({ id: wsA, cookie: cookieA } = await mk('a'));
    ({ id: wsB, cookie: cookieB } = await mk('b'));
  });
  afterAll(async () => { await app.close(); await prisma.$disconnect(); });

  it('unauthenticated click + revenue rejected', async () => {
    expect((await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers: { 'x-workspace-id': wsA }, payload: {} })).statusCode).toBe(401);
    expect((await app.inject({ method: 'GET', url: '/api/affiliate/revenue', headers: { 'x-workspace-id': wsA } })).statusCode).toBe(401);
  });

  it('invalid click id field rejected with 400', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers: h(cookieA, wsA), payload: { contentId: 'bad id with spaces!' } });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_INPUT');
  });

  it('click idempotencyKey dedupes (200 duplicate, same id, original retained)', async () => {
    const key = `b004-click-${Date.now()}`;
    const first = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers: h(cookieA, wsA), payload: { contentId: 'content-b004', idempotencyKey: key } });
    expect(first.statusCode).toBe(201);
    const dup = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers: h(cookieA, wsA), payload: { contentId: 'content-b004', idempotencyKey: key } });
    expect(dup.statusCode).toBe(200);
    expect(dup.json().duplicate).toBe(true);
    expect(dup.json().click.id).toBe(first.json().click.id);
    const conflict = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers: h(cookieA, wsA), payload: { contentId: 'content-other', idempotencyKey: key } });
    expect(conflict.statusCode).toBe(409);
    expect(conflict.json().code).toBe('CONFLICTING_CLICK_PAYLOAD');
  });

  it('foreign workspace denied on clicks and revenue; B revenue has no A clicks', async () => {
    const foreignClick = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers: h(cookieB, wsA), payload: { contentId: 'content-b004' } });
    expect(foreignClick.statusCode).toBe(403);
    const foreignRev = await app.inject({ method: 'GET', url: '/api/affiliate/revenue', headers: h(cookieB, wsA) });
    expect(foreignRev.statusCode).toBe(403);
    const revB = await app.inject({ method: 'GET', url: '/api/affiliate/revenue', headers: h(cookieB, wsB) });
    expect(revB.statusCode).toBe(200);
    expect(revB.json().dataAvailable).toBe(false);
  });

  it('invalid conversion amount rejected', async () => {
    for (const amountCents of [0, -5, 1.5, 'x']) {
      const res = await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers: h(cookieA, wsA), payload: { amountCents } });
      expect(res.statusCode).toBe(400);
    }
  });
});

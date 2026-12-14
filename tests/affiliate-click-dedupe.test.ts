import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma } from '../lib/db.js';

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

  it('dedupes clicks by idempotencyKey and externalEventId', async () => {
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
    expect(fourth.json().click.id).toBe(third.json().click.id);
  });
});

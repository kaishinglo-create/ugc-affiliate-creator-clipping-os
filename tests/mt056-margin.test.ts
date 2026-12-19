import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';

describe('MT-056 cross-business margin', () => {
  let app: any;
  let ws = '';
  let cookie = '';
  const id = randomUUID().slice(0, 12);

  beforeAll(async () => {
    app = await buildServer();
    const res = await app.inject({
      method: 'POST', url: '/api/auth/signup',
      payload: { email: `mt056-${id}@example.test`, password: `Mt056-${id}-pw`, name: 'MT056', workspaceName: 'MT056', workspaceSlug: `mt056-${id}` },
    });
    expect(res.statusCode).toBe(201);
    ws = res.json().workspace.id;
    cookie = String(res.headers['set-cookie'] || '').split(';')[0];
  });

  afterAll(async () => {
    if (ws) await prisma.workspace.deleteMany({ where: { id: ws } }).catch(() => undefined);
    if (app) await app.close();
    await prisma.$disconnect();
  });

  const get = () => app.inject({ method: 'GET', url: '/api/revenue/margin', headers: { cookie, 'x-workspace-id': ws } });

  it('reports UNKNOWN margin when cost is missing or unconfirmed', async () => {
    await withWorkspaceTransaction(ws, (tx: any) => tx.revenueEvent.create({
      data: { workspaceId: ws, source: 'CUSTOMER', amountCents: 10000, currency: 'EUR', status: 'CONFIRMED', externalId: `rev-${id}` },
    }));
    const before = await get();
    expect(before.statusCode).toBe(200);
    expect(before.json().margin.marginState).toBe('KNOWN'); // confirmed cost = 0
    expect(before.json().margin.marginCents).toBe(10000);

    await withWorkspaceTransaction(ws, (tx: any) => tx.costBucket.create({
      data: { workspaceId: ws, category: 'AI_API', amountCents: null, currency: 'EUR', status: 'CONFIRMED', externalId: `cost-unknown-${id}` },
    }));
    const after = await get();
    expect(after.json().margin.revenueConfirmedCents).toBe(10000);
    expect(after.json().margin.costConfirmedCents).toBeNull();
    expect(after.json().margin.marginCents).toBeNull();
    expect(after.json().margin.marginState).toBe('UNKNOWN');
    expect(after.json().margin.buckets[0].amountState).toBe('UNKNOWN');
  });

  it('keeps margin UNKNOWN while any confirmed cost is unknown', async () => {
    await withWorkspaceTransaction(ws, (tx: any) => tx.costBucket.create({
      data: { workspaceId: ws, category: 'RENDERING', amountCents: 2500, currency: 'EUR', status: 'CONFIRMED', externalId: `cost-known-${id}` },
    }));
    const res = await get();
    const margin = res.json().margin;
    expect(margin.costConfirmedCents).toBeNull();
    expect(margin.marginState).toBe('UNKNOWN');
  });

  it('calculates margin when all confirmed values are known', async () => {
    const signup = await app.inject({
      method: 'POST', url: '/api/auth/signup',
      payload: { email: `mt056b-${id}@example.test`, password: `Mt056-${id}-pw`, name: 'MT056B', workspaceName: 'MT056B', workspaceSlug: `mt056b-${id}` },
    });
    const wsB = signup.json().workspace.id as string;
    const cookieB = String(signup.headers['set-cookie'] || '').split(';')[0];
    await withWorkspaceTransaction(wsB, async (tx: any) => {
      await tx.revenueEvent.create({ data: { workspaceId: wsB, source: 'CUSTOMER', amountCents: 10000, currency: 'EUR', status: 'CONFIRMED', externalId: `rev-b-${id}` } });
      await tx.costBucket.create({ data: { workspaceId: wsB, category: 'RENDERING', amountCents: 2500, currency: 'EUR', status: 'CONFIRMED', externalId: `cost-b-${id}` } });
    });
    const res = await app.inject({ method: 'GET', url: '/api/revenue/margin', headers: { cookie: cookieB, 'x-workspace-id': wsB } });
    const margin = res.json().margin;
    expect(margin.costConfirmedCents).toBe(2500);
    expect(margin.marginCents).toBe(7500);
    expect(margin.marginState).toBe('KNOWN');
    await prisma.workspace.deleteMany({ where: { id: wsB } });
  });
});

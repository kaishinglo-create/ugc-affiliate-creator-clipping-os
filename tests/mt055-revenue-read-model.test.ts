import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';

/** MT-055: workspace-scoped cross-business revenue read model. */
describe('cross-business revenue read model', () => {
  let app: any;
  let wsA = '';
  let wsB = '';
  let cookieA = '';
  const ids = randomUUID().slice(0, 12);

  beforeAll(async () => {
    app = await buildServer();
    const signup = async (slug: string) => {
      const res = await app.inject({
        method: 'POST', url: '/api/auth/signup',
        payload: { email: `mt055-${slug}-${ids}@example.test`, password: `Mt055-${ids}-pw`, name: slug, workspaceName: slug, workspaceSlug: `mt055-${slug}-${ids}` },
      });
      expect(res.statusCode).toBe(201);
      return { workspaceId: res.json().workspace.id as string, cookie: String(res.headers['set-cookie'] || '').split(';')[0] };
    };
    const a = await signup('a');
    const b = await signup('b');
    wsA = a.workspaceId; wsB = b.workspaceId; cookieA = a.cookie;
  });

  afterAll(async () => {
    if (wsA || wsB) await prisma.workspace.deleteMany({ where: { id: { in: [wsA, wsB].filter(Boolean) } } }).catch(() => undefined);
    if (app) await app.close();
    await prisma.$disconnect();
  });

  const getModel = (workspaceId: string, cookie = cookieA) => app.inject({
    method: 'GET', url: '/api/revenue/read-model', headers: { cookie, 'x-workspace-id': workspaceId },
  });

  it('reports only real persisted revenue with UNKNOWN markers', async () => {
    await withWorkspaceTransaction(wsA, (tx: any) => tx.revenueEvent.create({
      data: { workspaceId: wsA, source: 'CUSTOMER', amountCents: 12500, currency: 'EUR', status: 'CONFIRMED', externalId: `cust-${ids}` },
    }));
    await withWorkspaceTransaction(wsA, (tx: any) => tx.revenueEvent.create({
      data: { workspaceId: wsA, source: 'CREATOR', amountCents: null, currency: null, status: 'PENDING', externalId: `creator-${ids}` },
    }));
    const res = await getModel(wsA);
    expect(res.statusCode).toBe(200);
    const model = res.json().readModel;
    expect(model.workspaceId).toBe(wsA);
    expect(model.dataAvailable).toBe(true);
    expect(model.unknownCount).toBe(1);
    expect(model.totalConfirmedCents).toBe(12500);
    const creator = model.sources.find((s: any) => s.source === 'CREATOR');
    expect(creator.amountCents).toBeNull();
    expect(creator.amountState).toBe('UNKNOWN');
    const customer = model.sources.find((s: any) => s.source === 'CUSTOMER');
    expect(customer.amountCents).toBe(12500);
    expect(customer.currency).toBe('EUR');
  });

  it('does not leak revenue across workspaces', async () => {
    const foreign = await withWorkspaceTransaction(wsB, (tx: any) => tx.revenueEvent.create({
      data: { workspaceId: wsB, source: 'CUSTOMER', amountCents: 999999, currency: 'EUR', status: 'CONFIRMED', externalId: `foreign-${ids}` },
    }));
    const own = await getModel(wsA);
    expect(JSON.stringify(own.json())).not.toContain(String((foreign as any).id));
    expect(own.json().readModel.totalConfirmedCents).toBe(12500);

    const cross = await getModel(wsB); // cookie belongs to workspace A
    expect(cross.statusCode).toBe(403);
    await withWorkspaceTransaction(wsB, (tx: any) => tx.revenueEvent.delete({ where: { id: (foreign as any).id } }));
  });

  it('returns empty but honest model for a workspace without revenue', async () => {
    const empty = await prisma.workspace.create({ data: { name: 'MT055 empty', slug: `mt055-empty-${ids}` } });
    // No membership for the cookie: direct service check instead of API.
    const { getCrossBusinessRevenue } = await import('../src/revenue-read-model.js');
    const model = await getCrossBusinessRevenue(empty.id);
    expect(model.dataAvailable).toBe(false);
    expect(model.sources).toEqual([]);
    expect(model.totalConfirmedCents).toBe(0);
    await prisma.workspace.delete({ where: { id: empty.id } });
  });
});

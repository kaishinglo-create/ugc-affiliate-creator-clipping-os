import 'dotenv/config';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma } from '../lib/db.js';

// B-002: per-entity contract + RBAC/workspace-negative verification for
// creator/brand/campaign/task/asset/experiment/insight APIs (src/index.ts:1100-1204).
// Existing business-hub/growth tests cover only happy-path creates.

const ENTITIES = [
  { path: '/api/creators', listKey: 'creators', marker: 'name', payload: (m: string) => ({ name: m }), invalid: {}, invalidStatus: 400 },
  { path: '/api/brands', listKey: 'brands', marker: 'name', payload: (m: string) => ({ name: m }), invalid: {}, invalidStatus: 400 },
  { path: '/api/campaigns', listKey: 'campaigns', marker: 'name', payload: (m: string) => ({ name: m }), invalid: {}, invalidStatus: 400 },
  { path: '/api/tasks', listKey: 'tasks', marker: 'title', payload: (m: string) => ({ title: m }), invalid: {}, invalidStatus: 400 },
  { path: '/api/experiments', listKey: 'experiments', marker: 'name', payload: (m: string) => ({ name: m }), invalid: {}, invalidStatus: 400 },
  { path: '/api/insights', listKey: 'insights', marker: 'title', payload: (m: string) => ({ title: m, body: 'b' }), invalid: {}, invalidStatus: 400 },
] as const;

describe('B-002 core entity contracts (workspace isolation)', () => {
  let app: any;
  let cookieA: string, cookieB: string, wsA: string, wsB: string;

  beforeAll(async () => {
    app = await buildServer();
    const mk = async (tag: string) => {
      const email = `b002-${tag}-${Date.now()}@x.com`;
      const slug = `b002-${tag}-${Date.now()}`;
      const r = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: tag, workspaceSlug: slug } });
      expect(r.statusCode).toBeLessThan(300);
      const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
      return { id: r.json().workspace.id, cookie: login.headers['set-cookie'] };
    };
    ({ id: wsA, cookie: cookieA } = await mk('a'));
    ({ id: wsB, cookie: cookieB } = await mk('b'));
  });
  afterAll(async () => { await app.close(); await prisma.$disconnect(); });

  for (const e of ENTITIES) {
    it(`${e.path}: unauthenticated GET rejected`, async () => {
      const res = await app.inject({ method: 'GET', url: e.path, headers: { 'x-workspace-id': wsA } });
      expect(res.statusCode).toBe(401);
    });

    it(`${e.path}: invalid payload rejected`, async () => {
      const res = await app.inject({ method: 'POST', url: e.path, headers: { cookie: cookieA, 'x-workspace-id': wsA }, payload: e.invalid });
      expect(res.statusCode).toBe(e.invalidStatus);
    });

    it(`${e.path}: foreign workspace member denied (403), own workspace sees own row only`, async () => {
      const marker = `b002-${e.listKey}-${Date.now()}`;
      const created = await app.inject({ method: 'POST', url: e.path, headers: { cookie: cookieA, 'x-workspace-id': wsA }, payload: e.payload(marker) });
      expect(created.statusCode).toBe(201);

      const foreign = await app.inject({ method: 'GET', url: e.path, headers: { cookie: cookieB, 'x-workspace-id': wsA } });
      expect(foreign.statusCode).toBe(403);

      const ownB = await app.inject({ method: 'GET', url: e.path, headers: { cookie: cookieB, 'x-workspace-id': wsB } });
      expect(ownB.statusCode).toBe(200);
      expect((ownB.json()[e.listKey] as any[]).some((row) => row[e.marker] === marker)).toBe(false);

      const ownA = await app.inject({ method: 'GET', url: e.path, headers: { cookie: cookieA, 'x-workspace-id': wsA } });
      expect(ownA.statusCode).toBe(200);
      expect((ownA.json()[e.listKey] as any[]).some((row) => row[e.marker] === marker)).toBe(true);
    });
  }

  it('/api/assets: unauthenticated GET rejected; foreign workspace denied', async () => {
    const unauth = await app.inject({ method: 'GET', url: '/api/assets', headers: { 'x-workspace-id': wsA } });
    expect(unauth.statusCode).toBe(401);
    const foreign = await app.inject({ method: 'GET', url: '/api/assets', headers: { cookie: cookieB, 'x-workspace-id': wsA } });
    expect(foreign.statusCode).toBe(403);
    const own = await app.inject({ method: 'GET', url: '/api/assets', headers: { cookie: cookieA, 'x-workspace-id': wsA } });
    expect(own.statusCode).toBe(200);
    expect(Array.isArray(own.json().assets)).toBe(true);
  });

  it('missing/invalid workspace id rejected', async () => {
    const missing = await app.inject({ method: 'GET', url: '/api/creators', headers: { cookie: cookieA } });
    expect(missing.statusCode).toBe(400);
    const invalid = await app.inject({ method: 'GET', url: '/api/creators', headers: { cookie: cookieA, 'x-workspace-id': 'bad id!' } });
    expect(invalid.statusCode).toBe(400);
  });
});

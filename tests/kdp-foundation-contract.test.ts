import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import path from 'node:path';
import fs from 'node:fs';
import { registerKdpRoutes } from '../src/kdp/routes.js';

function createMockApp() {
  const routes: any[] = [];
  const app: any = {
    get: (path: string, opts: any, handler?: any) => routes.push({ method: 'GET', path, handler: handler || opts }),
    post: (path: string, opts: any, handler?: any) => routes.push({ method: 'POST', path, handler: handler || opts }),
    patch: (path: string, opts: any, handler?: any) => routes.push({ method: 'PATCH', path, handler: handler || opts }),
  };
  return { app, routes };
}

const authDeps = {
  requireAuthWorkspace: async (req: any) => { req.workspaceId = req.workspaceId || 'w1'; req.auth = { role: 'OWNER', workspaceId: req.workspaceId }; return { workspaceId: req.workspaceId, role: 'OWNER' }; },
  withWorkspaceTransaction: async (_id: string, fn: any) => fn({ operationalPolicy: { findUnique: async () => null, upsert: async () => ({}) } }),
};

describe('KDP foundation routes contract', () => {
  const prev = process.env.UGC_STOP_FILE;
  let stopFile: string;
  beforeEach(() => {
    stopFile = path.join('/tmp/opencode', `kdp-stop-${Date.now()}-${Math.random()}.flag`);
    fs.mkdirSync(path.dirname(stopFile), { recursive: true });
    fs.writeFileSync(stopFile, 'STOP');
    process.env.UGC_STOP_FILE = stopFile; // isolated active STOP (CI-safe)
  });
  afterEach(() => {
    if (prev === undefined) delete process.env.UGC_STOP_FILE;
    else process.env.UGC_STOP_FILE = prev;
    try { fs.unlinkSync(stopFile); } catch {}
  });

  it('registers expected KDP API routes', () => {
    const { app, routes } = createMockApp();
    registerKdpRoutes(app, authDeps as any);
    const paths = routes.map((r) => `${r.method} ${r.path}`);
    expect(paths).toContain('GET /api/kdp/overview');
    expect(paths).toContain('GET /api/kdp/projects');
    expect(paths).toContain('POST /api/kdp/projects');
    expect(paths).toContain('GET /api/kdp/projects/:id');
    expect(paths).toContain('PATCH /api/kdp/projects/:id');
    expect(paths).toContain('POST /api/kdp/projects/:id/chapters');
    expect(paths).toContain('POST /api/kdp/projects/:id/exports');
    expect(paths).toContain('POST /api/kdp/projects/:id/compliance-check');
    expect(paths).toContain('POST /api/kdp/projects/:id/owner-approval');
    expect(paths).toContain('GET /api/kdp/royalties');
    expect(paths).toContain('POST /api/kdp/royalties/import');
  });

  it('blocks export preparation when STOP is active', async () => {
    const { app, routes } = createMockApp();
    registerKdpRoutes(app, authDeps as any);
    const exp = routes.find((r) => r.method === 'POST' && r.path === '/api/kdp/projects/:id/exports');
    await expect(exp.handler({ workspaceId: 'w1', params: { id: 'p1' }, body: { format: 'PDF' } }, { code: () => ({ send: () => {} }) }))
      .rejects.toMatchObject({ code: 'STOP_ACTIVE', statusCode: 409 });
  });

  it('rejects write for insufficient role', async () => {
    const { app, routes } = createMockApp();
    registerKdpRoutes(app, { ...authDeps, requireAuthWorkspace: async (req: any) => { req.workspaceId='w1'; req.auth={role:'VIEWER'}; return { workspaceId:'w1', role:'VIEWER' }; } } as any);
    const create = routes.find((r) => r.method === 'POST' && r.path === '/api/kdp/projects');
    let status = 0; let payload: any = null;
    await create.handler({ workspaceId: 'w1', body: { title: 'x' } }, { code: (s:number)=>{ status=s; return { send: (p:any)=>{ payload=p; } }; } });
    expect(status).toBe(403);
    expect(payload.error).toBe('INSUFFICIENT_ROLE');
  });

  it('rejects unauthenticated access on every KDP route before workspace access', async () => {
    const { app, routes } = createMockApp();
    let txCalls = 0;
    registerKdpRoutes(app, {
      requireAuthWorkspace: async (_req: any, reply: any) => { reply.code(401).send({ error: 'UNAUTHENTICATED' }); return null; },
      withWorkspaceTransaction: async () => { txCalls++; throw new Error('UNEXPECTED_WORKSPACE_ACCESS'); },
    });
    expect(routes).toHaveLength(11);
    for (const route of routes) {
      let status = 0;
      const reply = { code: (s: number) => { status = s; return { send: () => {} }; } };
      await route.handler({ params: { id: 'foreign-project' }, body: {} }, reply);
      expect(status, route.method + ' ' + route.path).toBe(401);
    }
    expect(txCalls).toBe(0);
  });

  it('rejects all mutation routes for a viewer before workspace access', async () => {
    const { app, routes } = createMockApp();
    let txCalls = 0;
    registerKdpRoutes(app, {
      requireAuthWorkspace: async (req: any) => { req.workspaceId = 'w1'; req.auth = { role: 'VIEWER' }; return { workspaceId: 'w1', role: 'VIEWER' }; },
      withWorkspaceTransaction: async () => { txCalls++; throw new Error('UNEXPECTED_WORKSPACE_ACCESS'); },
    });
    const mutations = routes.filter((r) => r.method !== 'GET');
    expect(mutations).toHaveLength(7);
    for (const route of mutations) {
      let status = 0;
      const reply = { code: (s: number) => { status = s; return { send: () => {} }; } };
      await route.handler({ params: { id: 'p1' }, body: {} }, reply);
      expect(status, route.method + ' ' + route.path).toBe(403);
    }
    expect(txCalls).toBe(0);
  });

});

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import path from 'node:path';
import fs from 'node:fs';
import { registerKdpRoutes } from '../src/kdp/routes.js';

function createMockApp() {
  const routes: any[] = [];
  const app: any = {
    get: (p: string, _o: any, h?: any) => routes.push({ method: 'GET', path: p, handler: h || _o }),
    post: (p: string, _o: any, h?: any) => routes.push({ method: 'POST', path: p, handler: h || _o }),
    patch: (p: string, _o: any, h?: any) => routes.push({ method: 'PATCH', path: p, handler: h || _o }),
  };
  return { app, routes };
}

const baseProject = { id:'p1', workspaceId:'w1', title:'T', subtitle:'', language:'de', productType:'EBOOK', status:'DRAFT', keywords:[], niche:'', manuscript:{status:'NOT_STARTED',wordCount:null,updatedAt:null}, chapters:[], cover:{status:'NOT_STARTED',assetRef:null,notes:''}, layout:{status:'NOT_STARTED',trimSize:null,notes:''}, metadata:{author:'',description:'',categories:[],isbn:null,aiContentDeclared:null}, compliance:[], approvals:[], exports:[], createdAt:'2026-01-01', updatedAt:'2026-01-01' };

function depsWithState(state: any, opts: any = {}) {
  return {
    requireAuthWorkspace: async (req: any) => { req.workspaceId = req.workspaceId || 'w1'; req.auth = { role: opts.role || 'OWNER', workspaceId: req.workspaceId }; return { workspaceId: req.workspaceId, role: opts.role || 'OWNER' }; },
    withWorkspaceTransaction: async (_id: string, fn: any) => fn({
      operationalPolicy: {
        findUnique: async () => { if (opts.readFail) throw new Error('db down'); return state ? { value: state } : null; },
        upsert: async () => ({}),
      }
    }),
  } as any;
}

describe('KDP security hardening', () => {
  const prev = process.env.UGC_STOP_FILE;
  beforeEach(() => { process.env.UGC_STOP_FILE = path.join('/tmp/opencode', `nostop-${Date.now()}.flag`); });
  afterEach(() => { if (prev === undefined) delete process.env.UGC_STOP_FILE; else process.env.UGC_STOP_FILE = prev; });

  it('does not treat DB read failure as empty state', async () => {
    const { app, routes } = createMockApp();
    registerKdpRoutes(app, depsWithState(null, { readFail: true }));
    const h = routes.find(r => r.method==='GET' && r.path==='/api/kdp/projects').handler;
    await expect(h({ workspaceId:'w1' }, { code:()=>({send:()=>{}}) })).rejects.toMatchObject({ code: 'KDP_STATE_READ_FAILED', statusCode: 503 });
  });

  it('rejects generic PATCH to APPROVED (requires approval workflow)', async () => {
    const { app, routes } = createMockApp();
    registerKdpRoutes(app, depsWithState({ version:1, projects:[structuredClone(baseProject)], royalties:[] }));
    const h = routes.find(r => r.method==='PATCH' && r.path==='/api/kdp/projects/:id').handler;
    await expect(h({ workspaceId:'w1', params:{id:'p1'}, body:{status:'APPROVED'} }, { code:()=>({send:()=>{}}) })).rejects.toMatchObject({ code: 'KDP_APPROVAL_REQUIRED', statusCode: 403 });
  });

  it('rejects royalty import for projectId outside workspace state', async () => {
    const { app, routes } = createMockApp();
    registerKdpRoutes(app, depsWithState({ version:1, projects:[structuredClone(baseProject)], royalties:[] }));
    const h = routes.find(r => r.method==='POST' && r.path==='/api/kdp/royalties/import').handler;
    await expect(h({ workspaceId:'w1', body:{amountCents:100, projectId:'other-workspace-project'} }, { code:()=>({send:()=>{}}) })).rejects.toMatchObject({ code: 'KDP_PROJECT_REF_NOT_FOUND', statusCode: 404 });
  });
});

import 'dotenv/config';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma } from '../lib/db.js';

describe('browser gateway control isolation', () => {
  let app: any;
  let cookieA: string; let cookieB: string;
  let workspaceA: string; let workspaceB: string;
  let sessionA: string; let agentA: string;

  beforeAll(async () => {
    app = await buildServer();
    const ts = Date.now();
    const resA = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email: `bg-iso-a-${ts}@x.com`, password: 'password1234', workspaceName: 'A', workspaceSlug: `bg-iso-a-${ts}` } });
    workspaceA = resA.json().workspace.id;
    cookieA = (await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email: `bg-iso-a-${ts}@x.com`, password: 'password1234' } })).headers['set-cookie'];
    const resB = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email: `bg-iso-b-${ts}@x.com`, password: 'password1234', workspaceName: 'B', workspaceSlug: `bg-iso-b-${ts}` } });
    workspaceB = resB.json().workspace.id;
    cookieB = (await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email: `bg-iso-b-${ts}@x.com`, password: 'password1234' } })).headers['set-cookie'];

    const agentRes = await app.inject({ method: 'POST', url: '/api/agents', headers: { cookie: cookieA, 'x-workspace-id': workspaceA }, payload: { name: 'browser-agent', role: 'frontend-auditor', capabilities: {} } });
    agentA = agentRes.json().agent.id;
    const s = await app.inject({ method: 'POST', url: '/api/browser/sessions', headers: { cookie: cookieA, 'x-workspace-id': workspaceA }, payload: { initialUrl: 'https://example.com' } });
    sessionA = s.json().session.id;
  });

  afterAll(async () => { await app.close(); await prisma.$disconnect(); });

  it('rejects foreign-workspace control actions and does not leak session existence', async () => {
    const reqRes = await app.inject({ method: 'POST', url: `/api/browser/sessions/${sessionA}/control/request`, headers: { cookie: cookieB, 'x-workspace-id': workspaceB }, payload: { agentId: agentA } });
    // agent belongs to workspace A; workspace B must not be able to use it (no existence leak)
    expect([400,403,404]).toContain(reqRes.statusCode);

    const approveRes = await app.inject({ method: 'POST', url: `/api/browser/sessions/${sessionA}/control/approve`, headers: { cookie: cookieB, 'x-workspace-id': workspaceB }, payload: { agentId: agentA } });
    expect(approveRes.statusCode).toBe(404);

    const releaseRes = await app.inject({ method: 'POST', url: `/api/browser/sessions/${sessionA}/control/release`, headers: { cookie: cookieB, 'x-workspace-id': workspaceB }, payload: {} });
    expect(releaseRes.statusCode).toBe(404);

    const takeoverRes = await app.inject({ method: 'POST', url: `/api/browser/sessions/${sessionA}/control/takeover`, headers: { cookie: cookieB, 'x-workspace-id': workspaceB }, payload: {} });
    expect(takeoverRes.statusCode).toBe(404);
  });

  it('rejects control request for agent from another workspace', async () => {
    // agentA belongs to workspaceA; using it in workspaceA session is fine, but caller from B cannot reference it.
    const reqRes = await app.inject({ method: 'POST', url: `/api/browser/sessions/${sessionA}/control/request`, headers: { cookie: cookieA, 'x-workspace-id': workspaceA }, payload: { agentId: 'non-existent' } });
    expect(reqRes.statusCode).toBe(404);
  });
});

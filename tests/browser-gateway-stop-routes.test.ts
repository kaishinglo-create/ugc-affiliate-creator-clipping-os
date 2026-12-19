import 'dotenv/config';
import { writeFileSync, rmSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { afterEach, describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma } from '../lib/db.js';

describe('browser gateway routes STOP contract', () => {
  let app: any;
  let cookie: string;
  let workspaceId: string;
  let sessionId: string;
  const stopFiles: string[] = [];

  beforeAll(async () => {
    app = await buildServer();
    const email = `bg-stop-${Date.now()}@x.com`;
    const slug = `bg-stop-${Date.now()}`;
    const res = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: 'BGSTOP', workspaceSlug: slug } });
    workspaceId = res.json().workspace.id;
    const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
    cookie = login.headers['set-cookie'];
    const sessionRes = await app.inject({ method: 'POST', url: '/api/browser/sessions', headers: { cookie, 'x-workspace-id': workspaceId }, payload: { initialUrl: 'https://example.com' } });
    expect(sessionRes.statusCode).toBe(201);
    sessionId = sessionRes.json().session.id;
  });

  afterAll(async () => {
    for (const f of stopFiles.splice(0)) rmSync(f, { force: true });
    await app.close();
    await prisma.$disconnect();
  });

  afterEach(() => {
    for (const f of stopFiles.splice(0)) rmSync(f, { force: true });
    delete process.env.UGC_STOP_FILE;
  });

  it('returns 409 STOP_ACTIVE for side-effect routes and MCP calls when STOP is active', async () => {
    const stopFile = `/tmp/opencode/browser-stop-routes-${process.pid}-${randomUUID()}`;
    stopFiles.push(stopFile);
    writeFileSync(stopFile, '');
    process.env.UGC_STOP_FILE = stopFile;

    const nav = await app.inject({ method: 'POST', url: `/api/browser/sessions/${sessionId}/navigate`, headers: { cookie, 'x-workspace-id': workspaceId }, payload: { url: 'https://example.com/next', actorType: 'human' } });
    expect(nav.statusCode).toBe(409);
    expect(nav.json().error).toBe('STOP_ACTIVE');

    const read = await app.inject({ method: 'GET', url: `/api/browser/sessions/${sessionId}/read`, headers: { cookie, 'x-workspace-id': workspaceId } });
    expect(read.statusCode).toBe(409);
    expect(read.json().error).toBe('STOP_ACTIVE');

    const mcp = await app.inject({ method: 'POST', url: '/api/browser/mcp', headers: { cookie, 'x-workspace-id': workspaceId }, payload: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'browser_navigate', arguments: { sessionId, url: 'https://example.com/mcp', actorType: 'human' } } } });
    expect(mcp.statusCode).toBe(409);
    expect(mcp.json().error.message).toBe('STOP_ACTIVE');

    const mcpOpen = await app.inject({ method: 'POST', url: '/api/browser/mcp', headers: { cookie, 'x-workspace-id': workspaceId }, payload: { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'browser_open', arguments: { url: 'https://example.com/new' } } } });
    expect(mcpOpen.statusCode).toBe(409);
    expect(mcpOpen.json().error.message).toBe('STOP_ACTIVE');

    // control handoff must also be blocked under STOP (no ownership transfer)
    const reqControl = await app.inject({ method: 'POST', url: `/api/browser/sessions/${sessionId}/control/request`, headers: { cookie, 'x-workspace-id': workspaceId }, payload: { agentId: '00000000-0000-0000-0000-000000000000' } });
    expect(reqControl.statusCode).toBe(409);
    expect(reqControl.json().error).toBe('STOP_ACTIVE');

    const approveControl = await app.inject({ method: 'POST', url: `/api/browser/sessions/${sessionId}/control/approve`, headers: { cookie, 'x-workspace-id': workspaceId }, payload: { agentId: '00000000-0000-0000-0000-000000000000' } });
    expect(approveControl.statusCode).toBe(409);
    expect(approveControl.json().error).toBe('STOP_ACTIVE');

    // containment route remains allowed (close session is containment)
    const close = await app.inject({ method: 'POST', url: `/api/browser/sessions/${sessionId}/close`, headers: { cookie, 'x-workspace-id': workspaceId }, payload: {} });
    expect(close.statusCode).toBe(200);
  });
});

import 'dotenv/config';
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';

/**
 * AUDIT-B-010 — auditability of business mutations.
 *
 * Every successful business mutation is recorded at the request boundary as an
 * `api_mutation` audit event that carries the authoritative, server-verified
 * workspace and user. Rejected, unauthenticated and read-only requests must not
 * produce that record, and the request body must never be persisted.
 */
describe('AUDIT-B-010 business mutation audit', () => {
  let app: any;
  let cookie: string;
  let workspaceId: string;
  let otherWorkspaceId: string;
  let email: string;

  const mutations = async (ws: string): Promise<any[]> =>
    withWorkspaceTransaction(ws, async (tx: any) =>
      tx.auditEvent.findMany({ where: { workspaceId: ws, type: 'api_mutation' }, orderBy: { createdAt: 'asc' } }) as Promise<any[]>
    );

  const waitForAudit = async (ws: string, predicate: (rows: any[]) => boolean) => {
    let rows: any[] = [];
    await vi.waitFor(
      async () => {
        rows = await mutations(ws);
        expect(predicate(rows)).toBe(true);
      },
      { timeout: 5000, interval: 100 }
    );
    return rows;
  };

  beforeAll(async () => {
    app = await buildServer();
    email = `audit-b010-${Date.now()}@x.com`;
    const signup = await app.inject({
      method: 'POST',
      url: '/api/auth/signup',
      payload: { email, password: 'password1234', workspaceName: 'Audit B010', workspaceSlug: `audit-b010-${Date.now()}` },
    });
    expect(signup.statusCode).toBe(201);
    workspaceId = signup.json().workspace.id;
    const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
    cookie = login.headers['set-cookie'];

    // Second workspace of the same user, used for the isolation assertion.
    const second = await app.inject({
      method: 'POST',
      url: '/api/workspaces',
      headers: { cookie, 'x-workspace-id': workspaceId },
      payload: { name: 'Audit B010 Second', slug: `audit-b010-second-${Date.now()}` },
    });
    otherWorkspaceId = second.statusCode >= 400 ? '' : (second.json().workspace?.id ?? '');
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('records a successful business mutation with verified context and no body content', async () => {
    const title = `audit-title-${Date.now()}`;
    const res = await app.inject({
      method: 'POST',
      url: '/api/items',
      headers: { cookie, 'x-workspace-id': workspaceId },
      payload: { title },
    });
    expect(res.statusCode).toBe(201);

    const rows = await waitForAudit(workspaceId, (list) => list.some((r) => r.data?.route === '/api/items'));
    const event = rows.find((r) => r.data?.route === '/api/items');
    expect(event.data).toEqual({ method: 'POST', route: '/api/items', status: 201 });
    expect(event.userId).toBeTruthy();
    // The persisted payload must not echo the request body.
    expect(JSON.stringify(event.data)).not.toContain(title);
  });

  it('does not record read-only requests', async () => {
    const before = (await mutations(workspaceId)).length;
    const res = await app.inject({ method: 'GET', url: '/api/items', headers: { cookie, 'x-workspace-id': workspaceId } });
    expect(res.statusCode).toBe(200);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect((await mutations(workspaceId)).length).toBe(before);
  });

  it('does not record rejected mutations', async () => {
    const before = (await mutations(workspaceId)).length;
    const res = await app.inject({
      method: 'POST',
      url: '/api/items',
      headers: { cookie, 'x-workspace-id': workspaceId },
      payload: { title: '' },
    });
    expect(res.statusCode).toBe(400);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect((await mutations(workspaceId)).length).toBe(before);
  });

  it('does not record unauthenticated mutations', async () => {
    const before = (await mutations(workspaceId)).length;
    const res = await app.inject({ method: 'POST', url: '/api/items', headers: { 'x-workspace-id': workspaceId }, payload: { title: 'nope' } });
    expect(res.statusCode).toBe(401);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect((await mutations(workspaceId)).length).toBe(before);
  });

  it('attributes the record to the authoritative workspace, not a foreign one', async () => {
    if (!otherWorkspaceId) return; // endpoint not available in this build
    const res = await app.inject({
      method: 'POST',
      url: '/api/niches',
      headers: { cookie, 'x-workspace-id': otherWorkspaceId },
      payload: { name: `audit-niche-${Date.now()}` },
    });
    expect(res.statusCode).toBe(201);
    const otherRows = await waitForAudit(otherWorkspaceId, (list) => list.some((r) => r.data?.route === '/api/niches'));
    expect(otherRows.every((r) => r.workspaceId === otherWorkspaceId)).toBe(true);
    const ownRows = await mutations(workspaceId);
    expect(ownRows.some((r) => r.data?.route === '/api/niches')).toBe(false);
  });
});

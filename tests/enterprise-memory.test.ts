import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { getMemory, memoryScopeForRole, memoryVisible, purgeExpiredMemory, queryMemory, retentionReport, supersedeMemory } from '../src/enterprise-memory.js';

const workspaceIds: string[] = [];
let app: any;

beforeAll(async () => {
  app = await buildServer();
});

afterAll(async () => {
  if (app) await app.close();
  await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  await prisma.$disconnect();
});

async function workspace() {
  const suffix = randomUUID().slice(0, 8);
  const email = `phase-l4-${suffix}@example.com`;
  const signup = await app.inject({
    method: 'POST', url: '/api/auth/signup',
    payload: { email, password: 'password1234', workspaceName: `Phase L4 ${suffix}`, workspaceSlug: `phase-l4-${suffix}` },
  });
  expect(signup.statusCode).toBe(201);
  const workspaceId = signup.json().workspace.id as string;
  workspaceIds.push(workspaceId);
  const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
  expect(login.statusCode).toBe(200);
  return { workspaceId, headers: { cookie: login.headers['set-cookie'], 'x-workspace-id': workspaceId } };
}

const memoryBody = (key: string, overrides: any = {}) => ({
  key,
  content: { decision: 'prefer ranked highlights', confidence: 0.8 },
  sourceType: 'stored_rows',
  sourceId: 'row-1',
  provenance: { source: 'creative.rank_clips', evidence: ['skill-evaluation:passed'] },
  visibility: 'workspace',
  allowedDepartments: [],
  sensitivity: 'internal',
  ...overrides,
});

describe('Phase L.4 enterprise memory', () => {
  it('records, queries and audits workspace memory with mandatory provenance', async () => {
    const { workspaceId, headers } = await workspace();
    const created = await app.inject({ method: 'POST', url: '/api/memory', headers, payload: memoryBody('market-note') });
    expect(created.statusCode).toBe(201);
    const id = created.json().memory.id as string;

    const list = await app.inject({ method: 'GET', url: '/api/memory', headers });
    expect(list.statusCode).toBe(200);
    expect(list.json().memories.map((m: any) => m.id)).toContain(id);
    expect(list.json().source).toBe('stored_rows');

    const read = await app.inject({ method: 'GET', url: `/api/memory/${id}`, headers });
    expect(read.statusCode).toBe(200);
    expect(read.json().memory.provenance.source).toBe('creative.rank_clips');

    const audit = await withWorkspaceTransaction(workspaceId, (tx: any) =>
      tx.auditEvent.count({
        where: { workspaceId, type: { in: ['memory_recorded', 'memory_queried', 'memory_read'] } },
      }));
    expect(audit).toBeGreaterThanOrEqual(3);
  });

  it('rejects duplicate keys, missing provenance, secrets and past retention', async () => {
    const { headers } = await workspace();
    const first = await app.inject({ method: 'POST', url: '/api/memory', headers, payload: memoryBody('strict-note') });
    expect(first.statusCode).toBe(201);

    const duplicate = await app.inject({ method: 'POST', url: '/api/memory', headers, payload: memoryBody('strict-note') });
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json().error).toBe('DUPLICATE_MEMORY_KEY');

    const noProvenance = await app.inject({
      method: 'POST', url: '/api/memory', headers,
      payload: { ...memoryBody('no-provenance'), provenance: {} },
    });
    expect(noProvenance.statusCode).toBe(400);
    expect(noProvenance.json().error).toBe('INVALID_MEMORY_INPUT');

    const secrets = await app.inject({
      method: 'POST', url: '/api/memory', headers,
      payload: { ...memoryBody('secret-note'), content: { apiKey: 'nope' } },
    });
    expect(secrets.statusCode).toBe(400);
    expect(secrets.json().error).toBe('CONTENT_SECRETS_FORBIDDEN');

    const past = await app.inject({
      method: 'POST', url: '/api/memory', headers,
      payload: { ...memoryBody('past-note'), retentionUntil: new Date(Date.now() - 60_000).toISOString() },
    });
    expect(past.statusCode).toBe(400);
  });

  it('derives ACL from authenticated role, never from a query parameter', async () => {
    const { workspaceId, headers } = await workspace();
    const created = await app.inject({
      method: 'POST', url: '/api/memory', headers,
      payload: memoryBody('creative-note', { visibility: 'department', allowedDepartments: ['creative'] }),
    });
    expect(created.statusCode).toBe(201);
    const id = created.json().memory.id as string;

    // The library enforces department visibility for runtime consumers.
    const creative = await queryMemory(workspaceId, { departmentKey: 'creative' });
    const analytics = await queryMemory(workspaceId, { departmentKey: 'analytics' });
    const unscoped = await queryMemory(workspaceId, { departmentKey: null });
    expect(creative.map((m: any) => m.id)).toContain(id);
    expect(analytics.map((m: any) => m.id)).not.toContain(id);
    expect(unscoped.map((m: any) => m.id)).not.toContain(id);

    // An operator sees all departments, and a client-supplied departmentKey is
    // ignored by the API (it cannot widen or narrow the authenticated scope).
    expect(memoryScopeForRole('OWNER')).toMatchObject({ allDepartments: true });
    const operatorList = await app.inject({ method: 'GET', url: '/api/memory?departmentKey=analytics', headers });
    expect(operatorList.json().memories.map((m: any) => m.id)).toContain(id);

    // A MEMBER cannot self-declare a department to read the protected row.
    const memberEmail = `member-${randomUUID()}@example.com`;
    const signup = await app.inject({ method: 'POST', url: '/api/auth/signup',
      payload: { email: memberEmail, password: 'password1234', workspaceName: 'Member', workspaceSlug: `member-${randomUUID()}` } });
    const memberId = signup.json().workspace.id as string;
    workspaceIds.push(memberId);
    const user = await prisma.user.findUnique({ where: { email: memberEmail } });
    await prisma.membership.create({ data: { userId: String(user?.id), workspaceId, role: 'MEMBER' } });
    const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email: memberEmail, password: 'password1234' } });
    const memberHeaders = { cookie: login.headers['set-cookie'], 'x-workspace-id': workspaceId };
    expect(memoryScopeForRole('MEMBER')).toMatchObject({ allDepartments: false, departmentKey: null });
    const memberList = await app.inject({ method: 'GET', url: '/api/memory?departmentKey=creative', headers: memberHeaders });
    expect(memberList.json().memories.map((m: any) => m.id)).not.toContain(id);
    const denied = await app.inject({ method: 'GET', url: `/api/memory/${id}?departmentKey=creative`, headers: memberHeaders });
    expect(denied.statusCode).toBe(404);

    expect(memoryVisible({ visibility: 'department', allowedDepartments: ['creative'] }, 'creative')).toBe(true);
    expect(memoryVisible({ visibility: 'department', allowedDepartments: ['creative'] }, null)).toBe(false);
  });

  it('fails closed when a supersession falls outside the department scope', async () => {
    const { workspaceId, headers } = await workspace();
    const created = await app.inject({
      method: 'POST', url: '/api/memory', headers,
      payload: memoryBody('dept-note', { visibility: 'department', allowedDepartments: ['creative'] }),
    });
    expect(created.statusCode).toBe(201);
    const id = created.json().memory.id as string;

    // An unscoped caller and a non-matching department never see the row, so
    // they cannot replace it with their own content.
    expect(await supersedeMemory(workspaceId, id, memoryBody('dept-note-v2'), 'operator', null, false)).toBeNull();
    expect(await supersedeMemory(workspaceId, id, memoryBody('dept-note-v2'), 'operator', 'analytics', false)).toBeNull();

    // The owning department scope does.
    const scoped = await supersedeMemory(workspaceId, id, memoryBody('dept-note-v2'), 'operator', 'creative', false);
    expect(scoped?.key).toBe('dept-note-v2');

    const list = await app.inject({ method: 'GET', url: '/api/memory', headers });
    expect(list.json().memories.map((m: any) => m.key)).toContain('dept-note-v2');
  });

  it('blocks cross-workspace reads and supports audited supersession', async () => {
    const owner = await workspace();
    const outsider = await workspace();
    const created = await app.inject({ method: 'POST', url: '/api/memory', headers: owner.headers, payload: memoryBody('owned-note') });
    expect(created.statusCode).toBe(201);
    const id = created.json().memory.id as string;

    expect(await getMemory(outsider.workspaceId, id, 'creative')).toBeNull();
    const nonMember = await app.inject({
      method: 'GET', url: `/api/memory/${id}`,
      headers: { ...outsider.headers, 'x-workspace-id': owner.workspaceId },
    });
    expect(nonMember.statusCode).toBe(403);

    const supersede = await app.inject({
      method: 'POST', url: `/api/memory/${id}/supersede`, headers: owner.headers,
      payload: memoryBody('owned-note-v2'),
    });
    expect(supersede.statusCode).toBe(200);
    const old: any = await withWorkspaceTransaction(owner.workspaceId, (tx: any) =>
      tx.enterpriseMemory.findUnique({ where: { id } }));
    expect(old.supersededById).toBe(supersede.json().memory.id);

    const active = await app.inject({ method: 'GET', url: '/api/memory', headers: owner.headers });
    expect(active.json().memories.map((m: any) => m.id)).not.toContain(id);
    const all = await app.inject({ method: 'GET', url: '/api/memory?includeSuperseded=1', headers: owner.headers });
    expect(all.json().memories.map((m: any) => m.id)).toContain(id);
  });

  it('reports retention and purges only expired rows through an audited path', async () => {
    const { workspaceId, headers } = await workspace();
    const future = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const created = await app.inject({
      method: 'POST', url: '/api/memory', headers,
      payload: memoryBody('expiring-note', { retentionUntil: future }),
    });
    expect(created.statusCode).toBe(201);

    const report = await app.inject({ method: 'GET', url: '/api/memory/retention', headers });
    expect(report.json().retention.withRetention).toBe(1);
    expect(report.json().retention.expired).toBe(0);
    expect((await retentionReport(workspaceId)).total).toBe(1);

    const removed = await purgeExpiredMemory(workspaceId, new Date(Date.now() + 2 * 60 * 60 * 1000), 'test-operator');
    expect(removed).toBe(1);
    expect((await retentionReport(workspaceId)).total).toBe(0);
  });
});

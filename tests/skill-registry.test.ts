import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { getSkill, listSkills } from '../src/skill-registry.js';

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

async function workspace(role: 'OWNER' | 'MEMBER' = 'OWNER') {
  const suffix = randomUUID().slice(0, 8);
  const email = `phase-l-${suffix}@example.com`;
  const signup = await app.inject({
    method: 'POST', url: '/api/auth/signup',
    payload: { email, password: 'password1234', workspaceName: `Phase L ${suffix}`, workspaceSlug: `phase-l-${suffix}` },
  });
  expect(signup.statusCode).toBe(201);
  const workspaceId = signup.json().workspace.id as string;
  workspaceIds.push(workspaceId);
  if (role !== 'OWNER') {
    await prisma.membership.update({
      where: { userId_workspaceId: { userId: signup.json().user.id, workspaceId } },
      data: { role },
    });
  }
  const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
  expect(login.statusCode).toBe(200);
  return {
    workspaceId,
    headers: { cookie: login.headers['set-cookie'], 'x-workspace-id': workspaceId },
  };
}

const validSkill = (key = 'clip-ranker') => ({
  key,
  name: 'Clip ranker',
  description: 'Ranks highlight windows from stored metadata',
  capability: 'creative.rank_clips',
  definition: { inputs: ['highlights'], output: 'ranked_list', maxWindows: 12 },
});

describe('Phase L.1 skill registry', () => {
  it('creates, lists, reads and updates a skill in the owning workspace', async () => {
    const { workspaceId, headers } = await workspace();
    const created = await app.inject({ method: 'POST', url: '/api/skills', headers, payload: validSkill() });
    expect(created.statusCode).toBe(201);
    expect(created.json().skill.key).toBe('clip-ranker');
    const id = created.json().skill.id as string;

    const listed = await app.inject({ method: 'GET', url: '/api/skills', headers });
    expect(listed.statusCode).toBe(200);
    expect(listed.json().skills.map((s: any) => s.id)).toContain(id);

    const read = await app.inject({ method: 'GET', url: `/api/skills/${id}`, headers });
    expect(read.statusCode).toBe(200);
    expect(read.json().skill.definition.maxWindows).toBe(12);

    const patched = await app.inject({
      method: 'PATCH', url: `/api/skills/${id}`, headers,
      payload: { enabled: false, name: 'Clip ranker v2' },
    });
    expect(patched.statusCode).toBe(200);
    expect(patched.json().skill.enabled).toBe(false);
    expect(patched.json().skill.name).toBe('Clip ranker v2');

    const audit = await withWorkspaceTransaction(workspaceId, (tx: any) =>
      tx.auditEvent.count({ where: { workspaceId, type: { in: ['skill_created', 'skill_updated'] } } }));
    expect(audit).toBe(2);
  });

  it('rejects duplicate keys, invalid keys and secret-like definitions', async () => {
    const { headers } = await workspace();
    const first = await app.inject({ method: 'POST', url: '/api/skills', headers, payload: validSkill() });
    expect(first.statusCode).toBe(201);

    const duplicate = await app.inject({ method: 'POST', url: '/api/skills', headers, payload: validSkill() });
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json().error).toBe('DUPLICATE_SKILL_KEY');

    const badKey = await app.inject({ method: 'POST', url: '/api/skills', headers, payload: validSkill('BAD KEY!') });
    expect(badKey.statusCode).toBe(400);
    expect(badKey.json().error).toBe('INVALID_SKILL_INPUT');

    const secrets = await app.inject({
      method: 'POST', url: '/api/skills', headers,
      payload: { ...validSkill('secret-skill'), definition: { apiKey: 'do-not-store' } },
    });
    expect(secrets.statusCode).toBe(400);
    expect(secrets.json().error).toBe('DEFINITION_SECRETS_FORBIDDEN');
  });

  it('enforces membership, operator role and workspace isolation', async () => {
    const owner = await workspace();
    const member = await workspace('MEMBER');
    const created = await app.inject({ method: 'POST', url: '/api/skills', headers: owner.headers, payload: validSkill() });
    expect(created.statusCode).toBe(201);
    const id = created.json().skill.id as string;

    const memberWrite = await app.inject({
      method: 'POST', url: '/api/skills', headers: member.headers, payload: validSkill('member-skill'),
    });
    expect(memberWrite.statusCode).toBe(403);
    expect(memberWrite.json().error).toBe('INSUFFICIENT_ROLE');

    const nonMember = await app.inject({
      method: 'GET', url: `/api/skills/${id}`,
      headers: { ...member.headers, 'x-workspace-id': owner.workspaceId },
    });
    expect(nonMember.statusCode).toBe(403);

    // Direct service calls are workspace-bound; RLS prevents reading a row
    // created in another workspace even with a syntactically valid ID.
    expect(await getSkill(member.workspaceId, id)).toBeNull();
    expect((await listSkills(member.workspaceId)).map((s: any) => s.id)).not.toContain(id);
  });

  it('returns 404 for unknown skills without cross-workspace leakage', async () => {
    const { headers } = await workspace();
    const missing = await app.inject({ method: 'GET', url: '/api/skills/does-not-exist', headers });
    expect(missing.statusCode).toBe(404);
    expect(missing.json().error).toBe('NOT_FOUND');
  });
});

import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { recordMemory } from '../src/enterprise-memory.js';
import { createSkill } from '../src/skill-registry.js';
import { createSkillVersion } from '../src/skill-versioning.js';
import { getTransfer } from '../src/knowledge-transfer.js';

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
  const email = `phase-l5-${suffix}@example.com`;
  const signup = await app.inject({
    method: 'POST', url: '/api/auth/signup',
    payload: { email, password: 'password1234', workspaceName: `Phase L5 ${suffix}`, workspaceSlug: `phase-l5-${suffix}` },
  });
  expect(signup.statusCode).toBe(201);
  const workspaceId = signup.json().workspace.id as string;
  workspaceIds.push(workspaceId);
  const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
  expect(login.statusCode).toBe(200);
  return { workspaceId, headers: { cookie: login.headers['set-cookie'], 'x-workspace-id': workspaceId } };
}

async function memory(workspaceId: string, key: string, overrides: any = {}) {
  return recordMemory(workspaceId, {
    key,
    content: { finding: 'ranked highlights outperform random windows' },
    sourceType: 'stored_rows',
    sourceId: key,
    provenance: { source: 'tests.knowledge_transfer' },
    visibility: 'workspace',
    allowedDepartments: [],
    ...overrides,
  }, 'test-operator');
}

const body = (key: string, memoryId: string, overrides: any = {}) => ({
  key,
  fromAgentKey: 'creative',
  toAgentKey: 'analytics',
  memoryId,
  provenance: { source: 'tests.knowledge_transfer', evidence: ['memory:workspace'] },
  note: 'shared finding',
  ...overrides,
});

describe('Phase L.5 knowledge transfer', () => {
  it('proposes and accepts a transfer without copying memory', async () => {
    const { workspaceId, headers } = await workspace();
    const source = await memory(workspaceId, 'shared-finding');
    const before = await withWorkspaceTransaction(workspaceId, (tx: any) => tx.enterpriseMemory.count({ where: { workspaceId } }));

    const proposed = await app.inject({ method: 'POST', url: '/api/knowledge-transfers', headers, payload: body('finding-transfer', source.id) });
    expect(proposed.statusCode).toBe(201);
    expect(proposed.json().transfer.status).toBe('proposed');

    const accepted = await app.inject({
      method: 'POST', url: `/api/knowledge-transfers/${proposed.json().transfer.id}/decide`,
      headers, payload: { accept: true },
    });
    expect(accepted.statusCode).toBe(200);
    expect(accepted.json().transfer.status).toBe('accepted');

    const forAgent = await app.inject({ method: 'GET', url: '/api/knowledge-transfers?agentKey=analytics', headers });
    expect(forAgent.json().transfers.map((t: any) => t.id)).toContain(proposed.json().transfer.id);

    const after = await withWorkspaceTransaction(workspaceId, (tx: any) => tx.enterpriseMemory.count({ where: { workspaceId } }));
    expect(after).toBe(before);

    const audit = await withWorkspaceTransaction(workspaceId, (tx: any) =>
      tx.auditEvent.count({
        where: {
          workspaceId,
          type: { in: ['knowledge_transfer_proposed', 'knowledge_transfer_accepted', 'knowledge_transfer_rejected'] },
        },
      }));
    expect(audit).toBe(2);
  });

  it('rejects unknown agents, missing sources, duplicates and unauthorized targets', async () => {
    const { workspaceId, headers } = await workspace();
    const outsider = await workspace();
    const source = await memory(workspaceId, 'shared-finding-2');
    const foreign = await memory(outsider.workspaceId, 'foreign-finding');
    const restricted = await memory(workspaceId, 'restricted-finding', {
      visibility: 'department', allowedDepartments: ['creative'],
    });

    const unknownAgent = await app.inject({
      method: 'POST', url: '/api/knowledge-transfers', headers,
      payload: body('bad-agent', source.id, { toAgentKey: 'not-an-agent' }),
    });
    expect(unknownAgent.statusCode).toBe(400);
    expect(unknownAgent.json().error).toBe('UNKNOWN_AGENT');

    const missingSource = await app.inject({
      method: 'POST', url: '/api/knowledge-transfers', headers,
      payload: body('missing-source', 'does-not-exist'),
    });
    expect(missingSource.statusCode).toBe(400);
    expect(missingSource.json().error).toBe('INVALID_SOURCE');

    const foreignSource = await app.inject({
      method: 'POST', url: '/api/knowledge-transfers', headers,
      payload: body('foreign-source', foreign.id),
    });
    expect(foreignSource.statusCode).toBe(400);
    expect(foreignSource.json().error).toBe('INVALID_SOURCE');

    const unauthorized = await app.inject({
      method: 'POST', url: '/api/knowledge-transfers', headers,
      payload: body('unauthorized-target', restricted.id),
    });
    expect(unauthorized.statusCode).toBe(400);
    expect(unauthorized.json().error).toBe('TARGET_NOT_AUTHORIZED');

    const first = await app.inject({ method: 'POST', url: '/api/knowledge-transfers', headers, payload: body('unique-transfer', source.id) });
    expect(first.statusCode).toBe(201);
    const duplicate = await app.inject({ method: 'POST', url: '/api/knowledge-transfers', headers, payload: body('unique-transfer', source.id) });
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json().error).toBe('DUPLICATE_TRANSFER_KEY');
  });

  it('blocks cross-workspace reads and repeated decisions', async () => {
    const owner = await workspace();
    const outsider = await workspace();
    const source = await memory(owner.workspaceId, 'isolated-finding');
    const proposed = await app.inject({ method: 'POST', url: '/api/knowledge-transfers', headers: owner.headers, payload: body('isolated-transfer', source.id) });
    expect(proposed.statusCode).toBe(201);
    const id = proposed.json().transfer.id as string;

    expect(await getTransfer(outsider.workspaceId, id)).toBeNull();
    const nonMember = await app.inject({
      method: 'GET', url: `/api/knowledge-transfers/${id}`,
      headers: { ...outsider.headers, 'x-workspace-id': owner.workspaceId },
    });
    expect(nonMember.statusCode).toBe(403);

    await app.inject({ method: 'POST', url: `/api/knowledge-transfers/${id}/decide`, headers: owner.headers, payload: { accept: false } });
    const second = await app.inject({ method: 'POST', url: `/api/knowledge-transfers/${id}/decide`, headers: owner.headers, payload: { accept: true } });
    expect(second.statusCode).toBe(409);
    expect(second.json().error).toBe('CONFLICT');
  });

  it('transfers a skill version by reference and respects the kill switch', async () => {
    const { workspaceId, headers } = await workspace();
    const skill = await createSkill(workspaceId, {
      key: 'transferable-skill', name: 'Transferable', capability: 'creative.rank_clips',
      definition: { key: 'transferable-skill' },
    }, 'test-operator');
    const version = await createSkillVersion(workspaceId, skill.id, {
      version: 1, payload: { steps: ['rank'] }, dependencies: [],
    }, 'test-operator');

    const proposed = await app.inject({
      method: 'POST', url: '/api/knowledge-transfers', headers,
      payload: {
        key: 'skill-version-transfer', fromAgentKey: 'creative', toAgentKey: 'analytics',
        skillVersionId: version.id, provenance: { source: 'tests.knowledge_transfer' },
      },
    });
    expect(proposed.statusCode).toBe(201);

    await withWorkspaceTransaction(workspaceId, (tx: any) =>
      tx.killSwitch.create({ data: { workspaceId, active: true, reason: 'test' } }));
    const blocked = await app.inject({
      method: 'POST', url: `/api/knowledge-transfers/${proposed.json().transfer.id}/decide`,
      headers, payload: { accept: true },
    });
    expect(blocked.statusCode).toBe(400);
    expect(blocked.json().error).toBe('KILL_SWITCH_ACTIVE');
  });
});

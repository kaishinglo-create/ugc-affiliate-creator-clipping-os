import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { createSkill } from '../src/skill-registry.js';
import {
  createSkillVersion,
  getSkillVersion,
  resetActivationGuard,
  verifyVersionHash,
} from '../src/skill-versioning.js';

const workspaceIds: string[] = [];
let app: any;

beforeAll(async () => {
  // L.2 tests exercise the unguarded activation path; L.3 installs its
  // evaluation guard when its module is imported by another test file.
  resetActivationGuard();
  app = await buildServer();
});

afterAll(async () => {
  resetActivationGuard();
  if (app) await app.close();
  await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  await prisma.$disconnect();
});

async function workspace() {
  const suffix = randomUUID().slice(0, 8);
  const email = `phase-l2-${suffix}@example.com`;
  const signup = await app.inject({
    method: 'POST', url: '/api/auth/signup',
    payload: { email, password: 'password1234', workspaceName: `Phase L2 ${suffix}`, workspaceSlug: `phase-l2-${suffix}` },
  });
  expect(signup.statusCode).toBe(201);
  const workspaceId = signup.json().workspace.id as string;
  workspaceIds.push(workspaceId);
  const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
  expect(login.statusCode).toBe(200);
  return { workspaceId, headers: { cookie: login.headers['set-cookie'], 'x-workspace-id': workspaceId } };
}

async function makeSkill(workspaceId: string, key: string) {
  return createSkill(workspaceId, {
    key, name: key, capability: `creative.${key}`, definition: { key },
  }, 'test-operator');
}

const versionBody = (version: number, deps: any[] = []) => ({
  version,
  payload: { steps: ['normalize', 'rank'], maxWindows: version * 4 },
  dependencies: deps,
});

describe('Phase L.2 skill versioning', () => {
  it('creates unique, hash-bound versions and resolves dependencies', async () => {
    const { workspaceId, headers } = await workspace();
    const base = await makeSkill(workspaceId, 'base-skill');
    const derived = await makeSkill(workspaceId, 'derived-skill');

    const v1 = await app.inject({
      method: 'POST', url: `/api/skills/${base.id}/versions`, headers, payload: versionBody(1),
    });
    expect(v1.statusCode).toBe(201);
    expect(verifyVersionHash(v1.json().version)).toBe(true);

    const duplicate = await app.inject({
      method: 'POST', url: `/api/skills/${base.id}/versions`, headers, payload: versionBody(1),
    });
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json().error).toBe('DUPLICATE_VERSION');

    const v2 = await app.inject({
      method: 'POST', url: `/api/skills/${derived.id}/versions`,
      headers, payload: versionBody(2, [{ key: 'base-skill', version: 1 }]),
    });
    expect(v2.statusCode).toBe(201);

    const resolved = await app.inject({
      method: 'GET', url: `/api/skills/${derived.id}/dependencies?version=2`, headers,
    });
    expect(resolved.statusCode).toBe(200);
    expect(resolved.json().dependencies[0]).toMatchObject({
      key: 'base-skill', requiredVersion: 1, resolvedVersion: 1, status: 'RESOLVED', source: 'stored_rows',
    });

    const stored = await getSkillVersion(workspaceId, derived.id, 2);
    expect(stored?.contentHash).toBeTruthy();
  });

  it('rejects missing, cyclic and cross-workspace dependencies', async () => {
    const { workspaceId, headers } = await workspace();
    const other = await workspace();
    const a = await makeSkill(workspaceId, 'skill-a');
    const b = await makeSkill(workspaceId, 'skill-b');
    await makeSkill(other.workspaceId, 'foreign-skill');

    const missing = await app.inject({
      method: 'POST', url: `/api/skills/${a.id}/versions`,
      headers, payload: versionBody(1, [{ key: 'unknown-skill' }]),
    });
    expect(missing.statusCode).toBe(400);
    expect(missing.json().error).toBe('MISSING_DEPENDENCY');

    const foreign = await app.inject({
      method: 'POST', url: `/api/skills/${a.id}/versions`,
      headers, payload: versionBody(1, [{ key: 'foreign-skill', workspaceId: other.workspaceId }]),
    });
    expect(foreign.statusCode).toBe(400);
    expect(foreign.json().error).toBe('CROSS_WORKSPACE_DEPENDENCY');

    const create = async (skillId: string, body: any) => {
      const response = await app.inject({
        method: 'POST', url: `/api/skills/${skillId}/versions`, headers, payload: body,
      });
      expect(response.statusCode).toBe(201);
      return response.json().version.version as number;
    };
    await create(b.id, versionBody(1, [{ key: 'skill-a' }]));
    const cycle = await app.inject({
      method: 'POST', url: `/api/skills/${a.id}/versions`,
      headers, payload: versionBody(1, [{ key: 'skill-b' }]),
    });
    expect(cycle.statusCode).toBe(400);
    expect(cycle.json().error).toBe('CYCLIC_DEPENDENCY');
  });

  it('keeps one ACTIVE version and rejects a tampered hash', async () => {
    const { workspaceId, headers } = await workspace();
    const skill = await makeSkill(workspaceId, 'active-skill');

    await app.inject({ method: 'POST', url: `/api/skills/${skill.id}/versions`, headers, payload: versionBody(1) });
    await app.inject({ method: 'POST', url: `/api/skills/${skill.id}/versions`, headers, payload: versionBody(2) });

    const activate1 = await app.inject({
      method: 'POST', url: `/api/skills/${skill.id}/versions/1/activate`, headers, payload: {},
    });
    expect(activate1.statusCode).toBe(200);
    const activate2 = await app.inject({
      method: 'POST', url: `/api/skills/${skill.id}/versions/2/activate`, headers, payload: {},
    });
    expect(activate2.statusCode).toBe(200);

    const versions = await app.inject({ method: 'GET', url: `/api/skills/${skill.id}/versions`, headers });
    const statuses = versions.json().versions.map((v: any) => v.status);
    expect(statuses).toContain('ACTIVE');
    expect(statuses).toContain('SUPERSEDED');
    expect(statuses.filter((s: string) => s === 'ACTIVE')).toHaveLength(1);

    await withWorkspaceTransaction(workspaceId, (tx: any) =>
      tx.skillVersion.updateMany({
        where: { workspaceId, skillId: skill.id, version: 2 },
        data: { payload: { tampered: true } },
      }));
    const tampered = await getSkillVersion(workspaceId, skill.id, 2);
    expect(verifyVersionHash(tampered)).toBe(false);
    const blocked = await app.inject({
      method: 'POST', url: `/api/skills/${skill.id}/versions/2/activate`, headers, payload: {},
    });
    expect(blocked.statusCode).toBe(400);
    expect(blocked.json().error).toBe('VERSION_HASH_MISMATCH');
  });

  it('does not leak versions across workspaces', async () => {
    const { workspaceId } = await workspace();
    const outsider = await workspace();
    const skill = await makeSkill(workspaceId, 'isolated-skill');
    await createSkillVersion(workspaceId, skill.id, versionBody(1), 'test-operator');

    expect(await getSkillVersion(outsider.workspaceId, skill.id, 1)).toBeNull();
  });

  it('records audit events for version creation and activation', async () => {
    const { workspaceId, headers } = await workspace();
    const skill = await makeSkill(workspaceId, 'audited-skill');
    await app.inject({ method: 'POST', url: `/api/skills/${skill.id}/versions`, headers, payload: versionBody(1) });
    await app.inject({ method: 'POST', url: `/api/skills/${skill.id}/versions/1/activate`, headers, payload: {} });

    const count = await withWorkspaceTransaction(workspaceId, (tx: any) =>
      tx.auditEvent.count({
        where: { workspaceId, type: { in: ['skill_version_created', 'skill_version_activated'] } },
      }));
    expect(count).toBe(2);
  });
});

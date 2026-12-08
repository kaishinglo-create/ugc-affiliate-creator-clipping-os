import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { createSkill } from '../src/skill-registry.js';
import { resetActivationGuard } from '../src/skill-versioning.js';

const workspaceIds: string[] = [];
let app: any;

beforeAll(async () => {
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
  const email = `phase-l3-${suffix}@example.com`;
  const signup = await app.inject({
    method: 'POST', url: '/api/auth/signup',
    payload: { email, password: 'password1234', workspaceName: `Phase L3 ${suffix}`, workspaceSlug: `phase-l3-${suffix}` },
  });
  expect(signup.statusCode).toBe(201);
  const workspaceId = signup.json().workspace.id as string;
  workspaceIds.push(workspaceId);
  const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
  expect(login.statusCode).toBe(200);
  return { workspaceId, headers: { cookie: login.headers['set-cookie'], 'x-workspace-id': workspaceId } };
}

async function makeSkill(workspaceId: string, key: string, capability = 'creative.rank_clips') {
  return createSkill(workspaceId, {
    key, name: key, capability, definition: { key },
  }, 'test-operator');
}

async function makeVersion(headers: any, skillId: string, version: number, payload: any = { steps: ['normalize'], maxWindows: 4 }) {
  const response = await app.inject({
    method: 'POST', url: `/api/skills/${skillId}/versions`, headers,
    payload: { version, payload, dependencies: [] },
  });
  expect(response.statusCode).toBe(201);
}

describe('Phase L.3 skill evaluation and activation gate', () => {
  it('evaluates a local-only version and allows activation after a passing result', async () => {
    const current = await workspace();
    const activeSkill = await makeSkill(current.workspaceId, 'evaluated-skill');

    await makeVersion(current.headers, activeSkill.id, 1);
    const evaluate = await app.inject({
      method: 'POST', url: `/api/skills/${activeSkill.id}/versions/1/evaluate`, headers: current.headers, payload: {},
    });
    expect(evaluate.statusCode).toBe(200);
    expect(evaluate.json().evaluation.outcome).toBe('passed');
    expect(evaluate.json().evaluation.score).toBe(100);

    const activate = await app.inject({
      method: 'POST', url: `/api/skills/${activeSkill.id}/versions/1/activate`, headers: current.headers, payload: {},
    });
    expect(activate.statusCode).toBe(200);
    expect(activate.json().version.status).toBe('ACTIVE');

    const stored = await app.inject({
      method: 'GET', url: `/api/skills/${activeSkill.id}/versions/1/evaluation`, headers: current.headers,
    });
    expect(stored.json().evaluation.outcome).toBe('passed');
  });

  it('blocks activation until an evaluation exists and fails closed on a tampered hash', async () => {
    const { workspaceId, headers } = await workspace();
    const skill = await makeSkill(workspaceId, 'gated-skill');
    await makeVersion(headers, skill.id, 1);

    const beforeEvaluation = await app.inject({
      method: 'POST', url: `/api/skills/${skill.id}/versions/1/activate`, headers, payload: {},
    });
    expect(beforeEvaluation.statusCode).toBe(400);
    expect(beforeEvaluation.json().error).toBe('ACTIVATION_BLOCKED');

    await withWorkspaceTransaction(workspaceId, (tx: any) =>
      tx.skillVersion.updateMany({
        where: { workspaceId, skillId: skill.id, version: 1 },
        data: { payload: { tampered: true } },
      }));
    const failed = await app.inject({
      method: 'POST', url: `/api/skills/${skill.id}/versions/1/evaluate`, headers, payload: {},
    });
    expect(failed.statusCode).toBe(200);
    expect(failed.json().evaluation.outcome).toBe('failed');
    expect(failed.json().evaluation.checks).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'hash_valid', ok: false }),
    ]));

    const blocked = await app.inject({
      method: 'POST', url: `/api/skills/${skill.id}/versions/1/activate`, headers, payload: {},
    });
    expect(blocked.statusCode).toBe(400);
    expect(blocked.json().error).toBe('VERSION_HASH_MISMATCH');
  });

  it('fails evaluation for external-effect payloads and unregistered capabilities', async () => {
    const ctx = await workspace();
    const external = await makeSkill(ctx.workspaceId, 'external-skill');
    await makeVersion(ctx.headers, external.id, 1, { steps: ['download'], url: 'https://example.invalid' });
    const evaluatedExternal = await app.inject({
      method: 'POST', url: `/api/skills/${external.id}/versions/1/evaluate`, headers: ctx.headers, payload: {},
    });
    expect(evaluatedExternal.json().evaluation.outcome).toBe('failed');
    expect(evaluatedExternal.json().evaluation.checks).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'no_external_effects', ok: false }),
    ]));

    const foreignCapability = await makeSkill(ctx.workspaceId, 'foreign-capability', 'unknown-team.ledger');
    await makeVersion(ctx.headers, foreignCapability.id, 1);
    const evaluatedCapability = await app.inject({
      method: 'POST', url: `/api/skills/${foreignCapability.id}/versions/1/evaluate`, headers: ctx.headers, payload: {},
    });
    expect(evaluatedCapability.json().evaluation.checks).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'capability_registered', ok: false }),
    ]));
  });

  it('does not expose evaluations across workspaces and audits every evaluation', async () => {
    const owner = await workspace();
    const outsider = await workspace();
    const skill = await makeSkill(owner.workspaceId, 'audited-eval-skill');
    await makeVersion(owner.headers, skill.id, 1);

    const missing = await app.inject({
      method: 'GET', url: `/api/skills/${skill.id}/versions/1/evaluation`,
      headers: { ...outsider.headers, 'x-workspace-id': owner.workspaceId },
    });
    expect(missing.statusCode).toBe(403);

    await app.inject({
      method: 'POST', url: `/api/skills/${skill.id}/versions/1/evaluate`, headers: owner.headers, payload: {},
    });
    const count = await withWorkspaceTransaction(owner.workspaceId, (tx: any) =>
      tx.auditEvent.count({ where: { workspaceId: owner.workspaceId, type: 'skill_evaluation_completed' } }));
    expect(count).toBe(1);
  });
  it('evaluates a bounded workspace batch, persists failures, and never auto-activates', async () => {
    const ctx = await workspace();
    const good = await makeSkill(ctx.workspaceId, 'bulk-good');
    const bad = await makeSkill(ctx.workspaceId, 'bulk-bad');
    const unversioned = await makeSkill(ctx.workspaceId, 'bulk-unversioned');
    await makeVersion(ctx.headers, good.id, 1);
    await makeVersion(ctx.headers, bad.id, 1, { steps: ['fetch'], endpoint: 'https://example.invalid' });

    const before = await app.inject({ method: 'GET', url: '/api/skills/evaluation-overview', headers: ctx.headers });
    expect(before.statusCode).toBe(200);
    expect(before.json().overview.total).toBe(3);
    expect(before.json().overview.notEvaluated).toBe(2);
    expect(before.json().overview.missingVersion).toBe(1);

    const bulk = await app.inject({
      method: 'POST', url: '/api/skills/evaluate-bulk', headers: ctx.headers, payload: {},
    });
    expect(bulk.statusCode).toBe(200);
    expect(bulk.json().evaluated).toBe(2);
    expect(bulk.json().errors).toBe(0);
    expect(bulk.json().overview.passed).toBe(1);
    expect(bulk.json().overview.failed).toBe(1);
    expect(bulk.json().overview.missingVersion).toBe(1);
    const goodRow = bulk.json().overview.rows.find((row: any) => row.skillId === good.id);
    expect(goodRow.versionStatus).not.toBe('ACTIVE');

    const repeat = await app.inject({ method: 'POST', url: '/api/skills/evaluate-bulk', headers: ctx.headers, payload: {} });
    expect(repeat.statusCode).toBe(200);
    expect(repeat.json().evaluated).toBe(0);
    expect(repeat.json().skipped).toBe(3);
    const forced = await app.inject({
      method: 'POST', url: '/api/skills/evaluate-bulk', headers: ctx.headers, payload: { force: true },
    });
    expect(forced.statusCode).toBe(200);
    expect(forced.json().evaluated).toBe(2);

    const invalid = await app.inject({
      method: 'POST', url: '/api/skills/evaluate-bulk', headers: ctx.headers, payload: { force: 'yes' },
    });
    expect(invalid.statusCode).toBe(400);

    const outsider = await workspace();
    const outsideOverview = await app.inject({ method: 'GET', url: '/api/skills/evaluation-overview', headers: outsider.headers });
    expect(outsideOverview.statusCode).toBe(200);
    expect(outsideOverview.json().overview.total).toBe(0);
    const crossWorkspace = await app.inject({
      method: 'POST', url: '/api/skills/evaluate-bulk',
      headers: { ...outsider.headers, 'x-workspace-id': ctx.workspaceId }, payload: {},
    });
    expect(crossWorkspace.statusCode).toBe(403);
  });

  it('bulk activates only passed drafts with explicit confirmation and workspace access', async () => {
    const ctx = await workspace();
    const good = await makeSkill(ctx.workspaceId, 'activate-good');
    const bad = await makeSkill(ctx.workspaceId, 'activate-bad');
    const pending = await makeSkill(ctx.workspaceId, 'activate-pending');
    await makeVersion(ctx.headers, good.id, 1);
    await makeVersion(ctx.headers, bad.id, 1, { steps: ['fetch'] });
    await makeVersion(ctx.headers, pending.id, 1);
    for (const skill of [good, bad]) {
      const result = await app.inject({ method: 'POST', url: `/api/skills/${skill.id}/versions/1/evaluate`, headers: ctx.headers, payload: {} });
      expect(result.statusCode).toBe(200);
    }
    const url = '/api/skills/activate-bulk';
    const denied = await app.inject({ method: 'POST', url, headers: ctx.headers, payload: {} });
    expect(denied.statusCode).toBe(400);
    const outsider = await workspace();
    const cross = await app.inject({ method: 'POST', url, headers: { ...outsider.headers, 'x-workspace-id': ctx.workspaceId }, payload: { confirm: true } });
    expect(cross.statusCode).toBe(403);
    const result = await app.inject({ method: 'POST', url, headers: ctx.headers, payload: { confirm: true } });
    expect(result.statusCode).toBe(200);
    expect(result.json().activated).toBe(1);
    expect(result.json().skipped).toBe(2);
    expect(result.json().errors).toBe(0);
    expect(result.json().overview.rows.filter((row: any) => row.versionStatus === 'ACTIVE').map((row: any) => row.skillId)).toEqual([good.id]);
    const repeat = await app.inject({ method: 'POST', url, headers: ctx.headers, payload: { confirm: true } });
    expect(repeat.statusCode).toBe(200);
    expect(repeat.json().activated).toBe(0);
    const audits = await withWorkspaceTransaction(ctx.workspaceId, (tx: any) =>
      tx.auditEvent.count({ where: { workspaceId: ctx.workspaceId, type: 'skill_version_activated' } }));
    expect(audits).toBe(1);
  });

  it('resolves stored null-version dependencies and blocks until the prerequisite is active', async () => {
    const ctx = await workspace();
    const base = await makeSkill(ctx.workspaceId, 'prerequisite-base');
    const dependent = await makeSkill(ctx.workspaceId, 'prerequisite-dependent');
    await makeVersion(ctx.headers, base.id, 1);
    const dependency = await app.inject({
      method: 'POST', url: `/api/skills/${dependent.id}/versions`, headers: ctx.headers,
      payload: { version: 1, payload: { steps: ['normalize'] }, dependencies: [{ key: 'prerequisite-base' }] },
    });
    expect(dependency.statusCode).toBe(201);
    expect(dependency.json().version.dependencies).toEqual([{ key: 'prerequisite-base', version: null }]);
    const evalBase = await app.inject({
      method: 'POST', url: `/api/skills/${base.id}/versions/1/evaluate`, headers: ctx.headers, payload: {},
    });
    expect(evalBase.json().evaluation.outcome).toBe('passed');

    const before = await app.inject({
      method: 'POST', url: `/api/skills/${dependent.id}/versions/1/activate`, headers: ctx.headers, payload: {},
    });
    expect(before.statusCode).toBe(400);
    expect(before.json().error).toBe('ACTIVATION_BLOCKED');

    const activateBase = await app.inject({
      method: 'POST', url: `/api/skills/${base.id}/versions/1/activate`, headers: ctx.headers, payload: {},
    });
    expect(activateBase.statusCode).toBe(200);
    const evalDep = await app.inject({
      method: 'POST', url: `/api/skills/${dependent.id}/versions/1/evaluate`, headers: ctx.headers, payload: {},
    });
    expect(evalDep.json().evaluation.outcome).toBe('passed');
    const activateDep = await app.inject({
      method: 'POST', url: `/api/skills/${dependent.id}/versions/1/activate`, headers: ctx.headers, payload: {},
    });
    expect(activateDep.statusCode).toBe(200);
    expect(activateDep.json().version.status).toBe('ACTIVE');
  });


  it('activates evaluated pinned prerequisites before lexically earlier dependents', async () => {
    const ctx = await workspace();
    const base = await makeSkill(ctx.workspaceId, 'z-bulk-prerequisite');
    const dependent = await makeSkill(ctx.workspaceId, 'a-bulk-dependent');
    await makeVersion(ctx.headers, base.id, 1);
    const created = await app.inject({
      method: 'POST', url: `/api/skills/${dependent.id}/versions`, headers: ctx.headers,
      payload: { version: 1, payload: { steps: ['normalize'] }, dependencies: [{ key: 'z-bulk-prerequisite', version: 1 }] },
    });
    expect(created.statusCode).toBe(201);
    for (const skill of [base, dependent]) {
      const result = await app.inject({ method: 'POST', url: `/api/skills/${skill.id}/versions/1/evaluate`, headers: ctx.headers, payload: {} });
      expect(result.statusCode).toBe(200);
      expect(result.json().evaluation.outcome).toBe('passed');
    }
    const blocked = await app.inject({ method: 'POST', url: `/api/skills/${dependent.id}/versions/1/activate`, headers: ctx.headers, payload: {} });
    expect(blocked.statusCode).toBe(400);
    expect(blocked.json().error).toBe('ACTIVATION_BLOCKED');
    const bulk = await app.inject({ method: 'POST', url: '/api/skills/activate-bulk', headers: ctx.headers, payload: { confirm: true } });
    expect(bulk.statusCode).toBe(200);
    expect(bulk.json().activated).toBe(2);
    expect(bulk.json().errors).toBe(0);
    expect(bulk.json().overview.rows.every((row: any) => row.versionStatus === 'ACTIVE')).toBe(true);
  });

});

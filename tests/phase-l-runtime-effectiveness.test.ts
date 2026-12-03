import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { runAgentTask } from '../src/ai/agent-runtime.js';
import { createSkill } from '../src/skill-registry.js';
import { activateSkillVersion, createSkillVersion } from '../src/skill-versioning.js';
import { evaluateSkillVersion } from '../src/skill-evaluation.js';
import { recordMemory } from '../src/enterprise-memory.js';
import { decideTransfer, proposeTransfer } from '../src/knowledge-transfer.js';
import { simulateDecision } from '../src/decision-replay.js';
import { evaluateSkillBehaviour, loadActiveSkills } from '../src/skill-runtime.js';
import { refreshImprovements } from '../src/improvement-engine.js';

const workspaceIds: string[] = [];

beforeAll(() => vi.stubEnv('AGENT_AI_MODE', 'off'));
afterAll(async () => {
  vi.unstubAllEnvs();
  if (workspaceIds.length) await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  await prisma.$disconnect();
});

async function workspace(): Promise<string> {
  const id = `l9-${randomUUID()}`;
  workspaceIds.push(id);
  await prisma.workspace.create({ data: { id, name: 'L9', slug: id } });
  return id;
}

describe('Phase L runtime effectiveness', () => {
  it('loads an ACTIVE evaluated skill, visible memory and an accepted transfer into agent decisions', async () => {
    const workspaceId = await workspace();
    const skill: any = await createSkill(workspaceId, {
      key: 'runtime-research', name: 'Runtime research', capability: 'research.runtime', definition: { key: 'runtime-research' },
    }, 'test-operator');
    const version: any = await createSkillVersion(workspaceId, skill.id, {
      version: 1, payload: { steps: ['normalize', 'rank'], maxWindows: 2 }, dependencies: [],
    }, 'test-operator');
    await evaluateSkillVersion(workspaceId, skill.id, version.version, 'test-operator');
    await activateSkillVersion(workspaceId, skill.id, version.version, 'test-operator');

    const memory: any = await recordMemory(workspaceId, {
      key: 'runtime-finding', content: { decision: 'rank highlights first' },
      sourceType: 'stored_rows', provenance: { source: 'runtime.test' },
      visibility: 'workspace', allowedDepartments: [], sensitivity: 'internal',
    }, 'test-operator');
    const transfer: any = await proposeTransfer(workspaceId, {
      key: 'runtime-transfer', fromAgentKey: 'ceo', toAgentKey: 'research',
      memoryId: memory.id, provenance: { source: 'runtime.test' },
    }, 'test-operator');
    await decideTransfer(workspaceId, transfer.id, true, 'test-operator');

    const output = await runAgentTask({
      workspaceId, departmentKey: 'research', action: 'plan', goal: 'runtime effectiveness',
      deterministic: () => ({ plan: 'deterministic' }),
    });
    expect(output._runtime.skills).toContainEqual({ key: 'runtime-research', version: 1, steps: ['normalize', 'rank'] });
    expect(output._runtime.memory).toContain('runtime-finding');
    expect(output._runtime.transfers).toContain(transfer.id);
    expect(output._meta.source).toBe('deterministic_planner');

    const auditTypes: string[] = await withWorkspaceTransaction(workspaceId, (tx: any) =>
      tx.auditEvent.findMany({ where: { workspaceId }, select: { type: true } }).then((rows: any[]) => rows.map((row) => row.type)));
    expect(auditTypes).toContain('skill_runtime_loaded');
    expect(auditTypes).toContain('memory_runtime_loaded');
    expect(auditTypes).toContain('knowledge_transfer_consumed');
  });

  it('skips hash-manipulated versions and rejects external-effect behaviour', async () => {
    const workspaceId = await workspace();
    const skill: any = await createSkill(workspaceId, {
      key: 'tampered-skill', name: 'Tampered', capability: 'research.tampered', definition: { key: 'tampered-skill' },
    }, 'test-operator');
    const version: any = await createSkillVersion(workspaceId, skill.id, {
      version: 1, payload: { steps: ['rank'] }, dependencies: [],
    }, 'test-operator');
    await withWorkspaceTransaction(workspaceId, (tx: any) =>
      tx.skillVersion.update({ where: { id: version.id }, data: { payload: { steps: ['rank'], url: 'https://example.com' } } }));
    expect((await loadActiveSkills(workspaceId, 'research')).some((entry) => entry.key === 'tampered-skill')).toBe(false);
    expect(evaluateSkillBehaviour({ steps: ['rank'], endpoint: 'https://example.com' })).toMatchObject({ ok: false, reason: 'EXTERNAL_EFFECT_FORBIDDEN' });
    expect(evaluateSkillBehaviour({ steps: ['unknown-step'] })).toMatchObject({ ok: false, reason: 'UNSUPPORTED_BEHAVIOUR' });
  });

  it('creates improvement tasks from real suggestions and simulates policy/budget/skills/memory', async () => {
    const workspaceId = await workspace();
    await withWorkspaceTransaction(workspaceId, async (tx: any) => {
      for (let i = 0; i < 6; i += 1) {
        await tx.auditEvent.create({ data: { workspaceId, type: 'engine_job_failed', actor: 'runtime-test', data: { outcome: 'error' } } });
      }
    });
    const refreshed = await refreshImprovements({ workspaceId, actor: 'test-operator' });
    expect(refreshed.created).toBeGreaterThan(0);
    expect(refreshed.tasks.some((task: any) => typeof task.title === 'string' && task.title.length > 0)).toBe(true);

    const replay = await simulateDecision(workspaceId, {
      tasks: [
        { id: 't1', departmentKey: 'research', action: 'plan', status: 'succeeded', dependsOn: [] },
        { id: 't2', departmentKey: 'video', action: 'clip', status: 'failed', dependsOn: ['t1'] },
      ],
      note: 'runtime effectiveness simulation',
    }, 'test-operator');
    expect(replay.decision.wouldRetry).toEqual(['t2']);
    expect(replay.decision.policy).toMatchObject({ stopActive: false });
    expect(replay.decision.budget).toHaveProperty('aiRequestsUsed');
    expect(replay.decision).toHaveProperty('skills');
    expect(replay.decision.memory).toHaveProperty('visibleKeys');
    const jobs: number = await withWorkspaceTransaction(workspaceId, (tx: any) => tx.job.count({ where: { workspaceId } }));
    expect(jobs).toBe(0);
  });
});

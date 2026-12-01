import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { getReplay } from '../src/decision-replay.js';

const workspaceIds: string[] = [];
let app: any;

beforeAll(async () => {
  app = await buildServer();
});

afterAll(async () => {
  vi.unstubAllGlobals();
  if (app) await app.close();
  await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  await prisma.$disconnect();
});

async function workspace() {
  const suffix = randomUUID().slice(0, 8);
  const email = `phase-l6-${suffix}@example.com`;
  const signup = await app.inject({
    method: 'POST', url: '/api/auth/signup',
    payload: { email, password: 'password1234', workspaceName: `Phase L6 ${suffix}`, workspaceSlug: `phase-l6-${suffix}` },
  });
  expect(signup.statusCode).toBe(201);
  const workspaceId = signup.json().workspace.id as string;
  workspaceIds.push(workspaceId);
  const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
  expect(login.statusCode).toBe(200);
  return { workspaceId, headers: { cookie: login.headers['set-cookie'], 'x-workspace-id': workspaceId } };
}

async function makeRun(workspaceId: string) {
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    const run = await tx.orchestrationRun.create({
      data: { workspaceId, goal: 'produce a ranked highlight plan', leaseToken: `replay-${randomUUID()}`, status: 'succeeded' },
    });
    await tx.orchestrationTask.create({
      data: { workspaceId, runId: run.id, departmentKey: 'research', action: 'research_market', status: 'succeeded', dependsOn: [] },
    });
    await tx.orchestrationTask.create({
      data: { workspaceId, runId: run.id, departmentKey: 'ceo', action: 'synthesize', status: 'succeeded', dependsOn: [] },
    });
    return run;
  });
}

const simulateBody = {
  tasks: [
    { id: 't1', departmentKey: 'research', action: 'research_market', status: 'succeeded', dependsOn: [] },
    { id: 't2', departmentKey: 'creative', action: 'generate_variants', status: 'failed', dependsOn: ['t1'] },
  ],
  note: 'isolated simulation',
};

describe('Phase L.6 decision replay', () => {
  it('replays stored orchestration decisions without touching jobs or external systems', async () => {
    const { workspaceId, headers } = await workspace();
    const run = await makeRun(workspaceId);
    const jobsBefore = await withWorkspaceTransaction(workspaceId, (tx: any) => tx.job.count({ where: { workspaceId } }));

    vi.stubGlobal('fetch', () => { throw new Error('EXTERNAL_CALL_ATTEMPTED'); });
    let replay: any;
    try {
      const response = await app.inject({
        method: 'POST', url: `/api/replays/orchestration/${run.id}`,
        headers, payload: { mode: 'replay' },
      });
      expect(response.statusCode).toBe(201);
      replay = response.json().replay;
    } finally {
      vi.unstubAllGlobals();
    }

    expect(replay.mode).toBe('replay');
    expect(replay.outcome).toBe('valid');
    expect(replay.decision.validation.tasksTotal).toBe(2);
    expect(replay.evidence.readOnly).toBe(true);
    const jobsAfter = await withWorkspaceTransaction(workspaceId, (tx: any) => tx.job.count({ where: { workspaceId } }));
    expect(jobsAfter).toBe(jobsBefore);
  });

  it('simulates deterministically from explicit input and records identical hashes', async () => {
    const { headers } = await workspace();
    const first = await app.inject({ method: 'POST', url: '/api/replays/simulate', headers, payload: simulateBody });
    const second = await app.inject({ method: 'POST', url: '/api/replays/simulate', headers, payload: simulateBody });
    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(201);
    expect(first.json().replay.contentHash).toBe(second.json().replay.contentHash);
    expect(first.json().replay.decision.wouldRetry).toEqual(['t2']);
  });

  it('rejects invalid modes and unknown runs without leaking other workspaces', async () => {
    const owner = await workspace();
    const outsider = await workspace();
    const run = await makeRun(owner.workspaceId);

    const invalid = await app.inject({
      method: 'POST', url: `/api/replays/orchestration/${run.id}`, headers: owner.headers, payload: { mode: 'live' },
    });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json().error).toBe('INVALID_MODE');

    const unknown = await app.inject({
      method: 'POST', url: `/api/replays/orchestration/${run.id}`, headers: outsider.headers, payload: { mode: 'replay' },
    });
    expect(unknown.statusCode).toBe(404);

    const replay = await app.inject({
      method: 'POST', url: `/api/replays/orchestration/${run.id}`, headers: owner.headers, payload: { mode: 'replay' },
    });
    const id = replay.json().replay.id as string;
    expect(await getReplay(outsider.workspaceId, id)).toBeNull();
    const nonMember = await app.inject({
      method: 'GET', url: `/api/replays/${id}`,
      headers: { ...outsider.headers, 'x-workspace-id': owner.workspaceId },
    });
    expect(nonMember.statusCode).toBe(403);
  });

  it('rejects simulation when the kill switch is active and audits created replays', async () => {
    const { workspaceId, headers } = await workspace();
    await withWorkspaceTransaction(workspaceId, (tx: any) =>
      tx.killSwitch.create({ data: { workspaceId, active: true, reason: 'test' } }));
    const blocked = await app.inject({ method: 'POST', url: '/api/replays/simulate', headers, payload: simulateBody });
    expect(blocked.statusCode).toBe(400);
    expect(blocked.json().error).toBe('KILL_SWITCH_ACTIVE');

    await withWorkspaceTransaction(workspaceId, (tx: any) =>
      tx.killSwitch.updateMany({ where: { workspaceId }, data: { active: false } }));
    await app.inject({ method: 'POST', url: '/api/replays/simulate', headers, payload: simulateBody });
    const audit = await withWorkspaceTransaction(workspaceId, (tx: any) =>
      tx.auditEvent.count({ where: { workspaceId, type: 'decision_replay_created' } }));
    expect(audit).toBe(1);
  });
});

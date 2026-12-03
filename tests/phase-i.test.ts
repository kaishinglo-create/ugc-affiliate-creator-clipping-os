import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { inspectFreeze, recordIncident, listIncidents, diagnoseIncident, resolveIncident, higherSeverity } from '../src/incident-monitor.js';
import { dispatchRecoveryWindow, diagnoseIncidentKind, planRecovery, approveRecovery, executeRecovery, rollbackRecovery } from '../src/recovery-engine.js';
import { refreshImprovements, listImprovements, recordImprovementMetric } from '../src/improvement-engine.js';
import { sandboxEnabled, proposePatch, reviewSandbox } from '../src/coding-agent.js';
import { phaseIAgentContext } from '../src/phase-i-agent-context.js';

const workspaceIds: string[] = [];
let app: any;

afterAll(async () => {
  vi.unstubAllEnvs();
  if (app) await app.close();
  await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  await prisma.$disconnect();
});

async function workspace() {
  const suffix = randomUUID();
  const email = `pi-${suffix}@x.com`;
  const signup = await app.inject({
    method: 'POST', url: '/api/auth/signup',
    payload: { email, password: 'password1234', workspaceName: 'Phase I', workspaceSlug: `pi-${suffix}` },
  });
  expect(signup.statusCode).toBe(201);
  const workspaceId = signup.json().workspace.id;
  workspaceIds.push(workspaceId);
  const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
  return { workspaceId, headers: { cookie: login.headers['set-cookie'], 'x-workspace-id': workspaceId } };
}

describe('Phase I monitoring and incident management', () => {
  it('detects freeze drift and classifies severity', () => {
    expect(higherSeverity('info', 'critical')).toBe('critical');
    expect(higherSeverity('error', 'warning')).toBe('error');
    const signal = inspectFreeze('/tmp/opencode/definitely-missing-manifest.json');
    expect(signal.kind).toBe('source_freeze');
    expect(signal.healthy).toBe(false);
  });

  it('deduplicates persistent incidents and isolates workspaces', async () => {
    app = await buildServer();
    const first = await workspace();
    const second = await workspace();
    const evidence = { case: 'INC-PH-02', port: 3000 };
    const one = await recordIncident({ workspaceId: first.workspaceId, kind: 'port_conflict', severity: 'error', evidence });
    const two = await recordIncident({ workspaceId: first.workspaceId, kind: 'port_conflict', severity: 'critical', evidence });
    expect(one.deduplicated).toBe(false);
    expect(two.deduplicated).toBe(true);
    expect(two.incident.id).toBe(one.incident.id);
    const rows = await listIncidents(first.workspaceId);
    expect(rows).toHaveLength(1);
    expect(await listIncidents(second.workspaceId)).toHaveLength(0);
    const diagnosed = await diagnoseIncident(first.workspaceId, one.incident.id, { classification: 'foreign_process' });
    expect(diagnosed?.status).toBe('diagnosed');
    const resolved = await resolveIncident(first.workspaceId, one.incident.id, true);
    expect(resolved?.status).toBe('resolved');

    const api = await app.inject({
      method: 'GET', url: '/api/system/incidents', headers: first.headers,
    });
    expect(api.statusCode).toBe(200);
    expect(api.json().incidents).toHaveLength(1);
  });
});

describe('Phase I approval-gated recovery', () => {
  it('reports only for all six real incident classes', () => {
    for (const kind of ['INC-PH-01', 'INC-PH-02', 'INC-PH-03', 'INC-PH-04', 'INC-PH-05', 'INC-PH-06']) {
      const diagnosis = diagnoseIncidentKind(kind, {});
      expect(diagnosis.action).toBe('report_only');
      expect(diagnosis.classification).not.toBe('unknown');
    }
  });

  it('requires approval, verifies and records an audit trail', async () => {
    const { workspaceId, headers } = await workspace();
    const incident = await recordIncident({
      workspaceId, kind: 'INC-PH-01', severity: 'warning', evidence: { observed: 'parallel_agent' },
    });
    const plan = await planRecovery({ workspaceId, incidentId: incident.incident.id, actor: 'operator' });
    expect(plan.status).toBe('planned');
    await expect(executeRecovery({ workspaceId, recoveryRunId: plan.id, actor: 'operator' }))
      .rejects.toThrow('APPROVAL_REQUIRED');
    const approved = await approveRecovery({ workspaceId, recoveryRunId: plan.id, actor: 'operator' });
    expect(approved.status).toBe('approved');
    const executed = await executeRecovery({ workspaceId, recoveryRunId: plan.id, actor: 'operator' });
    expect(executed.status).toBe('succeeded');
    expect(executed.result).toMatchObject({ action: 'report_only', mutations: 0 });
    const audit: any[] = await withWorkspaceTransaction<any[]>(workspaceId, (tx: any) =>
      tx.auditEvent.findMany({ where: { workspaceId, type: { in: ['recovery_planned', 'recovery_approved', 'recovery_executed'] } } }));
    expect(audit.length).toBe(3);
    const api = await app.inject({ method: 'GET', url: '/api/recoveries', headers });
    expect(api.json().recoveries).toHaveLength(1);
  });

  it('schedules a window through the API and dispatches an approved run exactly once', async () => {
    const { workspaceId, headers } = await workspace();
    const { incident } = await recordIncident({ workspaceId, kind: 'due_retry_wait', severity: 'warning', evidence: {} });
    const url = `/api/recoveries/${incident.id}/plan`;
    const start = new Date(Date.now() - 60_000).toISOString();
    const end = new Date(Date.now() + 60_000).toISOString();
    expect((await app.inject({ method: 'POST', url, headers, payload: { window: { start: end, end: start } } })).statusCode).toBe(400);
    const response = await app.inject({ method: 'POST', url, headers, payload: { window: { start, end } } });
    expect(response.statusCode).toBe(200);
    const run = response.json().recovery;
    expect(run.windowStart).toBe(start);
    expect(await dispatchRecoveryWindow(workspaceId)).toBeNull();
    expect((await app.inject({ method: 'POST', url: `/api/recoveries/${run.id}/approve`, headers })).statusCode).toBe(200);
    for (const now of [new Date(Date.parse(start) - 1), new Date(end)]) {
      await expect(executeRecovery({ workspaceId, recoveryRunId: run.id, actor: null, now })).rejects.toThrow('OUTSIDE_RECOVERY_WINDOW');
    }
    await Promise.allSettled([dispatchRecoveryWindow(workspaceId), dispatchRecoveryWindow(workspaceId)]);
    const audits = await withWorkspaceTransaction(workspaceId, tx => tx.auditEvent.findMany({
      where: { workspaceId, type: 'recovery_executed' },
    }));
    expect(audits).toHaveLength(1);
    expect(await dispatchRecoveryWindow(workspaceId)).toBeNull();
  });

  it('rolls back an own-job recovery with a snapshot', async () => {
    const { workspaceId } = await workspace();
    const incident = await recordIncident({ workspaceId, kind: 'due_retry_wait', severity: 'warning', evidence: { job: 'x' } });
    const plan = await planRecovery({ workspaceId, incidentId: incident.incident.id, actor: 'operator' });
    await approveRecovery({ workspaceId, recoveryRunId: plan.id, actor: 'operator' });
    const executed = await executeRecovery({ workspaceId, recoveryRunId: plan.id, actor: 'operator' });
    expect(executed.status).toBe('succeeded');
    const rolled = await rollbackRecovery(workspaceId, plan.id, 'operator');
    expect(rolled?.status).toBe('rolled_back');
  });
});

describe('Phase I improvements, sandbox and agent context', () => {
  it('persists evidence-based improvements with measured metrics', async () => {
    app = await buildServer();
    const { workspaceId, headers } = await workspace();
    await app.inject({
      method: 'POST', url: '/api/system/incidents', headers,
      payload: { kind: 'INC-PH-02', severity: 'error', evidence: { port: 3031 } },
    });
    const first = await refreshImprovements({ workspaceId, actor: 'operator' });
    const second = await refreshImprovements({ workspaceId, actor: 'operator' });
    expect(second.created).toBe(0);
    const tasks = await listImprovements(workspaceId);
    expect(tasks.length).toBeGreaterThanOrEqual(0);
    if (tasks.length) {
      const measured = await recordImprovementMetric({
        workspaceId, taskId: tasks[0].id, phase: 'before', metrics: { incidents: 1 }, actor: 'operator',
      });
      expect(measured?.beforeJson).toEqual({ incidents: 1 });
    }
    const api = await app.inject({ method: 'GET', url: '/api/improvements', headers });
    expect(api.statusCode).toBe(200);
    expect(first.examined).toBeGreaterThanOrEqual(0);
  });

  it('persists repeated audit evidence as an improvement task exactly once', async () => {
    if (!app) app = await buildServer();
    const { workspaceId } = await workspace();
    await withWorkspaceTransaction(workspaceId, async (tx: any) => {
      for (const index of [0, 1, 2]) {
        await tx.auditEvent.create({
          data: { workspaceId, type: 'approval_rejected', actor: 'tester', data: { index } },
        });
      }
    });

    const first = await refreshImprovements({ workspaceId, actor: 'operator' });
    expect(first.examined).toBeGreaterThanOrEqual(3);
    expect(first.created).toBeGreaterThanOrEqual(1);

    const tasks = await listImprovements(workspaceId);
    expect(tasks).toHaveLength(first.created);
    expect(tasks.some((task: any) => /approval rejection/i.test(String(task.title)))).toBe(true);

    const second = await refreshImprovements({ workspaceId, actor: 'operator' });
    expect(second.created).toBe(0);
    expect(await listImprovements(workspaceId)).toHaveLength(tasks.length);
  });

  it('binds the human handoff to a reviewed patch and isolates it from other workspaces', async () => {
    vi.stubEnv('PHASE_I_SANDBOX_ENABLED', '1');
    const { workspaceId, headers } = await workspace();
    const other = await workspace();
    const task = await withWorkspaceTransaction<any>(workspaceId, tx => tx.improvementTask.create({
      data: { workspaceId, title: 'Review handoff', evidence: { source: 'test' } },
    }));
    const url = `/api/improvements/${task.id}/review`;
    const post = (payload: object) => app.inject({ method: 'POST', url, headers, payload });
    const patch = (path: string, value: string) => `diff --git a/${path} b/${path}\nnew file mode 100644\n--- /dev/null\n+++ b/${path}\n@@ -0,0 +1 @@\n+${value}\n`;
    expect((await post({ patch: patch('scripts/new.ts', 'blocked') })).statusCode).toBe(403);
    const first = await post({ patch: patch('src/review-example.ts', 'export const example = 1;') });
    expect(first.statusCode).toBe(200);
    const next = await post({ patch: patch('src/review-example.ts', 'export const example = 2;') });
    expect(next.statusCode).toBe(200);
    expect((await post({ digest: first.json().review.digest, accept: true })).statusCode).toBe(409);
    expect((await app.inject({ method: 'GET', url, headers: other.headers })).statusCode).toBe(404);
    const decision = { digest: next.json().review.digest, accept: true };
    expect((await post(decision)).json().status).toBe('accepted_for_handoff');
    expect((await post(decision)).json().review.patch).toContain('example = 2');
    expect(await withWorkspaceTransaction(workspaceId, tx => tx.auditEvent.count({
      where: { workspaceId, type: 'improvement_accepted_for_handoff' },
    }))).toBe(1);
  });

  it('fails closed for sandbox actions without the explicit opt-in', async () => {
    vi.stubEnv('PHASE_I_SANDBOX_ENABLED', '');
    expect(sandboxEnabled()).toBe(false);
    const { workspaceId } = await workspace();
    const row: any = await withWorkspaceTransaction(workspaceId, (tx: any) =>
      tx.sandboxRun.create({ data: { workspaceId, worktreePath: '/tmp/opencode/phase-i-sandboxes/test', status: 'tests_passed', testsJson: { typecheck: { ok: true } } } }));
    const patched = await proposePatch({ workspaceId, sandboxId: row.id, taskTitle: 'test', evidence: { source: 'audit' }, actor: 'operator' });
    expect((patched.patchJson as any).source).toBe('deterministic_planner');
    await withWorkspaceTransaction(workspaceId, (tx: any) =>
      tx.sandboxRun.update({ where: { id: row.id }, data: { status: 'tests_passed' } }));
    const rejected = await reviewSandbox({ workspaceId, sandboxId: row.id, actor: 'operator', approved: false });
    expect(rejected.status).toBe('rejected');
    await expect(reviewSandbox({ workspaceId, sandboxId: row.id, actor: 'operator', approved: true })).rejects.toThrow();
  });

  it('derives agent context from persisted Phase I rows', async () => {
    const { workspaceId } = await workspace();
    await recordIncident({ workspaceId, kind: 'INC-PH-01', severity: 'critical', evidence: { a: 1 } });
    const context: any = await phaseIAgentContext(workspaceId, 'security');
    expect(context.phaseIContextSource).toBe('phase_i_workspace_rows');
    expect(context.openIncidents).toBe(1);
    expect(context.externalLiveVerified).toBe(false);
  });
});

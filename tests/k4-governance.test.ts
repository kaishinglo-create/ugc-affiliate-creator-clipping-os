import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { assertAutonomousAction, governanceStatus } from '../src/k4-governance.js';

const workspaceIds: string[] = [];
let app: any;

beforeAll(async () => {
  // Isolated test stop file; the repository STOP flag is never touched.
  vi.stubEnv('PHASE_K_RECOVERY_STOP_FILE', `/tmp/opencode/k4-no-stop-${process.pid}`);
  app = await buildServer();
});

afterAll(async () => {
  vi.unstubAllEnvs();
  if (app) await app.close();
  await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  await prisma.$disconnect();
});

async function workspace() {
  const suffix = randomUUID();
  const email = `k4-${suffix}@x.com`;
  const signup = await app.inject({
    method: 'POST', url: '/api/auth/signup',
    payload: { email, password: 'password1234', workspaceName: 'K4', workspaceSlug: `k4-${suffix}` },
  });
  expect(signup.statusCode).toBe(201);
  const workspaceId = signup.json().workspace.id;
  workspaceIds.push(workspaceId);
  const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
  return { workspaceId, headers: { cookie: login.headers['set-cookie'], 'x-workspace-id': workspaceId } };
}

async function approve(workspaceId: string, actionType: string) {
  const row: any = await withWorkspaceTransaction(workspaceId, (tx: any) => tx.approval.create({
    data: {
      workspaceId, entityType: 'autonomous_action', entityId: actionType,
      status: 'approved', decidedBy: 'operator', decidedAt: new Date(),
    },
  }));
  return row.id;
}

describe('K.4 consolidated governance gate', () => {
  it('rejects missing and forged approvals, accepts a bound approval', async () => {
    const { workspaceId } = await workspace();
    const action = `action-${randomUUID()}`;
    const none = await assertAutonomousAction({ workspaceId, actor: 'operator', actionType: action });
    expect(none.allowed).toBe(false);
    expect(none.reason).toBe('APPROVAL_REQUIRED');
    const otherApproval = await approve(workspaceId, 'different-action');
    const forged = await assertAutonomousAction({ workspaceId, actor: 'operator', actionType: action, approvalId: otherApproval });
    expect(forged.allowed).toBe(false);
    const validId = await approve(workspaceId, action);
    const valid = await assertAutonomousAction({ workspaceId, actor: 'operator', actionType: action, approvalId: validId });
    expect(valid.allowed).toBe(true);
    expect(valid.checks).toEqual({ killSwitch: true, stopPolicy: true, approval: true, budget: true, sandbox: true });
  });

  it('enforces a hard daily budget and writes audit evidence', async () => {
    const { workspaceId } = await workspace();
    const action = `budgeted-${randomUUID()}`;
    const first = await assertAutonomousAction({ workspaceId, actor: 'operator', actionType: action, requireApproval: false, budgetCap: 1 });
    expect(first.allowed).toBe(true);
    const second = await assertAutonomousAction({ workspaceId, actor: 'operator', actionType: action, requireApproval: false, budgetCap: 1 });
    expect(second.reason).toBe('BUDGET_EXCEEDED');
    const audit: any[] = await withWorkspaceTransaction<any[]>(workspaceId, (tx: any) =>
      tx.auditEvent.findMany({ where: { workspaceId, type: `autonomous_action:${action}` } }));
    expect(audit).toHaveLength(1);
  });

  it('blocks on kill switch and on forbidden sandbox commands', async () => {
    const { workspaceId } = await workspace();
    await withWorkspaceTransaction(workspaceId, (tx: any) => tx.killSwitch.upsert({
      where: { workspaceId }, create: { workspaceId, active: true }, update: { active: true },
    }));
    const killed = await assertAutonomousAction({ workspaceId, actor: 'operator', actionType: 'kill-test', requireApproval: false });
    expect(killed.reason).toBe('KILL_SWITCH_ACTIVE');
    await withWorkspaceTransaction(workspaceId, (tx: any) => tx.killSwitch.updateMany({ where: { workspaceId }, data: { active: false } }));
    const forbidden = await assertAutonomousAction({
      workspaceId, actor: 'operator', actionType: 'sandbox-test', requireApproval: false,
      sandboxCommand: { command: 'git', args: ['commit', '-m', 'x'] },
    });
    expect(forbidden.reason).toBe('SANDBOX_COMMAND_BLOCKED');
  });

  it('exposes real governance status and enforces the route', async () => {
    const { workspaceId, headers } = await workspace();
    const status: any = await governanceStatus(workspaceId);
    expect(status.killSwitchActive).toBe(false);
    expect(status.sandbox.failClosedByDefault).toBe(true);
    expect(status.liveVerified).toBe(false);
    const denied = await app.inject({
      method: 'POST', url: '/api/k4/governance/check', headers,
      payload: { actionType: 'route-test' },
    });
    expect(denied.statusCode).toBe(403);
    expect(denied.json().decision.reason).toBe('APPROVAL_REQUIRED');
  });
});

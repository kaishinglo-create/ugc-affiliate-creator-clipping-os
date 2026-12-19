import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { rmSync, writeFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { hashPassword } from '../lib/auth.js';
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

  it('enforces the server-derived daily budget and writes audit evidence', async () => {
    const { workspaceId } = await workspace();
    vi.stubEnv('K4_DAILY_ACTION_CAP', '1');
    const action = 'local_inspection';
    const first = await assertAutonomousAction({ workspaceId, actor: 'operator', actionType: action });
    expect(first.allowed).toBe(true);
    expect(first.policy).toMatchObject({ requireApproval: false, dailyCap: 1 });
    const second = await assertAutonomousAction({ workspaceId, actor: 'operator', actionType: action });
    expect(second.reason).toBe('BUDGET_EXCEEDED');
    const audit: any[] = await withWorkspaceTransaction<any[]>(workspaceId, (tx: any) =>
      tx.auditEvent.findMany({ where: { workspaceId, type: `autonomous_action:${action}` } }));
    expect(audit).toHaveLength(1);
    vi.unstubAllEnvs();
    vi.stubEnv('PHASE_K_RECOVERY_STOP_FILE', `/tmp/opencode/k4-no-stop-${process.pid}`);
  });

  it('blocks on kill switch and on forbidden sandbox commands', async () => {
    const { workspaceId } = await workspace();
    await withWorkspaceTransaction(workspaceId, (tx: any) => tx.killSwitch.upsert({
      where: { workspaceId }, create: { workspaceId, active: true }, update: { active: true },
    }));
    const killed = await assertAutonomousAction({ workspaceId, actor: 'operator', actionType: 'kill_switch_check' });
    expect(killed.reason).toBe('KILL_SWITCH_ACTIVE');
    await withWorkspaceTransaction(workspaceId, (tx: any) => tx.killSwitch.updateMany({ where: { workspaceId }, data: { active: false } }));
    const forbidden = await assertAutonomousAction({
      workspaceId, actor: 'operator', actionType: 'sandbox_command',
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

  it('ignores caller-supplied approval and budget overrides', async () => {
    const { workspaceId, headers } = await workspace();
    const bypass = await app.inject({
      method: 'POST', url: '/api/k4/governance/check', headers,
      payload: { actionType: 'route-bypass', requireApproval: false, budgetCap: 1_000_000 },
    });
    expect(bypass.statusCode).toBe(403);
    expect(bypass.json().decision.reason).toBe('APPROVAL_REQUIRED');
    expect(bypass.json().decision.policy).toMatchObject({ requireApproval: true });
    const direct = await assertAutonomousAction({
      workspaceId, actor: 'operator', actionType: 'route-bypass',
      ...({ requireApproval: false, budgetCap: 1_000_000 } as any),
    });
    expect(direct.allowed).toBe(false);
    expect(direct.reason).toBe('APPROVAL_REQUIRED');
  });

  it('denies every autonomous action while the authoritative STOP file exists', async () => {
    const { workspaceId } = await workspace();
    const stopFile = `/tmp/opencode/k4-stop-${process.pid}-${randomUUID()}`;
    writeFileSync(stopFile, '');
    try {
      vi.stubEnv('UGC_STOP_FILE', stopFile);
      const decision = await assertAutonomousAction({ workspaceId, actor: 'operator', actionType: 'local_inspection' });
      expect(decision.allowed).toBe(false);
      expect(decision.reason).toBe('STOP_POLICY_ACTIVE');
      expect((await governanceStatus(workspaceId)).stopPolicyActive).toBe(true);
    } finally {
      rmSync(stopFile, { force: true });
      vi.unstubAllEnvs();
      vi.stubEnv('UGC_STOP_FILE', `/tmp/opencode/k4-no-stop-${process.pid}`);
      vi.stubEnv('PHASE_K_RECOVERY_STOP_FILE', `/tmp/opencode/k4-no-stop-${process.pid}`);
    }
  });

  it('never accepts an approval that belongs to another workspace', async () => {
    const first = await workspace();
    const second = await workspace();
    const action = `action-${randomUUID()}`;
    const foreignApproval = await approve(first.workspaceId, action);

    const decision = await assertAutonomousAction({
      workspaceId: second.workspaceId, actor: 'operator', actionType: action, approvalId: foreignApproval,
    });
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe('APPROVAL_REQUIRED');

    const ownApproval = await approve(second.workspaceId, action);
    const accepted = await assertAutonomousAction({
      workspaceId: second.workspaceId, actor: 'operator', actionType: action, approvalId: ownApproval,
    });
    expect(accepted.allowed).toBe(true);
  });

  it('grants exactly one reservation when two calls race under a cap of one', async () => {
    const { workspaceId } = await workspace();
    vi.stubEnv('K4_DAILY_ACTION_CAP', '1');
    try {
      const [first, second] = await Promise.all([
        assertAutonomousAction({ workspaceId, actor: 'operator', actionType: 'local_inspection' }),
        assertAutonomousAction({ workspaceId, actor: 'operator', actionType: 'local_inspection' }),
      ]);
      const decisions = [first, second];
      expect(decisions.filter((decision) => decision.allowed)).toHaveLength(1);
      expect(decisions.filter((decision) => decision.reason === 'BUDGET_EXCEEDED')).toHaveLength(1);

      const audit: any[] = await withWorkspaceTransaction<any[]>(workspaceId, (tx: any) =>
        tx.auditEvent.findMany({ where: { workspaceId, type: 'autonomous_action:local_inspection' } }));
      expect(audit).toHaveLength(1);
    } finally {
      vi.unstubAllEnvs();
      vi.stubEnv('UGC_STOP_FILE', `/tmp/opencode/k4-no-stop-${process.pid}`);
      vi.stubEnv('PHASE_K_RECOVERY_STOP_FILE', `/tmp/opencode/k4-no-stop-${process.pid}`);
    }
  });

  it('requires an operator role for cross-business autonomous action checks', async () => {
    const { workspaceId, headers } = await workspace();
    const memberEmail = `k4-member-${randomUUID()}@x.invalid`;
    const member = await prisma.user.create({
      data: { email: memberEmail, passwordHash: await hashPassword('password1234') },
    });
    try {
      await prisma.membership.create({ data: { userId: member.id, workspaceId, role: 'MEMBER' } });
      const login = await app.inject({
        method: 'POST', url: '/api/auth/login', payload: { email: memberEmail, password: 'password1234' },
      });
      expect(login.statusCode).toBe(200);
      const denied = await app.inject({
        method: 'POST', url: '/api/k4/governance/check',
        headers: { cookie: String(login.headers['set-cookie']), 'x-workspace-id': workspaceId },
        payload: { actionType: 'member-cross-business-action' },
      });
      expect(denied.statusCode).toBe(403);
      expect(denied.json().error).toBe('INSUFFICIENT_ROLE');
      // The owner can request the check, but the server still requires a bound approval.
      const ownerCheck = await app.inject({
        method: 'POST', url: '/api/k4/governance/check', headers,
        payload: { actionType: 'member-cross-business-action' },
      });
      expect(ownerCheck.statusCode).toBe(403);
      expect(ownerCheck.json().decision.reason).toBe('APPROVAL_REQUIRED');
    } finally {
      await prisma.membership.deleteMany({ where: { userId: member.id, workspaceId } });
      await prisma.user.deleteMany({ where: { id: member.id } });
    }
  });
});

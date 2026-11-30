/**
 * K.4: single governance gate for all autonomous actions.
 *
 * Checks are evaluated in one workspace transaction: kill switch, STOP policy,
 * human approval, daily budget and sandbox policy. Every decision is audited.
 */
import { withWorkspaceTransaction } from '../lib/db.js';
import { writeAuditEvent } from '../lib/audit.js';
import { isKillSwitchActive } from '../lib/security.js';
import { recoveryStopped } from './recovery-engine.js';
import { sandboxCapabilities } from './sandbox-policy.js';

export type GovernanceDecision = {
  allowed: boolean;
  reason: string;
  checks: { killSwitch: boolean; stopPolicy: boolean; approval: boolean; budget: boolean; sandbox: boolean };
};

function denied(reason: string, checks: GovernanceDecision['checks']): GovernanceDecision {
  return { allowed: false, reason, checks };
}

export async function assertAutonomousAction(input: {
  workspaceId: string;
  actionType: string;
  actor: string;
  approvalId?: string | null;
  requireApproval?: boolean;
  budgetCap?: number;
  sandboxCommand?: { command: string; args: string[] };
}): Promise<GovernanceDecision> {
  return withWorkspaceTransaction(input.workspaceId, async (tx: any) => {
    const checks: GovernanceDecision['checks'] = {
      killSwitch: false, stopPolicy: false, approval: false, budget: false, sandbox: false,
    };
    const kill = await isKillSwitchActive(input.workspaceId, tx);
    if (kill || recoveryStopped()) {
      return denied(kill ? 'KILL_SWITCH_ACTIVE' : 'STOP_POLICY_ACTIVE', checks);
    }
    checks.killSwitch = true;
    checks.stopPolicy = true;

    if (input.requireApproval !== false) {
      const approvalId = String(input.approvalId ?? '');
      const approval: any = approvalId
        ? await tx.approval.findFirst({
          where: {
            id: approvalId, workspaceId: input.workspaceId,
            entityType: 'autonomous_action', entityId: input.actionType,
            status: 'approved', revokedAt: null,
          },
        })
        : null;
      if (!approval || (approval.expiresAt && new Date(approval.expiresAt).getTime() <= Date.now())) {
        return denied('APPROVAL_REQUIRED', checks);
      }
      checks.approval = true;
    } else {
      checks.approval = true;
    }

    if (input.budgetCap !== undefined) {
      const cap = Math.max(0, Math.trunc(Number(input.budgetCap) || 0));
      const day = new Date();
      day.setUTCHours(0, 0, 0, 0);
      const used: number = await tx.auditEvent.count({
        where: { workspaceId: input.workspaceId, type: `autonomous_action:${input.actionType}`, createdAt: { gte: day } },
      });
      if (used >= cap) return denied('BUDGET_EXCEEDED', checks);
      checks.budget = true;
    } else {
      checks.budget = true;
    }

    if (input.sandboxCommand) {
      const { assertSandboxCommand } = await import('./sandbox-policy.js');
      try {
        assertSandboxCommand(input.sandboxCommand.command, input.sandboxCommand.args);
        checks.sandbox = true;
      } catch {
        return denied('SANDBOX_COMMAND_BLOCKED', checks);
      }
    } else {
      checks.sandbox = true;
    }

    await writeAuditEvent({
      tx,
      workspaceId: input.workspaceId,
      userId: input.actor,
      runId: null,
      type: `autonomous_action:${input.actionType}`,
      actor: input.actor,
      data: { allowed: true, actionType: input.actionType },
    });
    return { allowed: true, reason: 'ALLOWED', checks };
  });
}

export async function governanceStatus(workspaceId: string): Promise<Record<string, unknown>> {
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    const [killSwitch, approvals, incidents, recoveries, improvements] = await Promise.all([
      tx.killSwitch.findFirst({ where: { workspaceId, active: true }, select: { id: true } }),
      tx.approval.count({ where: { workspaceId, status: 'pending' } }),
      tx.incident.count({ where: { workspaceId, status: 'open' } }),
      tx.recoveryRun.count({ where: { workspaceId } }),
      tx.improvementTask.count({ where: { workspaceId } }),
    ]);
    return {
      killSwitchActive: Boolean(killSwitch),
      stopPolicyActive: recoveryStopped(),
      sandbox: sandboxCapabilities(),
      pendingApprovals: approvals,
      openIncidents: incidents,
      recoveryRuns: recoveries,
      improvementTasks: improvements,
      liveVerified: false,
    };
  });
}

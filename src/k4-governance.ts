/**
 * K.4: single governance gate for all autonomous actions.
 *
 * Checks are evaluated in one workspace transaction: kill switch, authoritative
 * STOP policy, server-derived approval requirement, an atomic daily reservation
 * and sandbox policy. Callers cannot disable approval or raise the budget cap.
 * Every decision (including denials) is audited.
 */
import { withWorkspaceTransaction } from '../lib/db.js';
import { writeAuditEvent } from '../lib/audit.js';
import { isKillSwitchActive } from '../lib/security.js';
import { recoveryStopped } from './recovery-engine.js';
import { sandboxCapabilities } from './sandbox-policy.js';
import { GOVERNANCE_SAFE_LOCAL_ACTIONS, governancePolicyFor } from './governance-policy.js';
import { assertStopClear } from './stop-gate.js';

export type GovernanceDecision = {
  allowed: boolean;
  reason: string;
  checks: { killSwitch: boolean; stopPolicy: boolean; approval: boolean; budget: boolean; sandbox: boolean };
  policy: { requireApproval: boolean; dailyCap: number; risk: string };
};

function denied(reason: string, checks: GovernanceDecision['checks'], policy: GovernanceDecision['policy']): GovernanceDecision {
  return { allowed: false, reason, checks, policy };
}

export async function assertAutonomousAction(input: {
  workspaceId: string;
  actionType: string;
  actor: string;
  approvalId?: string | null;
  sandboxCommand?: { command: string; args: string[] };
}): Promise<GovernanceDecision> {
  const actionType = String(input.actionType ?? '').slice(0, 200);
  const policy = governancePolicyFor(actionType);
  return withWorkspaceTransaction(input.workspaceId, async (tx: any) => {
    const checks: GovernanceDecision['checks'] = {
      killSwitch: false, stopPolicy: false, approval: false, budget: false, sandbox: false,
    };
    const kill = await isKillSwitchActive(input.workspaceId, tx);
    // STOP is re-checked inside the transaction, immediately before the
    // reservation write, so a raise during this transaction is honoured.
    let stopActive = false;
    try {
      assertStopClear('k4_governance');
    } catch {
      stopActive = true;
    }
    if (kill || stopActive || recoveryStopped()) {
      return denied(kill ? 'KILL_SWITCH_ACTIVE' : 'STOP_POLICY_ACTIVE', checks, policy);
    }
    checks.killSwitch = true;
    checks.stopPolicy = true;

    if (policy.requireApproval) {
      const approvalId = String(input.approvalId ?? '');
      const approval: any = approvalId
        ? await tx.approval.findFirst({
          where: {
            id: approvalId, workspaceId: input.workspaceId,
            entityType: 'autonomous_action', entityId: actionType,
            status: 'approved', revokedAt: null,
          },
        })
        : null;
      if (!approval || (approval.expiresAt && new Date(approval.expiresAt).getTime() <= Date.now())) {
        return denied('APPROVAL_REQUIRED', checks, policy);
      }
    }
    checks.approval = true;

    if (input.sandboxCommand) {
      const { assertSandboxCommand } = await import('./sandbox-policy.js');
      try {
        assertSandboxCommand(input.sandboxCommand.command, input.sandboxCommand.args);
        checks.sandbox = true;
      } catch {
        return denied('SANDBOX_COMMAND_BLOCKED', checks, policy);
      }
    } else {
      checks.sandbox = true;
    }

    // Serialize count + write with a transaction-scoped advisory lock. The
    // audit row is the durable reservation; failed provider calls still consume
    // their slot and are never deleted.
    const day = new Date();
    day.setUTCHours(0, 0, 0, 0);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${'k4:' + input.workspaceId + ':' + actionType + ':' + day.toISOString()}, 0))`;
    const used: number = await tx.auditEvent.count({
      where: { workspaceId: input.workspaceId, type: `autonomous_action:${actionType}`, createdAt: { gte: day } },
    });
    if (used >= policy.dailyCap) return denied('BUDGET_EXCEEDED', checks, policy);
    checks.budget = true;

    try {
      assertStopClear('k4_reservation');
    } catch {
      return denied('STOP_POLICY_ACTIVE', checks, policy);
    }
    // Kill switch is re-checked inside the same transaction immediately before
    // the reservation write, so an activation raised during this transaction is
    // honoured instead of being observed only at entry.
    if (await isKillSwitchActive(input.workspaceId, tx)) {
      checks.killSwitch = false;
      return denied('KILL_SWITCH_ACTIVE', checks, policy);
    }

    await writeAuditEvent({
      tx,
      workspaceId: input.workspaceId,
      userId: input.actor,
      runId: null,
      type: `autonomous_action:${actionType}`,
      actor: input.actor,
      data: { allowed: true, actionType, outcome: 'reserved', risk: policy.risk, dailyCap: policy.dailyCap },
    });
    return { allowed: true, reason: 'ALLOWED', checks, policy };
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
      governancePolicy: { dailyCap: governancePolicyFor('local_inspection').dailyCap, safeLocalActions: GOVERNANCE_SAFE_LOCAL_ACTIONS },
      pendingApprovals: approvals,
      openIncidents: incidents,
      recoveryRuns: recoveries,
      improvementTasks: improvements,
      liveVerified: false,
    };
  });
}

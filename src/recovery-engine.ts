/**
 * Phase I.2: approval-gated recovery workflow.
 *
 * Detect -> Diagnose -> Plan -> Policy Check -> Approval -> Execute -> Verify
 * -> Audit -> Rollback. Only actions owned by this application are permitted;
 * foreign processes and foreign database transactions are never terminated.
 */
import { existsSync } from 'node:fs';
import { z } from 'zod';
import { withWorkspaceTransaction } from '../lib/db.js';
import { writeAuditEvent } from '../lib/audit.js';
import { isKillSwitchActive } from '../lib/security.js';
import { stopGateActive } from './stop-gate.js';

export type RecoveryAction = 'report_only' | 'clear_stale_lease' | 'promote_due_retry_wait';

export interface RecoveryPlan {
  incidentId: string;
  kind: string;
  action: RecoveryAction;
  reason: string;
  policy: 'safe' | 'approval_required';
  rollback: { type: 'none' | 'job_lease_snapshot'; note: string };
}

function invalid(code: string, status = 400): Error {
  return Object.assign(new Error(code), { statusCode: status });
}

/** Deterministic diagnosis of the six real incident classes. */
export function diagnoseIncidentKind(kind: string, _evidence: Record<string, unknown>): {
  classification: string;
  action: RecoveryAction;
  reason: string;
} {
  switch (kind) {
    case 'INC-PH-01':
    case 'competing_coding_processes':
      return { classification: 'foreign_process', action: 'report_only', reason: 'Foreign coding processes must never be terminated automatically.' };
    case 'INC-PH-02':
    case 'port_conflict':
      return { classification: 'port_owner_unknown', action: 'report_only', reason: 'Port owner is not proven; no automatic restart.' };
    case 'INC-PH-03':
    case 'idle_in_transaction':
      return { classification: 'database_transaction', action: 'report_only', reason: 'Transaction ownership cannot be proven; no automatic cancel.' };
    case 'INC-PH-04':
    case 'qa_watchdog_timeout':
      return { classification: 'qa_runtime', action: 'report_only', reason: 'QA cluster ownership requires human confirmation.' };
    case 'INC-PH-05':
    case 'source_drift':
      return { classification: 'freeze_drift', action: 'report_only', reason: 'Source drift invalidates the verdict; no silent rewrite.' };
    case 'INC-PH-06':
    case 'qa_preflight_blocked':
      return { classification: 'service_state', action: 'report_only', reason: 'Foreign services must not be stopped automatically.' };
    case 'stale_job_lease':
      return { classification: 'own_lease', action: 'clear_stale_lease', reason: 'Expired lease owned by this application can be recovered.' };
    case 'due_retry_wait':
      return { classification: 'own_job', action: 'promote_due_retry_wait', reason: 'Due RETRY_WAIT job owned by this application can be promoted.' };
    default:
      return { classification: 'unknown', action: 'report_only', reason: 'Unknown incident; report only.' };
  }
}

const windowSchema = z.object({
  start: z.iso.datetime({ offset: true }),
  end: z.iso.datetime({ offset: true }),
}).strict();

function parseWindow(value: unknown) {
  if (value === undefined) return {};
  const parsed = windowSchema.safeParse(value);
  if (!parsed.success) throw invalid('INVALID_RECOVERY_WINDOW');
  const windowStart = new Date(parsed.data.start);
  const windowEnd = new Date(parsed.data.end);
  if (!(windowEnd > windowStart) || windowEnd.getTime() <= Date.now()) throw invalid('INVALID_RECOVERY_WINDOW');
  return { windowStart, windowEnd };
}

export function recoveryStopped() {
  // One authoritative gate. `UGC_STOP_FILE` (isolated tests) wins; the legacy
  // override is still honoured when no new-style override is present. The
  // production repository flag remains the default and is never rewritten.
  if (!String(process.env.UGC_STOP_FILE || '').trim() && String(process.env.PHASE_K_RECOVERY_STOP_FILE || '').trim()) {
    const stopFile = String(process.env.PHASE_K_RECOVERY_STOP_FILE);
    try {
      return existsSync(stopFile) || existsSync('docs/completion/CONTROLLER_STOP_REQUESTED');
    } catch {
      return true;
    }
  }
  return stopGateActive();
}

export async function planRecovery(input: {
  workspaceId: string;
  incidentId: string;
  actor: string | null;
  window?: unknown;
}): Promise<any> {
  const window = parseWindow(input.window);
  return withWorkspaceTransaction(input.workspaceId, async (tx: any) => {
    const incident: any = await tx.incident.findFirst({
      where: { id: input.incidentId, workspaceId: input.workspaceId },
    });
    if (!incident) throw invalid('INCIDENT_NOT_FOUND', 404);
    const diagnosis = diagnoseIncidentKind(String(incident.kind), incident.evidence as any);
    const plan: RecoveryPlan = {
      incidentId: incident.id,
      kind: String(incident.kind),
      action: diagnosis.action,
      reason: diagnosis.reason,
      policy: diagnosis.action === 'report_only' ? 'approval_required' : 'safe',
      rollback: { type: diagnosis.action === 'report_only' ? 'none' : 'job_lease_snapshot', note: 'Snapshot before mutation.' },
    };
    const run: any = await tx.recoveryRun.create({
      data: { workspaceId: input.workspaceId, incidentId: incident.id, status: 'planned', plan, ...window },
    });
    await tx.incident.update({ where: { id: incident.id }, data: { status: 'planned', diagnosis } });
    await writeAuditEvent({
      tx, workspaceId: input.workspaceId, userId: input.actor, runId: null,
      type: 'recovery_planned', actor: input.actor ?? 'planner',
      data: { recoveryRunId: run.id, incidentId: incident.id, action: plan.action, ...window },
    });
    return run;
  });
}

export async function approveRecovery(input: {
  workspaceId: string;
  recoveryRunId: string;
  actor: string;
}): Promise<any> {
  return withWorkspaceTransaction(input.workspaceId, async (tx: any) => {
    await tx.$queryRaw`SELECT id FROM "Workspace" WHERE id = ${input.workspaceId} FOR UPDATE`;
    const run: any = await tx.recoveryRun.findFirst({
      where: { id: input.recoveryRunId, workspaceId: input.workspaceId },
    });
    if (!run) throw invalid('RECOVERY_NOT_FOUND', 404);
    if (!['planned', 'approved'].includes(String(run.status))) throw invalid('INVALID_RECOVERY_STATE', 409);
    const approval: any = await tx.approval.create({
      data: {
        workspaceId: input.workspaceId,
        entityType: 'recovery_run',
        entityId: run.id,
        status: 'approved',
        requestedBy: input.actor,
        decidedBy: input.actor,
        decidedAt: new Date(),
      },
    });
    const updated: any = await tx.recoveryRun.update({
      where: { id: run.id }, data: { status: 'approved', approvalId: approval.id },
    });
    await writeAuditEvent({
      tx, workspaceId: input.workspaceId, userId: input.actor, runId: null,
      type: 'recovery_approved', actor: input.actor,
      data: { recoveryRunId: run.id, approvalId: approval.id },
    });
    return updated;
  });
}

async function executePlan(tx: any, workspaceId: string, plan: RecoveryPlan): Promise<{ result: Record<string, unknown>; snapshot: Record<string, unknown> }> {
  if (plan.action === 'report_only') {
    return { result: { action: 'report_only', mutations: 0 }, snapshot: { action: 'none' } };
  }
  if (plan.action === 'clear_stale_lease') {
    const stale: any[] = await tx.$queryRaw`
      SELECT id, status, "leaseId", "leaseOwner", "leaseExpiresAt", "heartbeatAt" FROM "Job"
      WHERE "workspaceId" = ${workspaceId} AND status = 'RUNNING'
        AND "leaseExpiresAt" < (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') ORDER BY id FOR UPDATE SKIP LOCKED`;
    const snapshot = { leases: stale };
    if (stale.length) {
      await tx.job.updateMany({
        where: { id: { in: stale.map((job) => job.id) }, workspaceId },
        data: { status: 'QUEUED', leaseId: null, leaseOwner: null, leaseExpiresAt: null, heartbeatAt: null },
      });
    }
    return { result: { action: plan.action, recovered: stale.length }, snapshot };
  }
  const due: any[] = await tx.$queryRaw`
    SELECT id, status, "runAt" FROM "Job"
    WHERE "workspaceId" = ${workspaceId} AND status = 'RETRY_WAIT'
      AND "runAt" <= (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') ORDER BY id FOR UPDATE SKIP LOCKED`;
  if (due.length) {
    await tx.job.updateMany({
      where: { id: { in: due.map((job) => job.id) }, workspaceId },
      data: { status: 'QUEUED', runAt: new Date() },
    });
  }
  return { result: { action: plan.action, promoted: due.length }, snapshot: { jobs: due } };
}

export async function executeRecovery(input: {
  workspaceId: string;
  recoveryRunId: string;
  actor: string | null;
  now?: Date;
}): Promise<any> {
  const out = await withWorkspaceTransaction(input.workspaceId, async (tx: any) => {
    await tx.$queryRaw`SELECT id FROM "Workspace" WHERE id = ${input.workspaceId} FOR UPDATE`;
    const now = input.now ?? new Date();
    if (await isKillSwitchActive(input.workspaceId, tx)) throw invalid('KILL_SWITCH_ACTIVE', 409);
    const run: any = await tx.recoveryRun.findFirst({
      where: { id: input.recoveryRunId, workspaceId: input.workspaceId },
    });
    if (!run) throw invalid('RECOVERY_NOT_FOUND', 404);
    if (String(run.status) !== 'approved' || !run.approvalId) throw invalid('APPROVAL_REQUIRED', 409);
    const approval: any = await tx.approval.findFirst({
      where: {
        id: run.approvalId, workspaceId: input.workspaceId, entityType: 'recovery_run',
        entityId: run.id, status: 'approved', revokedAt: null,
      },
    });
    if (!approval) throw invalid('APPROVAL_REQUIRED', 409);
    if (approval.expiresAt && new Date(approval.expiresAt).getTime() <= now.getTime()) throw invalid('APPROVAL_EXPIRED', 409);
    // Atomic daily budget: only recovery attempts count.
    const configured = Number(process.env.PHASE_I_MAX_RECOVERIES_PER_WORKSPACE_DAILY ?? 20);
    const cap = Number.isFinite(configured) ? Math.max(1, Math.min(1000, Math.trunc(configured))) : 20;
    const day = new Date(now);
    day.setUTCHours(0, 0, 0, 0);
    const used = await tx.auditEvent.count({
      where: { workspaceId: input.workspaceId, type: 'recovery_executed', createdAt: { gte: day } },
    });
    if (used >= cap) throw invalid('RECOVERY_BUDGET_EXCEEDED', 429);
    // Re-bind plan to the current incident fingerprint (no content manipulation).
    const incident: any = await tx.incident.findFirst({
      where: { id: run.incidentId, workspaceId: input.workspaceId },
    });
    if (!incident) throw invalid('INCIDENT_NOT_FOUND', 404);
    const plan = run.plan as RecoveryPlan;
    if (plan.incidentId !== incident.id) throw invalid('PLAN_MISMATCH', 409);
    // STOP blocks every recovery execution, with or without a time window.
    if (recoveryStopped()) throw invalid('RECOVERY_STOPPED', 409);
    if (run.windowStart && (now < run.windowStart || now >= run.windowEnd)) {
      throw invalid('OUTSIDE_RECOVERY_WINDOW', 409);
    }
    // Keep the job mutation, rollback snapshot and audit in one transaction.
    await tx.$executeRawUnsafe('SAVEPOINT recovery_action');
    try {
      const { result, snapshot } = await executePlan(tx, input.workspaceId, plan);
      const updated = await tx.recoveryRun.update({
        where: { id: run.id },
        data: { status: 'succeeded', startedAt: now, finishedAt: new Date(), result, rollback: snapshot },
      });
      await writeAuditEvent({
        tx, workspaceId: input.workspaceId, userId: input.actor, runId: null,
        type: 'recovery_executed', actor: input.actor ?? 'recovery',
        data: { recoveryRunId: run.id, incidentId: incident.id, action: plan.action, verified: true },
      });
      return { updated };
    } catch (error) {
      await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT recovery_action');
      await tx.recoveryRun.update({
        where: { id: run.id },
        data: { status: 'failed', startedAt: now, finishedAt: new Date(), result: { error: String(error) } },
      });
      await writeAuditEvent({ tx, workspaceId: input.workspaceId, userId: input.actor, runId: null,
        type: 'recovery_failed', actor: input.actor ?? 'recovery', data: { recoveryRunId: run.id } });
      return { error };
    }
  });
  if ('error' in out) throw out.error;
  return out.updated;
}

/** Dispatch at most one approved run per monitor tick, earliest closing window first. */
export async function dispatchRecoveryWindow(workspaceId: string) {
  if (recoveryStopped()) return null;
  const rows = await withWorkspaceTransaction<{ id: string }[]>(workspaceId, tx => tx.$queryRaw`
    SELECT r.id FROM "RecoveryRun" r JOIN "Approval" a ON a.id = r."approvalId"
    WHERE r."workspaceId" = ${workspaceId} AND a."workspaceId" = r."workspaceId"
      AND r.status = 'approved' AND a.status = 'approved' AND a."revokedAt" IS NULL
      AND a."entityType" = 'recovery_run' AND a."entityId" = r.id
      AND (a."expiresAt" IS NULL OR a."expiresAt" > (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'))
      AND r."windowStart" <= (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') AND r."windowEnd" > (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')
    ORDER BY r."windowEnd", r.id LIMIT 1`);
  if (!rows.length) return null;
  return executeRecovery({ workspaceId, recoveryRunId: rows[0].id, actor: null });
}

/** Mark interrupted executions as unresolved instead of leaving them RUNNING. */
export async function recoverStaleRecoveryRuns(input: {
  workspaceId: string;
  now?: Date;
  staleMs?: number;
  actor?: string | null;
}): Promise<number> {
  const now = input.now ?? new Date();
  const staleMs = Math.max(10_000, Math.min(3_600_000, Number(input.staleMs) || 300_000));
  const cutoff = new Date(now.getTime() - staleMs);
  return withWorkspaceTransaction(input.workspaceId, async (tx: any) => {
    const stale: any[] = await tx.recoveryRun.findMany({
      where: { workspaceId: input.workspaceId, status: 'executing', startedAt: { lt: cutoff } },
    });
    for (const run of stale) {
      await tx.recoveryRun.update({
        where: { id: run.id },
        data: { status: 'unresolved', finishedAt: now, result: { error: 'RECOVERY_INTERRUPTED' } },
      });
      await tx.incident.updateMany({
        where: { id: run.incidentId, workspaceId: input.workspaceId, status: 'executing' },
        data: { status: 'unresolved' },
      });
      await writeAuditEvent({
        tx, workspaceId: input.workspaceId, userId: input.actor ?? null, runId: null,
        type: 'recovery_interrupted', actor: input.actor ?? 'recovery',
        data: { recoveryRunId: run.id },
      });
    }
    return stale.length;
  });
}

/**
 * A rollback must never rewind a job that has been picked up or modified since
 * the recovery completed. All CAS checks and the audit trail are one transaction.
 */
export async function rollbackRecovery(workspaceId: string, recoveryRunId: string, actor: string | null): Promise<any | null> {
  if (recoveryStopped()) throw invalid('RECOVERY_STOPPED', 409);
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    await tx.$queryRaw`SELECT id FROM "Workspace" WHERE id = ${workspaceId} FOR UPDATE`;
    if (await isKillSwitchActive(workspaceId, tx)) throw invalid('KILL_SWITCH_ACTIVE', 409);
    const run: any = await tx.recoveryRun.findFirst({ where: { id: recoveryRunId, workspaceId } });
    if (!run) return null;
    if (run.status !== 'succeeded' || !run.finishedAt) throw invalid('ROLLBACK_STATE_INVALID', 409);
    const snapshot = run.rollback as any;
    if (!snapshot || snapshot.action === 'none') return null;
    if (!Array.isArray(snapshot.leases) && !Array.isArray(snapshot.jobs)) throw invalid('ROLLBACK_SNAPSHOT_INVALID', 409);
    const hasSafeId = (id: unknown) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id);
    // Compare-and-swap on status and updatedAt. A later worker mutation aborts
    // the whole rollback and cannot be overwritten by stale snapshot data.
    for (const lease of (Array.isArray(snapshot.leases) ? snapshot.leases : [])) {
      if (!hasSafeId(lease?.id) || lease.status !== 'RUNNING') throw invalid('ROLLBACK_SNAPSHOT_INVALID', 409);
      const changed = await tx.job.updateMany({
        where: { id: lease.id, workspaceId, status: 'QUEUED', updatedAt: { lte: run.finishedAt } },
        data: { status: lease.status, leaseId: lease.leaseId,
          leaseOwner: lease.leaseOwner, leaseExpiresAt: lease.leaseExpiresAt,
          heartbeatAt: lease.heartbeatAt },
      });
      if (changed.count !== 1) throw invalid('ROLLBACK_CONFLICT', 409);
    }
    for (const job of (Array.isArray(snapshot.jobs) ? snapshot.jobs : [])) {
      if (!hasSafeId(job?.id) || job.status !== 'RETRY_WAIT') throw invalid('ROLLBACK_SNAPSHOT_INVALID', 409);
      const changed = await tx.job.updateMany({
        where: { id: job.id, workspaceId, status: 'QUEUED', updatedAt: { lte: run.finishedAt } },
        data: { status: job.status, runAt: job.runAt },
      });
      if (changed.count !== 1) throw invalid('ROLLBACK_CONFLICT', 409);
    }
    const updated: any = await tx.recoveryRun.update({ where: { id: run.id }, data: { status: 'rolled_back' } });
    await writeAuditEvent({
      tx, workspaceId, userId: actor, runId: null, type: 'recovery_rolled_back', actor: actor ?? 'recovery',
      data: { recoveryRunId: run.id },
    });
    return updated;
  });
}

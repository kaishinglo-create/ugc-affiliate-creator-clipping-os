import { prisma, withWorkspaceTransaction } from './db.js';
import { redactData } from './redaction.js';

export type AuditEventInput = {
  workspaceId?: string | null;
  userId?: string | null;
  runId?: string | null;
  type: string;
  actor?: string | null;
  data?: unknown;
  tx?: any;
  /** Explicit opt-in for NULL-workspace system audit. Missing/invalid workspaceId alone is rejected. */
  system?: boolean;
};

export const SYSTEM_AUDIT_WORKSPACE_CONTEXT = '__system_audit__';
const WORKSPACE_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

export async function withSystemAuditTransaction<T>(work: (tx: any) => Promise<T>): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`select set_config('app.current_workspace_id', $1, true)`, SYSTEM_AUDIT_WORKSPACE_CONTEXT);
    await tx.$executeRawUnsafe(`select enable_system_audit_context()`);
    return work(tx);
  });
}

export async function writeAuditEvent(input: AuditEventInput) {
  const rawWorkspaceId = input.workspaceId;
  const workspaceId = typeof rawWorkspaceId === 'string' && rawWorkspaceId.length > 0 ? rawWorkspaceId : null;
  const explicitSystem = input.system === true;

  if (workspaceId && !WORKSPACE_ID_RE.test(workspaceId)) {
    throw new Error('INVALID_AUDIT_WORKSPACE_ID');
  }
  if (workspaceId && explicitSystem) {
    throw new Error('AUDIT_SCOPE_AMBIGUOUS');
  }
  if (!workspaceId && !explicitSystem) {
    // Fail closed: missing/empty/invalid workspaceId must NOT silently become system audit.
    throw new Error('AUDIT_WORKSPACE_ID_REQUIRED');
  }

  const data = {
    workspaceId,
    userId: input.userId ?? null,
    runId: input.runId ?? null,
    type: input.type,
    actor: input.actor ?? null,
    data: input.data === undefined ? null : (redactData(input.data) as any),
  };

  if (input.tx) {
    return input.tx.auditEvent.create({ data });
  }

  if (workspaceId) {
    return withWorkspaceTransaction(workspaceId, async (tx) => tx.auditEvent.create({ data }));
  }

  // Explicit system/global audit event (no workspace scope). Uses explicit system context,
  // never a superuser/bypass path. Session variable alone is insufficient (DB function gate).
  return withSystemAuditTransaction(async (tx) => tx.auditEvent.create({ data }));
}

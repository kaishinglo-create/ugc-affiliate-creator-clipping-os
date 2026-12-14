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
};

export const SYSTEM_AUDIT_WORKSPACE_CONTEXT = '__system_audit__';

export async function withSystemAuditTransaction<T>(work: (tx: any) => Promise<T>): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`select set_config('app.current_workspace_id', $1, true)`, SYSTEM_AUDIT_WORKSPACE_CONTEXT);
    return work(tx);
  });
}

export async function writeAuditEvent(input: AuditEventInput) {
  const workspaceId = typeof input.workspaceId === 'string' && input.workspaceId.length > 0 ? input.workspaceId : null;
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

  // Global/system audit event (no workspace scope). Uses explicit system context,
  // never a superuser/bypass path.
  return withSystemAuditTransaction(async (tx) => tx.auditEvent.create({ data }));
}

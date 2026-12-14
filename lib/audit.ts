import { randomUUID } from 'node:crypto';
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

const WORKSPACE_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

export async function writeSystemAuditEvent(input: Omit<AuditEventInput, 'workspaceId' | 'system' | 'tx'> & { workspaceId?: null; system: true; tx?: never }) {
  const id = randomUUID();
  const data = input.data === undefined ? null : redactData(input.data);
  await prisma.$executeRawUnsafe(
    `SELECT write_system_audit_event($1,$2,$3,$4,$5,$6::jsonb)`,
    id,
    input.type,
    input.actor ?? null,
    input.userId ?? null,
    input.runId ?? null,
    data === null ? null : JSON.stringify(data),
  );
  return { id, workspaceId: null, userId: input.userId ?? null, runId: input.runId ?? null, type: input.type, actor: input.actor ?? null, data };
}

export async function readSystemAuditEvents(id?: string) {
  const rows = await prisma.$queryRawUnsafe(
    `SELECT * FROM read_system_audit_events($1)`,
    id ?? null,
  );
  return rows as any[];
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

  if (explicitSystem) {
    if (input.tx) throw new Error('SYSTEM_AUDIT_TX_NOT_SUPPORTED');
    return writeSystemAuditEvent({ ...input, workspaceId: null, system: true } as any);
  }

  if (input.tx) {
    return input.tx.auditEvent.create({ data });
  }

  return withWorkspaceTransaction(workspaceId!, async (tx) => tx.auditEvent.create({ data }));
}

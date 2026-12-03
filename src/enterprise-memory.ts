/**
 * Phase L.4 — enterprise memory.
 *
 * Long-term workspace knowledge with mandatory provenance, retention and
 * department visibility. It reuses the existing workspace transaction, RLS,
 * department registry and audit writer. No vector store, second database or
 * external embedding provider is introduced.
 */
import { z } from 'zod';
import { withWorkspaceTransaction } from '../lib/db.js';
import { writeAuditEvent } from '../lib/audit.js';
import { DEPARTMENT_KEYS } from './orchestration.js';
import { stableStringify } from './skill-versioning.js';

const MEMORY_KEY_RE = /^[a-z0-9][a-z0-9_.-]{1,63}$/;
const MAX_CONTENT_BYTES = 64_000;
const SECRET_RE = /"(?:apiKey|secret|password|token|privateKey|accessToken|refreshToken|clientSecret)"\s*:/i;

const memoryInput = z.object({
  key: z.string().trim().regex(MEMORY_KEY_RE),
  content: z.record(z.string(), z.unknown()),
  sourceType: z.enum(['stored_rows', 'orchestration', 'skill', 'research', 'manual']),
  sourceId: z.string().trim().max(120).nullish(),
  provenance: z.object({
    source: z.string().trim().min(1).max(200),
    evidence: z.array(z.string().trim().max(300)).max(20).optional(),
    recordedAt: z.string().max(40).optional(),
  }),
  visibility: z.enum(['workspace', 'department']).default('workspace'),
  allowedDepartments: z.array(z.string().trim()).max(20).default([]),
  sensitivity: z.enum(['public', 'internal', 'confidential']).default('internal'),
  retentionUntil: z.iso.datetime({ offset: true }).nullish(),
}).superRefine((value, context) => {
  if (value.visibility === 'department') {
    if (value.allowedDepartments.length === 0) {
      context.addIssue({ code: 'custom', message: 'DEPARTMENT_VISIBILITY_REQUIRES_ALLOWLIST' });
    }
    for (const department of value.allowedDepartments) {
      if (!(DEPARTMENT_KEYS as readonly string[]).includes(department)) {
        context.addIssue({ code: 'custom', message: `UNKNOWN_DEPARTMENT:${department}` });
      }
    }
  }
  if (value.retentionUntil && new Date(value.retentionUntil).getTime() <= Date.now()) {
    context.addIssue({ code: 'custom', message: 'RETENTION_MUST_BE_FUTURE' });
  }
});

export type MemoryInput = z.infer<typeof memoryInput>;

export class EnterpriseMemoryError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = 'EnterpriseMemoryError';
  }
}

function invalid(code: string, message: string): EnterpriseMemoryError {
  return new EnterpriseMemoryError(code, message);
}

function parse(input: unknown): MemoryInput {
  try {
    return memoryInput.parse(input);
  } catch (error) {
    const message = error instanceof z.ZodError
      ? (error.issues[0]?.message ?? 'INVALID_MEMORY_INPUT')
      : 'INVALID_MEMORY_INPUT';
    throw invalid(message.startsWith('UNKNOWN_DEPARTMENT') ? 'UNKNOWN_DEPARTMENT' : 'INVALID_MEMORY_INPUT', message);
  }
}

function validateContent(content: unknown): Record<string, unknown> {
  const serialized = stableStringify(content);
  if (Buffer.byteLength(serialized) > MAX_CONTENT_BYTES) {
    throw invalid('CONTENT_TOO_LARGE', `Memory content exceeds ${MAX_CONTENT_BYTES} bytes`);
  }
  if (SECRET_RE.test(serialized)) throw invalid('CONTENT_SECRETS_FORBIDDEN', 'Memory content must not contain secret fields');
  return content as Record<string, unknown>;
}

export function memoryVisible(memory: any, departmentKey?: string | null, allDepartments = false): boolean {
  if (!memory) return false;
  if (memory.visibility === 'workspace') return true;
  // `allDepartments` is derived from an authenticated operator role, never
  // from a request parameter.
  if (allDepartments) return true;
  if (!departmentKey) return false;
  const allowed = Array.isArray(memory.allowedDepartments) ? memory.allowedDepartments : [];
  return allowed.includes(departmentKey);
}

/** Derive the ACL scope from an authenticated membership role. */
export function memoryScopeForRole(role: string | null | undefined): { departmentKey: string | null; allDepartments: boolean } {
  return { departmentKey: null, allDepartments: role === 'OWNER' || role === 'ADMIN' };
}

export async function recordMemory(
  workspaceId: string,
  input: unknown,
  actor: string | null = null,
): Promise<any> {
  const parsed = parse(input);
  const content = validateContent(parsed.content);
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    const duplicate = await tx.enterpriseMemory.findFirst({ where: { workspaceId, key: parsed.key } });
    if (duplicate) throw invalid('DUPLICATE_MEMORY_KEY', 'A memory with this key already exists');
    const row = await tx.enterpriseMemory.create({
      data: {
        workspaceId,
        key: parsed.key,
        content,
        sourceType: parsed.sourceType,
        sourceId: parsed.sourceId ?? null,
        provenance: parsed.provenance,
        visibility: parsed.visibility,
        allowedDepartments: parsed.allowedDepartments,
        sensitivity: parsed.sensitivity,
        retentionUntil: parsed.retentionUntil ? new Date(parsed.retentionUntil) : null,
        createdBy: actor,
      },
    });
    await writeAuditEvent({
      workspaceId, userId: actor, actor, type: 'memory_recorded',
      data: { memoryId: row.id, key: row.key, sourceType: row.sourceType, sensitivity: row.sensitivity }, tx,
    });
    return row;
  });
}

export async function queryMemory(
  workspaceId: string,
  options: { departmentKey?: string | null; allDepartments?: boolean; key?: string; includeSuperseded?: boolean } = {},
): Promise<any[]> {
  const rows: any[] = await withWorkspaceTransaction(workspaceId, (tx: any) =>
    tx.enterpriseMemory.findMany({
      where: {
        workspaceId,
        ...(options.key ? { key: options.key } : {}),
        ...(options.includeSuperseded ? {} : { supersededById: null }),
      },
      orderBy: { createdAt: 'desc' },
    }),
  );
  const visible = rows.filter((row) => memoryVisible(row, options.departmentKey, options.allDepartments === true));
  await withWorkspaceTransaction(workspaceId, (tx: any) => writeAuditEvent({
    workspaceId, userId: options.departmentKey ?? null, actor: options.departmentKey ?? null,
    type: 'memory_queried',
    data: { returned: visible.length, scanned: rows.length, departmentKey: options.departmentKey ?? null },
    tx,
  }));
  return visible;
}

export async function getMemory(
  workspaceId: string,
  id: string,
  departmentKey?: string | null,
  allDepartments = false,
): Promise<any | null> {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
  const row: any = await withWorkspaceTransaction(workspaceId, (tx: any) =>
    tx.enterpriseMemory.findFirst({ where: { id, workspaceId } }),
  );
  const visible = memoryVisible(row, departmentKey, allDepartments);
  await withWorkspaceTransaction(workspaceId, (tx: any) => writeAuditEvent({
    workspaceId, userId: departmentKey ?? null, actor: departmentKey ?? null,
    type: visible ? 'memory_read' : 'memory_denied',
    data: { memoryId: id, visible }, tx,
  }));
  return visible ? row : null;
}

export async function supersedeMemory(
  workspaceId: string,
  id: string,
  input: unknown,
  actor: string | null = null,
  departmentKey?: string | null,
  allDepartments = false,
): Promise<any | null> {
  const parsed = parse(input);
  const content = validateContent(parsed.content);
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    const old: any = await tx.enterpriseMemory.findFirst({ where: { id, workspaceId } });
    // Same role-derived visibility rule as read paths: the caller never
    // supplies the scope, and operators see department rows.
    if (!old || !memoryVisible(old, departmentKey, allDepartments)) return null;
    if (old.key === parsed.key) throw invalid('DUPLICATE_MEMORY_KEY', 'Superseding memory needs a distinct key');
    const created: any = await tx.enterpriseMemory.create({
      data: {
        workspaceId,
        key: parsed.key,
        content,
        sourceType: parsed.sourceType,
        sourceId: parsed.sourceId ?? null,
        provenance: parsed.provenance,
        visibility: parsed.visibility,
        allowedDepartments: parsed.allowedDepartments,
        sensitivity: parsed.sensitivity,
        retentionUntil: parsed.retentionUntil ? new Date(parsed.retentionUntil) : null,
        createdBy: actor,
      },
    });
    await tx.enterpriseMemory.update({ where: { id: old.id }, data: { supersededById: created.id } });
    await writeAuditEvent({
      workspaceId, userId: actor, actor, type: 'memory_superseded',
      data: { previousId: old.id, memoryId: created.id, key: created.key }, tx,
    });
    return created;
  });
}

export async function purgeExpiredMemory(
  workspaceId: string,
  now: Date = new Date(),
  actor: string | null = null,
): Promise<number> {
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    const result = await tx.enterpriseMemory.deleteMany({
      where: { workspaceId, retentionUntil: { lte: now } },
    });
    await writeAuditEvent({
      workspaceId, userId: actor, actor, type: 'memory_purged',
      data: { removed: result.count, at: now.toISOString() }, tx,
    });
    return result.count;
  });
}

export async function retentionReport(workspaceId: string): Promise<Record<string, number>> {
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    const [total, withRetention, expired, noRetention] = await Promise.all([
      tx.enterpriseMemory.count({ where: { workspaceId } }),
      tx.enterpriseMemory.count({ where: { workspaceId, retentionUntil: { not: null } } }),
      tx.enterpriseMemory.count({ where: { workspaceId, retentionUntil: { lte: new Date() } } }),
      tx.enterpriseMemory.count({ where: { workspaceId, retentionUntil: null } }),
    ]);
    return { total, withRetention, expired, noRetention };
  });
}

export function memoryErrorStatus(error: unknown): number {
  if (error instanceof EnterpriseMemoryError) {
    if (error.code === 'DUPLICATE_MEMORY_KEY') return 409;
    if (error.code === 'NOT_FOUND') return 404;
    return 400;
  }
  return 500;
}

export function memoryErrorBody(error: unknown): { error: string; message?: string } {
  if (error instanceof EnterpriseMemoryError) return { error: error.code, message: error.message };
  return { error: 'MEMORY_FAILED' };
}

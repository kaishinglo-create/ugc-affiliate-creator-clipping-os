/**
 * Phase L.5 — explicit knowledge transfer between two agents in one workspace.
 *
 * It references existing EnterpriseMemory / SkillVersion rows and never copies
 * them. It reuses the workspace transaction, RLS, agent registry, audit writer
 * and governance gate; no second runtime, queue or knowledge store is added.
 */
import { z } from 'zod';
import { withWorkspaceTransaction } from '../lib/db.js';
import { writeAuditEvent } from '../lib/audit.js';
import { isKillSwitchActive } from '../lib/security.js';
import { AGENT_KEYS } from './ai/agents.js';
import { DEPARTMENT_KEYS } from './orchestration.js';
import { memoryVisible } from './enterprise-memory.js';
import { verifyVersionHash } from './skill-versioning.js';

const KEY_RE = /^[a-z0-9][a-z0-9_.-]{1,63}$/;
const isAgentKey = (value: string) => (AGENT_KEYS as readonly string[]).includes(value);

const transferInput = z.object({
  key: z.string().trim().regex(KEY_RE),
  fromAgentKey: z.string().trim().refine(isAgentKey, 'UNKNOWN_AGENT'),
  toAgentKey: z.string().trim().refine(isAgentKey, 'UNKNOWN_AGENT'),
  memoryId: z.string().trim().max(64).nullish(),
  skillVersionId: z.string().trim().max(64).nullish(),
  note: z.string().trim().max(500).nullish(),
  provenance: z.object({
    source: z.string().trim().min(1).max(200),
    evidence: z.array(z.string().trim().max(300)).max(20).optional(),
  }),
}).refine((value) => Boolean(value.memoryId || value.skillVersionId), 'SOURCE_REQUIRED');

export type KnowledgeTransferInput = z.infer<typeof transferInput>;

export class KnowledgeTransferError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = 'KnowledgeTransferError';
  }
}

function invalid(code: string, message: string): KnowledgeTransferError {
  return new KnowledgeTransferError(code, message);
}

function parse(input: unknown): KnowledgeTransferInput {
  try {
    return transferInput.parse(input);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const code = error.issues.some((issue) => issue.message === 'UNKNOWN_AGENT')
        ? 'UNKNOWN_AGENT'
        : error.issues.some((issue) => issue.message === 'SOURCE_REQUIRED')
          ? 'SOURCE_REQUIRED'
          : 'INVALID_TRANSFER_INPUT';
      throw invalid(code, code);
    }
    throw invalid('INVALID_TRANSFER_INPUT', 'INVALID_TRANSFER_INPUT');
  }
}

function targetDepartment(agentKey: string): string | null {
  return (DEPARTMENT_KEYS as readonly string[]).includes(agentKey) ? agentKey : null;
}

async function assertSourceVisible(tx: any, workspaceId: string, row: any, department: string | null): Promise<void> {
  if (row.memoryId) {
    const memory: any = await tx.enterpriseMemory.findFirst({
      where: { id: row.memoryId, workspaceId },
    });
    if (!memory) throw invalid('INVALID_SOURCE', 'Memory does not exist in this workspace');
    if (!memoryVisible(memory, department)) {
      throw invalid('TARGET_NOT_AUTHORIZED', 'Target agent cannot read this memory');
    }
    if (memory.supersededById) throw invalid('SOURCE_SUPERSEDED', 'Memory has been superseded');
    return;
  }
  const version: any = await tx.skillVersion.findFirst({
    where: { id: row.skillVersionId, workspaceId },
  });
  if (!version) throw invalid('INVALID_SOURCE', 'Skill version does not exist in this workspace');
  if (!verifyVersionHash(version)) throw invalid('SOURCE_HASH_MISMATCH', 'Skill version hash does not match');
}

export async function proposeTransfer(
  workspaceId: string,
  input: unknown,
  actor: string | null = null,
): Promise<any> {
  const parsed = parse(input);
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    if (await isKillSwitchActive(workspaceId, tx)) {
      throw invalid('KILL_SWITCH_ACTIVE', 'Governance kill switch is active');
    }
    const duplicate = await tx.knowledgeTransfer.findFirst({ where: { workspaceId, key: parsed.key } });
    if (duplicate) throw invalid('DUPLICATE_TRANSFER_KEY', 'A transfer with this key already exists');
    await assertSourceVisible(tx, workspaceId, parsed, targetDepartment(parsed.toAgentKey));

    const row = await tx.knowledgeTransfer.create({
      data: {
        workspaceId,
        key: parsed.key,
        fromAgentKey: parsed.fromAgentKey,
        toAgentKey: parsed.toAgentKey,
        memoryId: parsed.memoryId ?? null,
        skillVersionId: parsed.skillVersionId ?? null,
        note: parsed.note ?? null,
        provenance: parsed.provenance,
        status: 'proposed',
        createdBy: actor,
      },
    });
    await writeAuditEvent({
      workspaceId, userId: actor, actor, type: 'knowledge_transfer_proposed',
      data: {
        transferId: row.id, from: parsed.fromAgentKey, to: parsed.toAgentKey,
        memoryId: row.memoryId, skillVersionId: row.skillVersionId,
      },
      tx,
    });
    return row;
  });
}

export async function listTransfers(
  workspaceId: string,
  options: { agentKey?: string; status?: string } = {},
): Promise<any[]> {
  return withWorkspaceTransaction(workspaceId, (tx: any) =>
    tx.knowledgeTransfer.findMany({
      where: {
        workspaceId,
        ...(options.agentKey ? { OR: [{ fromAgentKey: options.agentKey }, { toAgentKey: options.agentKey }] } : {}),
        ...(options.status ? { status: options.status } : {}),
      },
      orderBy: { createdAt: 'desc' },
    }),
  );
}

export async function getTransfer(workspaceId: string, id: string): Promise<any | null> {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
  return withWorkspaceTransaction(workspaceId, (tx: any) =>
    tx.knowledgeTransfer.findFirst({ where: { id, workspaceId } }),
  );
}

export async function decideTransfer(
  workspaceId: string,
  id: string,
  accept: boolean,
  actor: string | null = null,
): Promise<any | null> {
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    if (await isKillSwitchActive(workspaceId, tx)) {
      throw invalid('KILL_SWITCH_ACTIVE', 'Governance kill switch is active');
    }
    const row: any = await tx.knowledgeTransfer.findFirst({ where: { id, workspaceId } });
    if (!row) return null;
    if (row.status !== 'proposed') throw invalid('CONFLICT', 'Transfer was already decided');
    await assertSourceVisible(tx, workspaceId, row, targetDepartment(row.toAgentKey));

    const updated: any = await tx.knowledgeTransfer.update({
      where: { id: row.id },
      data: { status: accept ? 'accepted' : 'rejected', decidedBy: actor, decidedAt: new Date() },
    });
    await writeAuditEvent({
      workspaceId, userId: actor, actor,
      type: accept ? 'knowledge_transfer_accepted' : 'knowledge_transfer_rejected',
      data: { transferId: row.id, from: row.fromAgentKey, to: row.toAgentKey }, tx,
    });
    return updated;
  });
}

export function transferErrorStatus(error: unknown): number {
  if (error instanceof KnowledgeTransferError) {
    if (error.code === 'DUPLICATE_TRANSFER_KEY' || error.code === 'CONFLICT') return 409;
    if (error.code === 'NOT_FOUND') return 404;
    return 400;
  }
  return 500;
}

export function transferErrorBody(error: unknown): { error: string; message?: string } {
  if (error instanceof KnowledgeTransferError) return { error: error.code, message: error.message };
  return { error: 'KNOWLEDGE_TRANSFER_FAILED' };
}

/**
 * Phase L.9 — runtime consumer for versioned skills, enterprise memory and
 * accepted knowledge transfers. These artefacts are no longer a passive audit
 * ledger: the agent runtime loads them from the same workspace-scoped Prisma
 * models, validates them again at read time and records what was applied.
 *
 * No new database, no new runtime, no external embedding or paid provider.
 */
import { withWorkspaceTransaction } from '../lib/db.js';
import { writeAuditEvent } from '../lib/audit.js';
import { newSpan, trace } from './qa-trace.js';
import { verifyVersionHash } from './skill-versioning.js';
import { getLatestEvaluation } from './skill-evaluation.js';
import { memoryVisible } from './enterprise-memory.js';
import { DEPARTMENT_KEYS } from './agent-registry.js';

const ALLOWED_BEHAVIOUR_STEPS = new Set([
  'normalize', 'rank', 'summarize', 'classify', 'validate', 'format', 'dedupe', 'score',
]);
const EXTERNAL_EFFECT_KEYS = ['url', 'endpoint', 'publish', 'fetch', 'network', 'webhook', 'apiCall', 'httpRequest', 'destination'];

export type RuntimeSkill = { capability?: string; key: string; version: number; payload: Record<string, unknown>; steps: string[] };

/** Behaviour check: only deterministic local transform steps may be executed. */
export function evaluateSkillBehaviour(payload: Record<string, unknown>): { ok: boolean; reason: string; steps: string[] } {
  const serialized = JSON.stringify(payload);
  if (EXTERNAL_EFFECT_KEYS.some((key) => serialized.includes(`"${key}"`))) {
    return { ok: false, reason: 'EXTERNAL_EFFECT_FORBIDDEN', steps: [] };
  }
  const steps = Array.isArray(payload.steps) ? payload.steps.map((step) => String(step)) : [];
  if (!steps.length || steps.length > 32 || steps.some((step) => !ALLOWED_BEHAVIOUR_STEPS.has(step))) {
    return { ok: false, reason: 'UNSUPPORTED_BEHAVIOUR', steps: [] };
  }
  return { ok: true, reason: 'LOCAL_DETERMINISTIC_BEHAVIOUR', steps };
}

async function activeVersionFor(tx: any, workspaceId: string, skillId: string): Promise<any | null> {
  return tx.skillVersion.findFirst({
    where: { workspaceId, skillId, status: 'ACTIVE' },
    orderBy: { version: 'desc' },
  });
}

/**
 * Resolve only ACTIVE versions whose hash, dependencies, evaluation and local
 * behaviour still pass at read time. A manipulated or stale version is skipped
 * and never influences an agent decision.
 */
export async function loadActiveSkills(
  workspaceId: string,
  departmentKey: string,
  actor: string | null = null,
): Promise<RuntimeSkill[]> {
  const span = newSpan();
  const resolved: RuntimeSkill[] = [];
  try {
    await withWorkspaceTransaction(workspaceId, async (tx: any) => {
      const skills: any[] = await tx.skill.findMany({ where: { workspaceId, enabled: true } });
      const byKey = new Map(skills.map((skill) => [skill.key, skill]));
      const relevant = skills.filter((skill) => String(skill.capability).split('.')[0] === departmentKey
        || String(skill.capability) === departmentKey);
      for (const skill of relevant) {
        const version = await activeVersionFor(tx, workspaceId, skill.id);
        if (!version || !verifyVersionHash(version)) continue;
        const evaluation = await getLatestEvaluation(workspaceId, skill.id, version.version);
        if (!evaluation || evaluation.outcome !== 'passed') continue;
        const dependencies: any[] = Array.isArray(version.dependencies) ? version.dependencies : [];
        const validateDependencies = async (items: any[], ancestors: Set<string>): Promise<boolean> => {
          if (ancestors.size > 32 || items.length > 64) return false;
          for (const dependency of items) {
            const target = byKey.get(String(dependency?.key));
            if (!target || ancestors.has(target.id)) return false;
            const active = await activeVersionFor(tx, workspaceId, target.id);
            if (!active || !verifyVersionHash(active)
              || (dependency.version != null && (!Number.isSafeInteger(dependency.version) || dependency.version !== active.version))
              || !evaluateSkillBehaviour((active.payload ?? {}) as Record<string, unknown>).ok) return false;
            const evaluation = await getLatestEvaluation(workspaceId, target.id, active.version);
            if (evaluation?.outcome !== 'passed') return false;
            if (++visitedDependencies > 256) return false;
            if (!await validateDependencies(Array.isArray(active.dependencies) ? active.dependencies : [], new Set([...ancestors, target.id]))) return false;
          }
          return true;
        };
        let visitedDependencies = 0;
        const dependenciesOk = await validateDependencies(dependencies, new Set<string>([skill.id]));
        if (!dependenciesOk) continue;
        const payload = (version.payload ?? {}) as Record<string, unknown>;
        const behaviour = evaluateSkillBehaviour(payload);
        if (!behaviour.ok) continue;
        resolved.push({ capability: String(skill.capability), key: skill.key, version: version.version, payload, steps: behaviour.steps });
      }
      if (resolved.length) {
        await writeAuditEvent({
          workspaceId, userId: actor, actor, type: 'skill_runtime_loaded',
          data: { departmentKey, skills: resolved.map((skill) => ({ key: skill.key, version: skill.version, steps: skill.steps })) }, tx,
        });
      }
    });
  } catch (error) {
    trace('skill_runtime.unavailable', { span, workspaceId, error: error instanceof Error ? error.message.slice(0, 200) : 'unknown' });
    return [];
  }
  return resolved;
}

/** Visible memory is a decision input, not an executable instruction. */
export async function loadMemoryContext(
  workspaceId: string,
  departmentKey: string,
  allDepartments = false,
  actor: string | null = null,
): Promise<{ key: string; sourceType: string; provenance: unknown; sensitivity: string }[]> {
  try {
    const rows: any[] = await withWorkspaceTransaction(workspaceId, (tx: any) =>
      tx.enterpriseMemory.findMany({
        where: { workspaceId, supersededById: null },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }));
    const now = Date.now();
    const visible = rows
      .filter((row) => !row.retentionUntil || new Date(row.retentionUntil).getTime() > now)
      .filter((row) => memoryVisible(row, departmentKey, allDepartments))
      .map((row) => ({ key: row.key, sourceType: row.sourceType, provenance: row.provenance, sensitivity: row.sensitivity }));
    if (visible.length) {
      await withWorkspaceTransaction(workspaceId, (tx: any) => writeAuditEvent({
        workspaceId, userId: actor, actor, type: 'memory_runtime_loaded',
        data: { departmentKey, keys: visible.map((row) => row.key), count: visible.length }, tx,
      }));
    }
    return visible;
  } catch (error) {
    trace('memory_runtime.unavailable', { span: newSpan(), workspaceId, error: error instanceof Error ? error.message.slice(0, 200) : 'unknown' });
    return [];
  }
}

/** Accepted transfers are a real input to the receiving agent in this workspace. */
export async function loadAcceptedTransfers(
  workspaceId: string,
  toAgentKey: string,
  actor: string | null = null,
): Promise<{ id: string; memoryKey: string | null; skillVersionId: string | null }[]> {
  try {
    const result = await withWorkspaceTransaction(workspaceId, async (tx: any) => {
      const rows: any[] = await tx.knowledgeTransfer.findMany({
        where: { workspaceId, status: 'accepted', toAgentKey },
        orderBy: { decidedAt: 'desc' },
        take: 25,
      });
      const transfers = rows.map((row) => ({
        id: row.id,
        memoryKey: row.memoryId ?? null,
        skillVersionId: row.skillVersionId ?? null,
      }));
      if (transfers.length) {
        await writeAuditEvent({
          workspaceId, userId: actor, actor, type: 'knowledge_transfer_consumed',
          data: { toAgentKey, transferIds: transfers.map((transfer) => transfer.id) }, tx,
        });
      }
      return transfers;
    });
    return result;
  } catch (error) {
    trace('transfer_runtime.unavailable', { span: newSpan(), workspaceId, error: error instanceof Error ? error.message.slice(0, 200) : 'unknown' });
    return [];
  }
}

export function isDepartmentKey(value: string): boolean {
  return (DEPARTMENT_KEYS as readonly string[]).includes(value);
}

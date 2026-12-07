/**
 * Phase L.2 — skill versioning and dependency validation.
 *
 * Versions are immutable records bound to a SHA-256 hash of their canonical
 * payload. Dependencies are resolved only inside the same workspace; missing,
 * cyclic or foreign dependencies are rejected. No second scheduler, agent
 * runtime or audit pipeline is introduced.
 */
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { withWorkspaceTransaction } from '../lib/db.js';
import { writeAuditEvent } from '../lib/audit.js';
import { SKILL_KEY_RE } from './skill-registry.js';

const dependencySchema = z.object({
  key: z.string().trim().regex(SKILL_KEY_RE),
  version: z.number().int().positive().max(10_000).nullable().optional(),
  workspaceId: z.string().optional(),
});

const versionInput = z.object({
  version: z.number().int().positive().max(10_000),
  payload: z.record(z.string(), z.unknown()),
  dependencies: z.array(dependencySchema).max(20),
});

export type SkillVersionInput = z.infer<typeof versionInput>;

export class SkillVersionError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = 'SkillVersionError';
  }
}

function invalid(code: string, message: string): SkillVersionError {
  return new SkillVersionError(code, message);
}

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  try {
    return schema.parse(input);
  } catch {
    throw invalid('INVALID_VERSION_INPUT', 'Skill version input failed validation');
  }
}

export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') {
    const object = value as Record<string, unknown>;
    return `{${Object.keys(object).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(object[key])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

export function versionHash(
  version: number,
  payload: unknown,
  dependencies: unknown,
): string {
  const normalized = Array.isArray(dependencies)
    ? dependencies.map((dependency: any) => ({
        key: String(dependency?.key ?? ''),
        version: dependency?.version ?? null,
      })).sort((a, b) => a.key.localeCompare(b.key))
    : [];
  return createHash('sha256').update(stableStringify({ version, payload, dependencies: normalized })).digest('hex');
}

export function verifyVersionHash(row: any): boolean {
  return Boolean(row?.contentHash)
    && row.contentHash === versionHash(row.version, row.payload, row.dependencies);
}

function hasCycle(startKey: string, graph: Map<string, string[]>): boolean {
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const visit = (key: string): boolean => {
    if (visiting.has(key)) return true;
    if (visited.has(key)) return false;
    visiting.add(key);
    for (const dependency of graph.get(key) ?? []) {
      if (visit(dependency)) return true;
    }
    visiting.delete(key);
    visited.add(key);
    return false;
  };
  return visit(startKey);
}

export async function createSkillVersion(
  workspaceId: string,
  skillId: string,
  input: unknown,
  actor: string | null = null,
): Promise<any> {
  const parsed = parse(versionInput, input);
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    const skill: any = await tx.skill.findFirst({ where: { id: skillId, workspaceId } });
    if (!skill) throw invalid('NOT_FOUND', 'Skill does not exist in this workspace');

    const duplicate = await tx.skillVersion.findUnique({
      where: { workspaceId_skillId_version: { workspaceId, skillId, version: parsed.version } },
    });
    if (duplicate) throw invalid('DUPLICATE_VERSION', 'This skill version already exists');

    const allSkills: any[] = await tx.skill.findMany({ where: { workspaceId } });
    const byKey = new Map<string, any>(allSkills.map((row) => [row.key, row]));
    for (const dependency of parsed.dependencies) {
      if (dependency.workspaceId && dependency.workspaceId !== workspaceId) {
        throw invalid('CROSS_WORKSPACE_DEPENDENCY', 'Dependencies must stay in the same workspace');
      }
      const target = byKey.get(dependency.key);
      if (!target) throw invalid('MISSING_DEPENDENCY', `Unknown dependency skill: ${dependency.key}`);
      if (dependency.version !== undefined) {
        const found = await tx.skillVersion.findUnique({
          where: {
            workspaceId_skillId_version: {
              workspaceId, skillId: target.id, version: dependency.version,
            },
          },
        });
        if (!found) throw invalid('MISSING_DEPENDENCY_VERSION', 'Referenced skill version does not exist');
      }
    }

    // Build a dependency graph from the latest stored version of every skill,
    // overridden by the version being created for the current skill.
    const graph = new Map<string, string[]>();
    for (const row of allSkills) {
      const latest: any = await tx.skillVersion.findFirst({
        where: { workspaceId, skillId: row.id }, orderBy: { version: 'desc' },
      });
      const deps = Array.isArray(latest?.dependencies) ? latest.dependencies : [];
      graph.set(row.key, deps.map((dependency: any) => String(dependency?.key ?? '')));
    }
    graph.set(skill.key, parsed.dependencies.map((dependency) => dependency.key));
    if (hasCycle(skill.key, graph)) throw invalid('CYCLIC_DEPENDENCY', 'Skill dependency cycle detected');

    const dependencies = parsed.dependencies.map((dependency) => ({
      key: dependency.key, version: dependency.version ?? null,
    }));
    const row = await tx.skillVersion.create({
      data: {
        workspaceId, skillId, version: parsed.version,
        payload: parsed.payload, dependencies,
        contentHash: versionHash(parsed.version, parsed.payload, dependencies),
        status: 'DRAFT', createdBy: actor,
      },
    });
    await writeAuditEvent({
      workspaceId, userId: actor, actor, type: 'skill_version_created',
      data: { skillId, versionId: row.id, version: row.version, contentHash: row.contentHash }, tx,
    });
    return row;
  });
}

export async function listSkillVersions(workspaceId: string, skillId: string): Promise<any[]> {
  return withWorkspaceTransaction(workspaceId, (tx: any) =>
    tx.skillVersion.findMany({
      where: { workspaceId, skillId }, orderBy: { version: 'asc' },
    }),
  );
}

export async function getSkillVersion(
  workspaceId: string,
  skillId: string,
  version: number,
): Promise<any | null> {
  if (!Number.isSafeInteger(version) || version < 1) return null;
  return withWorkspaceTransaction(workspaceId, (tx: any) =>
    tx.skillVersion.findUnique({
      where: { workspaceId_skillId_version: { workspaceId, skillId, version } },
    }),
  );
}

export async function resolveDependencies(
  workspaceId: string,
  skillId: string,
  version: number,
): Promise<any[]> {
  const row = await getSkillVersion(workspaceId, skillId, version);
  if (!row) return [];
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    const out: any[] = [];
    for (const dependency of row.dependencies ?? []) {
      const target: any = await tx.skill.findFirst({
        where: { workspaceId, key: dependency.key },
      });
      let resolvedVersion: number | null = null;
      if (target) {
        if (dependency.version !== null) {
          const exact: any = await tx.skillVersion.findUnique({
            where: {
              workspaceId_skillId_version: {
                workspaceId, skillId: target.id, version: dependency.version,
              },
            },
          });
          resolvedVersion = exact?.version ?? null;
        } else {
          const latest: any = await tx.skillVersion.findFirst({
            where: { workspaceId, skillId: target.id, status: 'ACTIVE' },
          });
          resolvedVersion = latest?.version ?? null;
        }
      }
      out.push({
        key: dependency.key,
        requiredVersion: dependency.version ?? null,
        resolvedVersion,
        source: 'stored_rows',
        status: resolvedVersion === null ? 'NO_ROWS' : 'RESOLVED',
      });
    }
    return out;
  });
}

type ActivationGuardContext = {
  workspaceId: string;
  skillId: string;
  version: number;
  tx: any;
};
type ActivationGuard = (context: ActivationGuardContext) => Promise<{ ok: boolean; reason?: string }>;

const allowActivation: ActivationGuard = async () => ({ ok: true });
let activationGuard: ActivationGuard = allowActivation;
const workspaceGuards = new Map<string, ActivationGuard>();

/**
 * L.3 installs an evaluation-backed guard; this keeps L.2 independently
 * testable. Guards can be installed per workspace so one workspace can never
 * disarm another workspace's activation policy.
 */
export function setActivationGuard(guard: ActivationGuard, workspaceId?: string): void {
  if (workspaceId) workspaceGuards.set(workspaceId, guard);
  else activationGuard = guard;
}
export function resetActivationGuard(workspaceId?: string): void {
  if (workspaceId) workspaceGuards.delete(workspaceId);
  else activationGuard = allowActivation;
}
export function activationGuardFor(workspaceId: string): ActivationGuard {
  return workspaceGuards.get(workspaceId) ?? activationGuard;
}

export async function activateSkillVersion(
  workspaceId: string,
  skillId: string,
  version: number,
  actor: string | null = null,
): Promise<any> {
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${workspaceId}), hashtext(${skillId}))::text`;
    const target: any = await tx.skillVersion.findUnique({
      where: { workspaceId_skillId_version: { workspaceId, skillId, version } },
    });
    if (!target) throw invalid('NOT_FOUND', 'Skill version does not exist');
    if (!verifyVersionHash(target)) throw invalid('VERSION_HASH_MISMATCH', 'Stored version hash does not match its payload');

    const guard = await activationGuardFor(workspaceId)({ workspaceId, skillId, version, tx });
    if (!guard.ok) throw invalid('ACTIVATION_BLOCKED', guard.reason ?? 'Activation guard rejected this version');

    let visited = 0;
    const dependenciesReady = async (items: unknown, ancestors: Set<string>): Promise<boolean> => {
      if (!Array.isArray(items) || items.length > 20 || ancestors.size > 32) return false;
      for (const dep of items) {
        const parsed = dependencySchema.safeParse(dep);
        if (!parsed.success || ++visited > 256) return false;
        const d = parsed.data;
        if (d.workspaceId && d.workspaceId !== workspaceId) return false;
        const skill = await tx.skill.findFirst({ where: { workspaceId, key: d.key, enabled: true } });
        if (!skill || ancestors.has(skill.id)) return false;
        const active = await tx.skillVersion.findFirst({
          where: { workspaceId, skillId: skill.id, status: 'ACTIVE', ...(d.version == null ? {} : { version: d.version }) },
          orderBy: { version: 'desc' },
        });
        if (!active || !verifyVersionHash(active)) return false;
        const evaluation = await tx.skillEvaluation.findFirst({
          where: { workspaceId, skillVersionId: active.id },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        });
        if (evaluation?.outcome !== 'passed' || !await dependenciesReady(active.dependencies, new Set([...ancestors, skill.id]))) return false;
      }
      return true;
    };
    if (!await dependenciesReady(target.dependencies, new Set([skillId]))) {
      throw invalid('ACTIVATION_BLOCKED', 'Skill dependencies must be active and evaluated');
    }

    if (target.status === 'ACTIVE') return target;

    await tx.skillVersion.updateMany({
      where: { workspaceId, skillId, status: 'ACTIVE' },
      data: { status: 'SUPERSEDED' },
    });
    const activated: any = await tx.skillVersion.update({
      where: { id: target.id },
      data: { status: 'ACTIVE' },
    });
    await writeAuditEvent({
      workspaceId, userId: actor, actor, type: 'skill_version_activated',
      data: { skillId, versionId: activated.id, version: activated.version }, tx,
    });
    return activated;
  });
}

export function skillVersionErrorStatus(error: unknown): number {
  if (error instanceof SkillVersionError) {
    if (error.code === 'DUPLICATE_VERSION') return 409;
    if (error.code === 'NOT_FOUND') return 404;
    return 400;
  }
  return 500;
}

export function skillVersionErrorBody(error: unknown): { error: string; message?: string } {
  if (error instanceof SkillVersionError) return { error: error.code, message: error.message };
  return { error: 'SKILL_VERSION_FAILED' };
}

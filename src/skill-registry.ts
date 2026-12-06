/**
 * Phase L.1 — central skill registry.
 *
 * A skill is a reusable, workspace-scoped capability definition. This module
 * deliberately reuses the existing workspace transaction, RLS and audit
 * infrastructure; it does not add a second agent runtime, queue or credential
 * store. Versions and evaluations are added in L.2/L.3.
 */
import { z } from 'zod';
import { withWorkspaceTransaction } from '../lib/db.js';
import { writeAuditEvent } from '../lib/audit.js';

export const SKILL_KEY_RE = /^[a-z0-9][a-z0-9_.-]{1,63}$/;
const CAPABILITY_RE = /^[a-z0-9][a-z0-9_.:-]{1,127}$/;
const MAX_DEFINITION_BYTES = 32_000;
const SECRET_KEY_RE = /"(?:apiKey|secret|password|token|privateKey|accessToken|refreshToken|clientSecret)"\s*:/i;

const definitionSchema = z.record(z.string(), z.unknown());

const skillInput = z.object({
  key: z.string().trim().regex(SKILL_KEY_RE),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).nullish(),
  capability: z.string().trim().regex(CAPABILITY_RE),
  enabled: z.boolean().optional(),
  definition: definitionSchema,
});

const skillUpdateInput = skillInput.partial().refine(
  (value) => Object.keys(value).length > 0,
  'EMPTY_UPDATE',
);

export type SkillRegistryInput = z.infer<typeof skillInput>;
export type SkillRegistryUpdate = z.infer<typeof skillUpdateInput>;

export class SkillRegistryError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = 'SkillRegistryError';
  }
}

function invalid(code: string, message: string): SkillRegistryError {
  return new SkillRegistryError(code, message);
}

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  try {
    return schema.parse(input);
  } catch {
    throw invalid('INVALID_SKILL_INPUT', 'Skill input failed validation');
  }
}

function validateDefinition(definition: unknown): Record<string, unknown> {
  let bytes: number;
  try {
    bytes = Buffer.byteLength(JSON.stringify(definition));
  } catch {
    throw invalid('INVALID_SKILL_INPUT', 'Skill definition is not JSON serializable');
  }
  if (bytes > MAX_DEFINITION_BYTES) {
    throw invalid('DEFINITION_TOO_LARGE', `Skill definition exceeds ${MAX_DEFINITION_BYTES} bytes`);
  }
  if (SECRET_KEY_RE.test(JSON.stringify(definition))) {
    throw invalid('DEFINITION_SECRETS_FORBIDDEN', 'Skill definitions must not contain secret fields');
  }
  return definition as Record<string, unknown>;
}

export async function listSkills(workspaceId: string): Promise<any[]> {
  return withWorkspaceTransaction(workspaceId, (tx: any) =>
    tx.skill.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
      include: { versions: { orderBy: { version: 'desc' }, take: 1, select: { version: true, status: true } } },
    }),
  );
}

export async function getSkill(workspaceId: string, id: string): Promise<any | null> {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
  return withWorkspaceTransaction(workspaceId, (tx: any) =>
    tx.skill.findFirst({ where: { id, workspaceId } }),
  );
}

export async function createSkill(
  workspaceId: string,
  input: unknown,
  actor: string | null = null,
): Promise<any> {
  const parsed = parse(skillInput, input);
  const definition = validateDefinition(parsed.definition);
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    const existing = await tx.skill.findFirst({ where: { workspaceId, key: parsed.key } });
    if (existing) throw invalid('DUPLICATE_SKILL_KEY', 'A skill with this key already exists');
    const row = await tx.skill.create({
      data: {
        workspaceId,
        key: parsed.key,
        name: parsed.name,
        description: parsed.description ?? null,
        capability: parsed.capability,
        enabled: parsed.enabled ?? true,
        definition,
        createdBy: actor,
      },
    });
    await writeAuditEvent({
      workspaceId, userId: actor, actor, type: 'skill_created',
      data: { skillId: row.id, key: row.key, capability: row.capability }, tx,
    });
    return row;
  });
}

export async function updateSkill(
  workspaceId: string,
  id: string,
  input: unknown,
  actor: string | null = null,
): Promise<any | null> {
  const parsed: SkillRegistryUpdate = parse(skillUpdateInput, input);
  if (parsed.definition !== undefined) validateDefinition(parsed.definition);
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    const row: any = await tx.skill.findFirst({ where: { id, workspaceId } });
    if (!row) return null;
    if (parsed.key && parsed.key !== row.key) {
      const clash = await tx.skill.findFirst({ where: { workspaceId, key: parsed.key } });
      if (clash) throw invalid('DUPLICATE_SKILL_KEY', 'A skill with this key already exists');
    }
    const updated: any = await tx.skill.update({
      where: { id: row.id },
      data: {
        ...(parsed.key !== undefined ? { key: parsed.key } : {}),
        ...(parsed.name !== undefined ? { name: parsed.name } : {}),
        ...(parsed.description !== undefined ? { description: parsed.description ?? null } : {}),
        ...(parsed.capability !== undefined ? { capability: parsed.capability } : {}),
        ...(parsed.enabled !== undefined ? { enabled: parsed.enabled } : {}),
        ...(parsed.definition !== undefined ? { definition: parsed.definition } : {}),
      },
    });
    await writeAuditEvent({
      workspaceId, userId: actor, actor, type: 'skill_updated',
      data: { skillId: updated.id, fields: Object.keys(parsed) }, tx,
    });
    return updated;
  });
}

export function skillErrorStatus(error: unknown): number {
  if (error instanceof SkillRegistryError) {
    if (error.code === 'DUPLICATE_SKILL_KEY') return 409;
    if (error.code === 'NOT_FOUND') return 404;
    return 400;
  }
  return 500;
}

export function skillErrorBody(error: unknown): { error: string; message?: string } {
  if (error instanceof SkillRegistryError) return { error: error.code, message: error.message };
  return { error: 'SKILL_REGISTRY_FAILED' };
}

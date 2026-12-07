/**
 * Phase L.3 — deterministic, local-only skill evaluation.
 *
 * Evaluation never calls a provider, browser, publishing API or payment
 * system. It verifies the version hash, shape, dependency resolution and
 * absence of secret/external-effect fields, then gates activation through
 * the guard hook installed in skill-versioning.ts.
 */
import { withWorkspaceTransaction } from '../lib/db.js';
import { writeAuditEvent } from '../lib/audit.js';
import { DEPARTMENT_KEYS } from './orchestration.js';
import { stableStringify, verifyVersionHash, setActivationGuard } from './skill-versioning.js';

const MAX_PAYLOAD_BYTES = 32_000;
const SECRET_RE = /"(?:apiKey|secret|password|token|privateKey|accessToken|refreshToken|clientSecret)"\s*:/i;
const EXTERNAL_EFFECT_RE = /"(?:url|endpoint|publish|fetch|network|webhook|apiCall|httpRequest|destination)"\s*:/i;

export class SkillEvaluationError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = 'SkillEvaluationError';
  }
}

type Check = { name: string; ok: boolean; detail: string };

export async function evaluateSkillVersion(
  workspaceId: string,
  skillId: string,
  version: number,
  actor: string | null = null,
): Promise<any> {
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    const skill: any = await tx.skill.findFirst({ where: { id: skillId, workspaceId } });
    const row: any = await tx.skillVersion.findUnique({
      where: { workspaceId_skillId_version: { workspaceId, skillId, version } },
    });
    if (!skill || !row) throw new SkillEvaluationError('NOT_FOUND', 'Skill version does not exist');

    const serialized = stableStringify(row.payload ?? {});
    const checks: Check[] = [];

    checks.push({
      name: 'hash_valid',
      ok: verifyVersionHash(row),
      detail: verifyVersionHash(row) ? 'contentHash matches canonical payload' : 'contentHash mismatch',
    });

    const payloadBytes = Buffer.byteLength(serialized);
    const isObject = Boolean(row.payload) && typeof row.payload === 'object' && !Array.isArray(row.payload);
    checks.push({
      name: 'payload_bounded',
      ok: isObject && Object.keys(row.payload).length > 0 && payloadBytes <= MAX_PAYLOAD_BYTES,
      detail: `payload bytes=${payloadBytes}; object=${isObject}`,
    });

    checks.push({
      name: 'no_secret_fields',
      ok: !SECRET_RE.test(serialized),
      detail: SECRET_RE.test(serialized) ? 'secret-like field found' : 'no secret-like fields',
    });

    checks.push({
      name: 'no_external_effects',
      ok: !EXTERNAL_EFFECT_RE.test(serialized),
      detail: EXTERNAL_EFFECT_RE.test(serialized) ? 'external-effect field found' : 'local-only payload',
    });

    const allowedSteps = new Set(['normalize', 'rank', 'summarize', 'classify', 'validate', 'format', 'dedupe', 'score']);
    const steps = row.payload?.steps;
    const behaviourOk = Array.isArray(steps) && steps.length > 0 && steps.length <= 32
      && steps.every((step: unknown) => typeof step === 'string' && allowedSteps.has(step));
    checks.push({
      name: 'runtime_behaviour_supported',
      ok: behaviourOk,
      detail: behaviourOk ? 'supported local transform steps' : 'missing or unsupported runtime steps',
    });

    const capability = String(skill.capability ?? '');
    const registered = (DEPARTMENT_KEYS as readonly string[]).some(
      (key) => capability === key || capability.startsWith(`${key}.`),
    );
    checks.push({
      name: 'capability_registered',
      ok: registered,
      detail: registered ? capability : `capability not registered: ${capability}`,
    });

    const dependencyDetails: any[] = [];
    let dependenciesOk = true;
    for (const dependency of (row.dependencies ?? []) as any[]) {
      const target: any = await tx.skill.findFirst({ where: { workspaceId, key: dependency.key } });
      let resolved: number | null = null;
      if (target) {
        if (dependency.version !== null && dependency.version !== undefined) {
          const exact: any = await tx.skillVersion.findUnique({
            where: {
              workspaceId_skillId_version: {
                workspaceId, skillId: target.id, version: dependency.version,
              },
            },
          });
          resolved = exact?.version ?? null;
        } else {
          const active: any = await tx.skillVersion.findFirst({
            where: { workspaceId, skillId: target.id, status: 'ACTIVE' },
          });
          resolved = active?.version ?? null;
        }
      }
      if (resolved === null) dependenciesOk = false;
      dependencyDetails.push({
        key: dependency.key,
        requiredVersion: dependency.version ?? null,
        resolvedVersion: resolved,
        source: 'stored_rows',
      });
    }
    checks.push({
      name: 'dependencies_resolved',
      ok: dependenciesOk,
      detail: dependenciesOk ? `${dependencyDetails.length} dependencies resolved` : 'unresolved dependency',
    });

    const passed = checks.filter((check) => check.ok).length;
    const outcome = passed === checks.length ? 'passed' : 'failed';
    const score = Math.round((passed / checks.length) * 100);
    const evidence = {
      contentHash: row.contentHash,
      version,
      dependencyCount: dependencyDetails.length,
      dependencies: dependencyDetails,
      evaluatedAt: new Date().toISOString(),
      source: 'deterministic_local',
    };

    const evaluation: any = await tx.skillEvaluation.create({
      data: { workspaceId, skillVersionId: row.id, outcome, score, checks, evidence, createdBy: actor },
    });
    await writeAuditEvent({
      workspaceId, userId: actor, actor, type: 'skill_evaluation_completed',
      data: { skillId, versionId: row.id, evaluationId: evaluation.id, outcome, score }, tx,
    });
    return evaluation;
  });
}

export async function getLatestEvaluation(
  workspaceId: string,
  skillId: string,
  version: number,
): Promise<any | null> {
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    const row: any = await tx.skillVersion.findUnique({
      where: { workspaceId_skillId_version: { workspaceId, skillId, version } },
    });
    if (!row) return null;
    return tx.skillEvaluation.findFirst({
      where: { workspaceId, skillVersionId: row.id }, orderBy: { createdAt: 'desc' },
    });
  });
}

/** Activation requires a latest evaluation with outcome=passed. */
export function installEvaluationActivationGuard(): void {
  setActivationGuard(async ({ workspaceId, skillId, version, tx }) => {
    const row: any = await tx.skillVersion.findUnique({
      where: { workspaceId_skillId_version: { workspaceId, skillId, version } },
    });
    if (!row) return { ok: false, reason: 'VERSION_NOT_FOUND' };
    const evaluation: any = await tx.skillEvaluation.findFirst({
      where: { workspaceId, skillVersionId: row.id }, orderBy: { createdAt: 'desc' },
    });
    if (!evaluation) return { ok: false, reason: 'EVALUATION_REQUIRED' };
    if (evaluation.outcome !== 'passed') return { ok: false, reason: 'EVALUATION_FAILED' };
    return { ok: true };
  });
}

// Importing this module activates the gate for the whole process. Unit tests
// reset it explicitly when they need to exercise L.2 behaviour in isolation.
installEvaluationActivationGuard();

export function skillEvaluationErrorStatus(error: unknown): number {
  if (error instanceof SkillEvaluationError) {
    return error.code === 'NOT_FOUND' ? 404 : 400;
  }
  return 500;
}

export function skillEvaluationErrorBody(error: unknown): { error: string; message?: string } {
  if (error instanceof SkillEvaluationError) return { error: error.code, message: error.message };
  return { error: 'SKILL_EVALUATION_FAILED' };
}

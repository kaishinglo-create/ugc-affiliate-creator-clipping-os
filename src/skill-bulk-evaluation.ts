/**
 * Workspace-scoped, bounded batch evaluation of immutable skill versions.
 * Evaluations are deterministic and never activate, publish or execute skills.
 */
import { withWorkspaceTransaction } from '../lib/db.js';
import { evaluateSkillVersion } from './skill-evaluation.js';
import { activateSkillVersion } from './skill-versioning.js';

const MAX_SKILLS = 100;

export class SkillBatchError extends Error {
  constructor(public readonly code: string) {
    super(code);
    this.name = 'SkillBatchError';
  }
}

export type SkillEvaluationRow = {
  skillId: string;
  key: string;
  name: string;
  capability: string;
  enabled: boolean;
  version: number | null;
  versionStatus: string | null;
  outcome: 'passed' | 'failed' | 'not_evaluated' | 'no_version';
  score: number | null;
  evaluatedAt: string | null;
};

export async function listSkillEvaluationOverview(workspaceId: string) {
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    const skills: any[] = await tx.skill.findMany({
      where: { workspaceId },
      orderBy: { key: 'asc' },
      take: MAX_SKILLS + 1,
      include: { versions: { orderBy: { version: 'desc' }, take: 1, select: {
        id: true, version: true, status: true,
        evaluations: { where: { workspaceId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 1,
          select: { outcome: true, score: true, createdAt: true } },
      } } },
    });
    if (skills.length > MAX_SKILLS) throw new SkillBatchError('SKILL_BATCH_TOO_LARGE');
    const rows: SkillEvaluationRow[] = skills.map((skill: any) => {
      const version = skill.versions[0] ?? null;
      const evaluation = version?.evaluations[0] ?? null;
      return {
        skillId: skill.id,
        key: skill.key,
        name: skill.name,
        capability: skill.capability,
        enabled: skill.enabled,
        version: version?.version ?? null,
        versionStatus: version?.status ?? null,
        outcome: !version ? 'no_version' : evaluation?.outcome === 'passed' ? 'passed'
          : evaluation?.outcome === 'failed' ? 'failed' : 'not_evaluated',
        score: evaluation?.score ?? null,
        evaluatedAt: evaluation?.createdAt?.toISOString() ?? null,
      };
    });
    return {
      total: rows.length,
      passed: rows.filter((row) => row.outcome === 'passed').length,
      failed: rows.filter((row) => row.outcome === 'failed').length,
      notEvaluated: rows.filter((row) => row.outcome === 'not_evaluated').length,
      missingVersion: rows.filter((row) => row.outcome === 'no_version').length,
      rows,
    };
  });
}

export async function evaluateSkillsBulk(workspaceId: string, actor: string | null, force = false) {
  const snapshot = await listSkillEvaluationOverview(workspaceId);
  let evaluated = 0;
  let skipped = 0;
  let errors = 0;
  const failures: { skillId: string; key: string; error: string }[] = [];
  for (const row of snapshot.rows) {
    if (row.version === null || (!force && row.outcome !== 'not_evaluated')) {
      skipped++;
      continue;
    }
    try {
      await evaluateSkillVersion(workspaceId, row.skillId, row.version, actor);
      evaluated++;
    } catch {
      errors++;
      failures.push({ skillId: row.skillId, key: row.key, error: 'EVALUATION_FAILED' });
    }
  }
  return { evaluated, skipped, errors, failures, overview: await listSkillEvaluationOverview(workspaceId) };
}

/** Explicit operator action; never evaluates or activates unreviewed versions. */
export async function activatePassedSkillsBulk(workspaceId: string, actor: string | null) {
  const snapshot = await listSkillEvaluationOverview(workspaceId);
  let activated = 0;
  let skipped = 0;
  const failures: { skillId: string; key: string; error: string }[] = [];
  let pending = snapshot.rows.filter((row) => {
    const eligible = row.enabled && row.version !== null && row.outcome === 'passed' && row.versionStatus === 'DRAFT';
    if (!eligible) skipped++;
    return eligible;
  });
  // A prerequisite may sort after its dependent. Retry blocked candidates
  // only after another activation made progress; stop at a fixed point.
  // The individual activation guard remains authoritative on every attempt.
  while (pending.length > 0) {
    const blocked: typeof pending = [];
    let progress = false;
    for (const row of pending) {
      try {
        await activateSkillVersion(workspaceId, row.skillId, row.version!, actor);
        activated++;
        progress = true;
      } catch {
        blocked.push(row);
      }
    }
    pending = blocked;
    if (!progress) break;
  }
  for (const row of pending) {
    failures.push({ skillId: row.skillId, key: row.key, error: 'ACTIVATION_BLOCKED' });
  }
  return { activated, skipped, errors: failures.length, failures, overview: await listSkillEvaluationOverview(workspaceId) };
}

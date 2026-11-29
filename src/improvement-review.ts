import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withWorkspaceTransaction } from '../lib/db.js';
import { writeAuditEvent } from '../lib/audit.js';
import { isKillSwitchActive } from '../lib/security.js';
import { recoveryStopped } from './recovery-engine.js';
import { sandboxEnabled } from './coding-agent.js';
import { GOVERNANCE_PATHS } from './sandbox-policy.js';

function fail(message: string, statusCode = 409): never {
  throw Object.assign(new Error(message), { statusCode });
}

function git(cwd: string, args: string[], input?: string): string {
  return execFileSync('git', ['-c', 'core.hooksPath=/dev/null', ...args], {
    cwd, input, encoding: 'utf8', timeout: 5000, maxBuffer: 512 * 1024,
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { PATH: process.env.PATH, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_TERMINAL_PROMPT: '0' },
  });
}

// Use a disposable Git index. Candidate code, hooks and project tools never run.
function inspectPatch(patch: string) {
  const repo = process.cwd();
  const base = git(repo, ['rev-parse', 'HEAD']).trim();
  const dir = mkdtempSync(join(tmpdir(), 'ugc-review-'));
  try {
    git(dir, ['clone', '--shared', '--no-checkout', '--template=', '--', repo, '.']);
    git(dir, ['read-tree', base]);
    try {
      git(dir, ['apply', '--cached', '--whitespace=error', '-'], patch);
    } catch { fail('PATCH_DOES_NOT_APPLY', 422); }
    const entries = git(dir, ['diff', '--cached', base, '--raw', '--no-renames', '-z']).split('\0');
    const paths: string[] = [];
    for (let i = 0; i < entries.length - 1; i += 2) {
      const file = entries[i + 1];
      if (!/^:(000000|100644) (000000|100644) [0-9a-f]+ [0-9a-f]+ [AMD]$/.test(entries[i]) ||
          !/^(src|tests|public)\/(?:[\w-]+\/)*[\w.-]+\.(?:ts|js|css|html)$/.test(file) ||
          GOVERNANCE_PATHS.includes(file)) fail('PATCH_PATH_DENIED', 403);
      paths.push(file);
    }
    if (!paths.length) fail('EMPTY_PATCH', 422);
    const canonical = git(dir, ['diff', '--cached', base, '--no-renames', '--no-color', '--no-ext-diff', '--no-textconv', '--full-index']);
    if (/^Binary files /m.test(canonical) || Buffer.byteLength(canonical) > 128 * 1024) fail('UNSUPPORTED_PATCH', 422);
    const digest = createHash('sha256').update(base).update('\0').update(canonical).digest('hex');
    return { base, digest, paths, patch: canonical, reviewer: 'git_static_review', checks: ['applies_to_base', 'file_modes', 'path_policy', 'whitespace'] };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

type ReviewAction = { patch: string } | { digest: string; accept: boolean };

export async function improvementReview(workspaceId: string, taskId: string, actor: string, action: ReviewAction) {
  return withWorkspaceTransaction(workspaceId, async tx => {
    if (recoveryStopped() || await isKillSwitchActive(workspaceId, tx)) fail('IMPROVEMENT_STOPPED');
    await tx.$queryRaw`SELECT id FROM "ImprovementTask" WHERE id = ${taskId} AND "workspaceId" = ${workspaceId} FOR UPDATE`;
    const task = await tx.improvementTask.findFirst({ where: { id: taskId, workspaceId } });
    if (!task) fail('IMPROVEMENT_NOT_FOUND', 404);
    let review = task.reviewJson;
    let status: string;
    if ('patch' in action) {
      if (!sandboxEnabled()) fail('SANDBOX_NOT_CONFIGURED', 503);
      if (!['proposed', 'prioritized', 'awaiting_human', 'review_rejected'].includes(task.status)) fail('INVALID_IMPROVEMENT_STATE');
      review = inspectPatch(action.patch);
      status = 'awaiting_human';
    } else {
      if (!review || action.digest !== review.digest) fail('REVIEW_DIGEST_MISMATCH');
      status = action.accept ? 'accepted_for_handoff' : 'review_rejected';
      if (task.status === status) return { status, review };
      if (task.status !== 'awaiting_human') fail('INVALID_IMPROVEMENT_STATE');
      if (action.accept && git(process.cwd(), ['rev-parse', 'HEAD']).trim() !== review.base) fail('REVIEW_BASE_CHANGED');
    }
    await tx.improvementTask.update({ where: { id: taskId }, data: { status, reviewJson: review } });
    await writeAuditEvent({ tx, workspaceId, userId: actor, actor, runId: null,
      type: 'improvement_' + status, data: { taskId, digest: review.digest, base: review.base } });
    return { status, review };
  });
}

/**
 * Single authoritative STOP gate for all autonomous and operational side effects.
 *
 * The repository flag `docs/completion/controller/STOP` is the production
 * default and is never removed or rewritten by this module. Tests may point
 * `UGC_STOP_FILE` (or the legacy `PHASE_K_RECOVERY_STOP_FILE`) at an isolated
 * path so they do not depend on the live flag. Every check is performed at call
 * time (no cached "allowed" decision), which closes TOCTOU windows for
 * long-running work: callers must re-check immediately before a side effect.
 *
 * Fail-closed: any filesystem error is treated as STOP active.
 */
import { existsSync } from 'node:fs';

export const REPOSITORY_STOP_FILE = 'docs/completion/controller/STOP';
export const LEGACY_STOP_FILE = 'docs/completion/CONTROLLER_STOP_REQUESTED';

export type StopGateStatus = {
  active: boolean;
  source: string;
  checkedAt: string;
  reason: 'STOP_FILE_PRESENT' | 'STOP_CHECK_FAILED' | 'STOP_CLEARED';
};

function configuredStopFile(): { path: string; isolated: boolean } {
  const isolated = String(process.env.UGC_STOP_FILE || '').trim();
  if (isolated) return { path: isolated, isolated: true };
  const legacyOverride = String(process.env.PHASE_K_RECOVERY_STOP_FILE || '').trim();
  if (legacyOverride) return { path: legacyOverride, isolated: true };
  return { path: REPOSITORY_STOP_FILE, isolated: false };
}

/** Synchronous, cheap and side-effect free. Safe to call immediately before I/O. */
export function stopGateStatus(): StopGateStatus {
  const checkedAt = new Date().toISOString();
  const { path, isolated } = configuredStopFile();
  try {
    if (existsSync(path) || (!isolated && existsSync(LEGACY_STOP_FILE))) {
      return { active: true, source: path, checkedAt, reason: 'STOP_FILE_PRESENT' };
    }
    return { active: false, source: path, checkedAt, reason: 'STOP_CLEARED' };
  } catch {
    return { active: true, source: path, checkedAt, reason: 'STOP_CHECK_FAILED' };
  }
}

export function stopGateActive(): boolean {
  return stopGateStatus().active;
}

export class StopGateError extends Error {
  readonly code = 'STOP_ACTIVE';
  readonly statusCode = 409;
  constructor(scope: string) {
    super(`STOP_ACTIVE:${scope}`);
    this.name = 'StopGateError';
  }
}

/** Throw unless STOP is clear. Call again immediately before the critical effect. */
export function assertStopClear(scope: string): StopGateStatus {
  const status = stopGateStatus();
  if (status.active) throw new StopGateError(scope);
  return status;
}

/** Return true when STOP blocks the action; callers keep their own safe cleanup path. */
export function stopBlocks(scope: string): boolean {
  try {
    assertStopClear(scope);
    return false;
  } catch (error) {
    if (error instanceof StopGateError) return true;
    throw error;
  }
}

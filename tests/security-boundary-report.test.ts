import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

/**
 * MT-047 gate: UI/API contract security boundary (auth / RBAC / STOP).
 *
 * Runs `scripts/audit/security-boundary-report.mjs` and asserts that
 *  - every public `/api` route is explicitly allowlisted with a real control,
 *  - no mutating route is unauthenticated without being allowlisted,
 *  - the owner-only and operator-only role guards are still in place,
 *  - the STOP/kill-switch guard coverage does not silently shrink.
 *
 * The report is a static contract check against `src/index.ts`, so this test
 * fails as soon as a route loses its guard or a new unauthenticated route is
 * added without a documented reason.
 */
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

type Report = {
  ok: boolean;
  counts: {
    routes: number;
    apiRoutes: number;
    workspaceScoped: number;
    sessionOnly: number;
    publicApi: number;
    mutations: number;
    mutationsWithStopGuard: number;
    mutationsWithKillSwitch: number;
    operatorRoleGuarded: number;
    ownerRoleGuarded: number;
  };
  critical: { unjustifiedPublicRoutes: string[]; unauthenticatedMutations: string[] };
  informational: { allowlistWithoutRoute: string[]; allowlistedPublicMutations: string[] };
  publicApi: { method: string; path: string; allowlisted: boolean }[];
  ownerRoleRoutes: string[];
  allowlist: { method: string; path: string; control: string }[];
};

function loadReport(): Report {
  execFileSync(process.execPath, ['scripts/audit/security-boundary-report.mjs'], { cwd: repoRoot, stdio: 'pipe' });
  return JSON.parse(
    readFileSync(path.join(repoRoot, 'docs/completion/master-a-t/MASTER_SECURITY_BOUNDARY_REPORT.json'), 'utf8'),
  ) as Report;
}

const report = loadReport();

describe('UI/API security boundary report (MT-047)', () => {
  it('has no unjustified public route and no unauthenticated mutation', () => {
    expect(report.critical).toEqual({ unjustifiedPublicRoutes: [], unauthenticatedMutations: [] });
    expect(report.ok).toBe(true);
  });

  it('documents a concrete control for every public API route', () => {
    expect(report.publicApi.length).toBeGreaterThan(0);
    expect(report.publicApi.every((route) => route.allowlisted)).toBe(true);
    expect(report.informational.allowlistWithoutRoute).toEqual([]);
    for (const entry of report.allowlist) {
      expect(entry.control.length).toBeGreaterThan(20);
    }
  });

  it('keeps owner-only guards on irreversible operations', () => {
    expect(report.ownerRoleRoutes).toContain('POST /api/privacy/workspace-erasure');
    expect(report.ownerRoleRoutes).toContain('POST /api/security/kill-switch/deactivate');
    expect(report.counts.ownerRoleGuarded).toBeGreaterThanOrEqual(2);
  });

  it('keeps operator/admin role guards on the business API surface', () => {
    expect(report.counts.operatorRoleGuarded).toBeGreaterThanOrEqual(50);
    expect(report.counts.workspaceScoped).toBeGreaterThanOrEqual(250);
    expect(report.counts.sessionOnly + report.counts.publicApi).toBeLessThanOrEqual(15);
  });

  it('does not silently shrink the STOP/kill-switch guarded mutation surface', () => {
    expect(report.counts.mutations).toBeGreaterThanOrEqual(100);
    expect(report.counts.mutationsWithStopGuard).toBeGreaterThanOrEqual(8);
    expect(report.counts.mutationsWithKillSwitch).toBeGreaterThanOrEqual(4);
    expect(report.informational.allowlistedPublicMutations).toEqual([
      'POST /api/auth/signup',
      'POST /api/auth/login',
      'POST /api/auth/forgot',
      'POST /api/auth/reset',
      'POST /api/affiliate/webhooks/:provider',
    ]);
  });
});

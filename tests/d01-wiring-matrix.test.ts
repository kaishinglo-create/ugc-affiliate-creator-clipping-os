import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

/**
 * B-006 / B-007 / MT-006 / MT-046 gate.
 *
 * Runs the D01 wiring matrix generator and asserts that the shipped UI has no
 * unhandled control, no call to a non-existent route and no method drift.
 * The generator is a static analysis of `public/app.js`, `public/index.html`
 * and `src/index.ts`, so this test fails as soon as either side drifts.
 */
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

type Matrix = {
  counts: { routes: number; frontendCalls: number; views: number; navViews: number; declaredActions: number };
  critical: {
    viewsWithoutRenderFn: string[];
    deadActions: string[];
    orphanCalls: string[];
    methodMismatch: string[];
  };
  views: Record<string, { declarable: boolean; navigable: boolean; calls: string[] }>;
  actions: { action: string; handled: boolean }[];
  calls: { path: string; method: string; prefix: boolean; routeResolved: boolean; methodOk: boolean }[];
  routes: { method: string; path: string; auth: boolean; sessionAuth: boolean }[];
};

const SESSION_ONLY = /^\/api\/auth\//;

function loadMatrix(): Matrix {
  execFileSync(process.execPath, ['scripts/audit/d01-wiring-matrix.mjs'], { cwd: repoRoot, stdio: 'pipe' });
  return JSON.parse(readFileSync(path.join(repoRoot, 'docs/completion/master-a-t/MASTER_D01_WIRING_MATRIX.json'), 'utf8')) as Matrix;
}

const matrix = loadMatrix();

describe('D01 wiring matrix', () => {
  it('extracts a non-trivial sample from frontend and backend', () => {
    expect(matrix.counts.routes).toBeGreaterThanOrEqual(250);
    expect(matrix.counts.frontendCalls).toBeGreaterThanOrEqual(120);
    expect(matrix.counts.views).toBeGreaterThanOrEqual(20);
    expect(matrix.counts.declaredActions).toBeGreaterThanOrEqual(50);
  });

  it('has no dead (unhandled) UI action', () => {
    expect(matrix.critical.deadActions).toEqual([]);
    expect(matrix.actions.every((a) => a.handled)).toBe(true);
  });

  it('resolves every frontend API call to a registered backend route with the same method', () => {
    expect(matrix.critical.orphanCalls).toEqual([]);
    expect(matrix.critical.methodMismatch).toEqual([]);
    expect(matrix.calls.every((c) => c.routeResolved && c.methodOk)).toBe(true);
  });

  it('renders every navigable view', () => {
    expect(matrix.critical.viewsWithoutRenderFn).toEqual([]);
    const navViews = Object.entries(matrix.views).filter(([, v]) => v.navigable);
    expect(navViews.length).toBeGreaterThanOrEqual(20);
    expect(navViews.every(([, v]) => v.declarable)).toBe(true);
  });

  it('guards every frontend API call with a session or workspace auth check (MT-047)', () => {
    const used = new Map<string, boolean>();
    for (const call of matrix.calls) {
      if (SESSION_ONLY.test(call.path)) continue;
      used.set(call.path, (used.get(call.path) ?? false) || call.prefix);
    }
    const unguarded: string[] = [];
    for (const [callPath, prefix] of used) {
      const callSegments = callPath.split('?')[0].split('/');
      const matching = matrix.routes.filter((route) => {
        const routeSegments = route.path.split('/');
        if (prefix ? routeSegments.length < callSegments.length : routeSegments.length !== callSegments.length) return false;
        return callSegments.every((segment, index) => routeSegments[index].startsWith(':') || routeSegments[index] === segment);
      });
      if (matching.length === 0 || matching.every((route) => !route.auth && !route.sessionAuth)) unguarded.push(callPath);
    }
    expect(unguarded).toEqual([]);
  });
});

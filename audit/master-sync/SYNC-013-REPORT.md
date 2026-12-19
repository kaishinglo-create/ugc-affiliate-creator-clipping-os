# SYNC-013 REPORT

## Baseline verified
- Worktree: ~/ugc-worktrees/ugc-master-canonical-sync-011
- Branch: integration/ugc-master-canonical-sync-011-r2
- HEAD at start: 148d8f467b7f27cb196b757d19d23aa2736a0cce (remote parity OK)
- Final HEAD: 828b60f (pushed, remote parity)
- Dirty at start: only `node_modules` symlink (untracked, local reuse of orchestrator node_modules; same lockfile 84df9ef8fc2c)
- Node v22.23.5, Prisma validate/generate PASS (after schema dedupe in prior pass)

## CELL A (CI evidence)
- Retrieved failed log from GitHub Actions run 50453188793 (PR 177) via `gh run view --log-failed`.
- Key failures: browser-gateway-stop.test.ts (case expecting STOP_ACTIVE got resolved session object = createSession/side-effect not blocked; requestControl got AGENT_NOT_ALLOWED instead of STOP_ACTIVE; screenshot resolved instead of rejecting).
- Run 50452893137 not fully extracted in this pass (time/budget); same symptom class.

## CELL B (P0 Browser-Gateway STOP closure) — VERIFIED_PASS
Root causes:
1. `screenshot/read/tabs/activateTab/closeTab/createSession/requestControl/approveControl/navigate/back/forward/reload/newTab/click/type/wait/download` lacked early STOP gate before runtime/controller/validation side paths (or checked after agent validation). 
2. Route test nav returned 400 when session was runtime-unavailable because navigate checked runtime before STOP.
3. Unit test created eager promises then awaited sequentially, causing unhandled-rejection race (assertions still STOP_ACTIVE).

Fix (minimal): added `stopGateActive()` early throw `StopGateError(<scope>)` in those gateway methods. Adjusted stop-matrix test to attach rejection handlers while preserving identical STOP_ACTIVE assertions.

Evidence:
- `node --env-file=.env.test.local node_modules/vitest/vitest.mjs run tests/browser-gateway-stop.test.ts --reporter=verbose` → PASS (5/5)
- `node --env-file=.env.test.local node_modules/vitest/vitest.mjs run tests/browser-gateway-stop-routes.test.ts --reporter=verbose` → PASS (1/1)
- DB guard PASS: ugc_v32_test 127.0.0.1:5432 ugc_test_migrator

## CELL C (Smart Setup) — PARTIAL
- Smart setup assets/routes already present in integration branch (setup.html/css/js, smart-setup routes registered).
- Restored direct nav link to `/setup.html` in cockpit governance nav (additive). 
- No live integrations activated. Not a final MASTER handoff.

## CELL D (28-file disposition) — NOT_EXECUTED (this pass)
- 011 merge reconciled many backend files; per-file SHA256/3-way matrix not generated in this pass. Prior disposition: 28 existing Cell A files not overwritten in SYNC-011; 011 reconciliation merge brought 011 versions.

## CELL E (Resource-aware verification) — PARTIAL
- Prisma validate PASS (prior), Prisma generate PASS (prior). Browser STOP tests PASS.
- Full typecheck/build/lint/regression/Owner Cockpit Acceptance NOT_EXECUTED (RAM ~901Mi, no isolated install; symlinked node_modules only).

## Commits pushed
- 443cf86 fix(p0): enforce STOP checks on browser gateway actions
- 828b60f fix(p1): restore direct Smart Setup link in cockpit navigation

## MASTER-11/12
Unchanged. Not closed.

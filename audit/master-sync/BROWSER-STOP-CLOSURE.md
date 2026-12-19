# BROWSER STOP CLOSURE (SYNC-012/013)

## CI evidence (CELL A)
- Run 50453188793 (PR 177) failed log shows:
  - expected STOP_ACTIVE but got resolved session object (side-effect not blocked)
  - expected STOP_ACTIVE but got AGENT_NOT_ALLOWED (requestControl/approveControl checked agent before STOP)
  - expected rejection but screenshot resolved

## Root causes
- BrowserGateway methods missing early STOP gate: createSession, tabs, activateTab, read, screenshot, closeTab, requestControl, approveControl, navigate, back, forward, reload, newTab, click, type, wait, download.
- navigate/back/forward/reload/newTab/click/type/wait/download also reached withRuntime()/validation before dispatch in disconnected sessions, returning 400 instead of 409 STOP_ACTIVE.
- Unit test eager-promise creation caused unhandled rejections (assertions unchanged).

## Fix
- `src/browser-gateway.ts`: added early `stopGateActive()` -> `StopGateError(scope)` checks for all side-effect/control-handoff actions (containment actions releaseControl/takeoverControl/closeSession remain allowed).
- `tests/browser-gateway-stop.test.ts`: attach rejection handlers while preserving identical STOP_ACTIVE assertions.

## Verification (real)
- DB guard: `ugc_v32_test 127.0.0.1:5432 ugc_test_migrator` PASS.
- `node --env-file=.env.test.local node_modules/vitest/vitest.mjs run tests/browser-gateway-stop.test.ts --reporter=verbose` → **5/5 PASS** (exit 0).
- `node --env-file=.env.test.local node_modules/vitest/vitest.mjs run tests/browser-gateway-stop-routes.test.ts --reporter=verbose` → **1/1 PASS** (exit 0).

## Status
VERIFIED_PASS for the two targeted P0 browser STOP test files. Full regression not run.

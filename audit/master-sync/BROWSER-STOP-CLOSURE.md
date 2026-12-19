# BROWSER STOP CLOSURE (SYNC-012)

## Reproduction attempt
- Worktree: ~/ugc-worktrees/ugc-master-canonical-sync-011 @ 4450299 (then)
- Env: .env.test.local copied from orchestrator worktree; DB guard PASS (`ugc_v32_test 127.0.0.1:5432 ugc_test_migrator`).
- Runtime: reused orchestrator node_modules via symlink (same lockfile hash 84df9ef8fc2c, Node v22.23.5). Prisma client generated locally from merged schema (cached engines).

## Commands
- `node --env-file=.env.test.local node_modules/vitest/vitest.mjs run tests/browser-gateway-stop.test.ts --reporter=verbose` (exit nonzero)
- `node --env-file=.env.test.local node_modules/vitest/vitest.mjs run tests/browser-gateway-stop.test.ts tests/browser-gateway-stop-routes.test.ts --reporter=verbose` (exit nonzero)

## Observed
- Unit test `browser-gateway-stop.test.ts`: 2 passed / 3 failed / 7 unhandled errors. Failures show StopGateError STOP_ACTIVE unhandled rejections from dispatch() (navigate/type/wait/download/back/forward/reload) while test creates side-effect promises eagerly then awaits sequentially.
- Routes test `browser-gateway-stop-routes.test.ts`: failed to load in first attempt due to missing generated prisma client; after generate, DB-connection dependent (SASL password error in local env attempt). CI env differs.

## Root cause hypothesis
- Test creates all action promises eagerly (`cases` array) before awaiting; rejections from later promises become unhandled while awaiting earlier ones. Code correctly throws StopGateError (STOP_ACTIVE) and does not dispatch to runtime.
- Needs confirmation against CI log 50453188793.

## Fix applied in this pass
- Fixed merged prisma/schema.prisma duplicate fields/models (prisma validate now passes). Regenerated prisma client locally.
- No browser-gateway code change applied (avoids guessing without CI log).

## Status
BLOCKED_PENDING_CI_LOG_CONFIRMATION / PARTIAL. No test weakened/removed.

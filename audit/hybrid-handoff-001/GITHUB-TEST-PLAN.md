# GITHUB TEST PLAN (targeted, owner-approved)

## Preconditions
- Owner approves push/PR/CI trigger.
- No full local regression repeated.
- CI uses test DB only (existing workflow secret), no prod.

## Targeted plan
1. **Typecheck**: `npm run typecheck` — exit 0 required.
2. **Build**: `npm run build` — exit 0 required.
3. **Lint**: `npm run lint` — exit 0 required.
4. **KDP contract/STOP/RBAC**: `node node_modules/vitest/vitest.mjs run tests/kdp-foundation-contract.test.ts tests/kdp-local-export.test.ts` — all PASS.
5. **Frontend controls affected by app.js**: `node node_modules/vitest/vitest.mjs run tests/frontend-controls.test.ts tests/owner-cockpit-contract.test.ts`
6. **STOP/security regression targeted**: `node node_modules/vitest/vitest.mjs run tests/stop-gate.test.ts tests/browser-gateway-stop.test.ts tests/browser-gateway-stop-routes.test.ts tests/media-route-stop-guards.test.ts tests/publishing-stop-guards.test.ts`
7. **RLS/isolation (CI DB)**: `node node_modules/vitest/vitest.mjs run tests/workspace-isolation.test.ts` (interpret per AGENTS note).

## Do not run unless approved
- Full suite (minutes/cost).
- Any migration on non-CI target.
- Any deploy.

## Expected artifacts
- CI logs, exit codes, failing tests (if any), no secrets.

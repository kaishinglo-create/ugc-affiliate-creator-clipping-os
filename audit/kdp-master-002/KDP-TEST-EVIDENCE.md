# KDP TEST EVIDENCE

## Executed (targeted)
1. `node node_modules/vitest/vitest.mjs run tests/kdp-foundation-contract.test.ts --reporter=verbose`
   - Exit: 0
   - Result: 1 file passed, 3 tests passed
   - Covers: route registration, STOP 409 on export prep, RBAC 403 for VIEWER write.

2. `node node_modules/vitest/vitest.mjs run tests/kdp-local-export.test.ts --reporter=verbose`
   - Exit: 0
   - Result: 1 file passed, 1 test passed
   - Covers: deterministic PDF/EPUB/manifest generation + SHA256.

## Not executed
- Typecheck/build/lint/full regression (resource/governance).
- DB/RLS tests (no authorized migration).
- UI contract tests.
- KDP E2E.

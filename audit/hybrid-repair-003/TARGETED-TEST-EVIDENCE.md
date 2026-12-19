# TARGETED TEST EVIDENCE

## Commands / results
1. `node node_modules/vitest/vitest.mjs run tests/kdp-foundation-contract.test.ts tests/kdp-local-export.test.ts tests/fe-be-contract.test.ts --reporter=verbose`
   - Exit: 0
   - Result: 3 files passed, 11 tests passed

2. `node node_modules/vitest/vitest.mjs run tests/kdp-foundation-contract.test.ts tests/kdp-local-export.test.ts tests/kdp-security-hardening.test.ts --reporter=verbose`
   - Exit: 0
   - Result: 3 files passed, 10 tests passed

3. `node scripts/audit/d01-wiring-matrix.mjs`
   - Exit: 0
   - Result: ok true, orphanCalls []

## Not run
- Full regression / typecheck / build / lint (resource/governance; pending CI).

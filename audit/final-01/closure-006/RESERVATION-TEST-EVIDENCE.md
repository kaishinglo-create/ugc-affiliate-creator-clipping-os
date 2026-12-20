# RESERVATION-TEST-EVIDENCE (CLOSURE-006)

## Executed (no DB mutation)

- `node node_modules/vitest/vitest.mjs run tests/media-reservation-contract.test.ts` (canonical worktree; node_modules symlinked to historical repo for execution, then removed)
  - EXIT 0
  - Result: 1 test file passed, 5 tests passed
  - Covers: fail-closed error classification, invalid reserve/release input rejection, invalid preflight input rejection, fail-closed wrapper behavior.

## Static / typecheck

- `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json`
  - EXIT 2
  - Cause: missing `src/generated/prisma` in canonical worktree + unrelated pre-existing implicit-any errors in existing files.
  - No type errors reported for changed files: `src/index.ts`, `src/video/media-buffer-reservations.ts`, `tests/media-reservation-contract.test.ts`.

## Not executed (blocked / out of scope for FINAL-01)

- DB migration apply/status (FORBIDDEN in FINAL-01).
- DB-dependent integration tests (`tests/media-api.test.ts`, `tests/media-jobs.test.ts`, `tests/media-release*.test.ts` not present as original lost file) not run.
- RLS/runtime/STOP fresh matrix (FINAL-03).

## Notes

- Index guard fixed semantically: export/export-batch now require operator role + STOP clear + reservation runtime preflight (fail-closed). This is stricter than prior behavior; DB-dependent tests expecting pre-guard behavior may need contract-aligned update after runtime acceptance.
- Reconstruction only; original lost delta not recovered.

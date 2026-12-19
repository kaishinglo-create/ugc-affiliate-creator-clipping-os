# SYNC-015 – re-reconcile verified SYNC-014 with current main (2026-12-19)

Status: isolated integration candidate; fresh CI required. STOP_ACTIVE / FREE_ONLY / FAIL_CLOSED. No production migration, provider, publication, paid action or deploy.

## Observed inputs
- Main: `74cc0d707264d9935b9e19b24673e0000ac27c5f` (advanced externally since SYNC-014 reconciliation).
- Fully verified prior candidate: `dd692683b5833fc4fca9ef47ca26dfc80b3d48dc`. Regular CI 50470969156 success (228 files, 1018 tests, 10 isolated E2E, lint 0 errors/7 warnings); Owner Cockpit Acceptance 50470969243 success (including extended browser, local media and isolated full QA twice). #170 regular CI 50471255184 and Owner Cockpit 50471255173 also successful.
- R2 fast-forwarded without force to `dd692683b5833fc4fca9ef47ca26dfc80b3d48dc`; no main update performed during this repair.
- PRs #170, #172, #173, #174, #176 now reported merged to main; #178 merged to R2. #175 remains open; its head is an ancestor of the verified candidate. Do not separately merge it; reassess after actual main ancestry verification.

## Reconciliation
Tree-based three-way comparison with common ancestor `c9e30e4839af85c346a73c26ecaa521a5b01de0b`: 81 same changed paths, 221 candidate-only differences, 5 main-only paths, 2 jointly differing paths. Preserve latest main bytes for AGENTS.md, CI_REPRODUCIBILITY_REPORT.md, CONSOLIDATED_FEATURE_MATRIX.json, INTEGRATION_CAPABILITY_MATRIX.md and docs/testing/evidence/phase-k/security-evidence.json. The latter preserves historical failure evidence; do not treat it as current acceptance. Retain verified candidate Prisma schema (only whitespace differs from main) and src/index.ts (adds KDP route import/registration; all other lines identical). No code regression, gate weakening or machine-local dependency symlinks introduced. Prior evidence is not a substitute for testing the new exact head.

## Remaining gates
Fresh CI including isolated database migrations, typecheck, build, test, lint, isolated and extended browser/media/QA. Confirm main head did not advance; consult documented technical/legal merge gates. Production release remains blocked regardless of code integration.

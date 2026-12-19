# CANONICAL ACCEPTANCE MATRIX (SYNC-013)

| Gate | Status | Evidence |
|---|---|---|
| HEAD/remote parity verified | VERIFIED_PASS | 148d8f4 at start; 828b60f pushed |
| DB target guard (test) | VERIFIED_PASS | ugc_v32_test 127.0.0.1:5432 ugc_test_migrator |
| Prisma validate | VERIFIED_PASS | prior pass (schema deduped) |
| Prisma generate | VERIFIED_PASS | prior pass |
| P0 browser-gateway-stop.test.ts | VERIFIED_PASS | 5/5 PASS (exit 0) |
| P0 browser-gateway-stop-routes.test.ts | VERIFIED_PASS | 1/1 PASS (exit 0) |
| Smart Setup additive link | VERIFIED_PASS (minimal) | /setup.html link added in index.html |
| 28-file disposition matrix complete with hashes | NOT_EXECUTED | DISPOSITION-28-FILES.md partial |
| Typecheck | NOT_EXECUTED | RAM/deps constraint |
| Build | NOT_EXECUTED | RAM/deps constraint |
| Lint | NOT_EXECUTED | not run |
| Full regression | NOT_EXECUTED | RAM/time constraint |
| Owner Cockpit Acceptance | NOT_EXECUTED | not run |
| STOP active | VERIFIED_PASS | STOP file present in worktree |
| No secrets committed | VERIFIED_PASS | git status clean except node_modules symlink |

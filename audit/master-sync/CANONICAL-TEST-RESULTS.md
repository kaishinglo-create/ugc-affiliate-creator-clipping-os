# CANONICAL TEST RESULTS (SYNC-004)

## Executed in this run
- No build/typecheck/tests executed on canonical branch `integration/ugc-master-canonical-sync-001` in this step (clean merge, resource-constrained; avoid redundant heavy runs).

## Reused evidence (source/orchestrator context)
- Typecheck C22b PASS (EXIT 0) — see audit/master-11/regression/typecheck-c22b-20261219T015958Z/
- Build C22 PASS (EXIT 0) — audit/master-11/regression/build-c22-20261219T020321Z/
- Prisma validate PASS (EXIT 0) — audit/master-11/regression/prisma-validate-c25.log
- Regression queue 19/19 PASS — audit/master-11/regression/REGRESSION-QUEUE.json
- STOP/security batch 38/38 PASS — audit/master-11/regression/stop-security-c25/stop-security-c25-20261219T023207Z.*
- Orchestration audit atomicity 2/2 PASS — audit/master-11/regression/rls-auditevent-c25-20261219T023331Z.*
- Browser smoke: PARTIAL/FAIL in isolated run (profile-name remained "Not signed in") — audit/master-11/regression/pw-ugc-smoke-c27.log

## Not verified
- Canonical-branch isolated build/test.
- Full 4-business E2E on canonical.
- MT-044 full matrix.
- INT-05 closure.

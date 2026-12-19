# CI ROOT CAUSE (Run 50465760679)

## Baseline
- CI: 1002/1006 tests PASS, 223/227 files PASS, 4 failures.

## Failures

| # | Test/Script | Root cause | Fix |
|---|---|---|---|
| 1 | `scripts/audit/d01-wiring-matrix.mjs` | Scanner read only `src/index.ts`; new KDP frontend calls (`/api/kdp/overview`, `/api/kdp/projects`, POST `/api/kdp/projects`) registered in `src/kdp/routes.ts` were reported as orphan calls. | Updated scanner to include `src/kdp/routes.ts` source. |
| 2 | `tests/fe-be-contract.test.ts` | Same modular-route blind spot: test scanned only `src/index.ts` for backend routes. | Included `src/kdp/routes.ts` in backendSources (guard strengthened/generalized, not weakened). |
| 3 | `tests/kdp-foundation-contract.test.ts` STOP test expected `STOP_ACTIVE` but got `KDP_NOT_FOUND` | Test set `UGC_STOP_FILE=path.resolve('docs/completion/controller/STOP')` expecting active STOP. Local worktree had that ignored file; CI checkout did not. So STOP gate saw missing file => cleared => handler continued to project lookup. | Test now creates isolated temp STOP flag file and points `UGC_STOP_FILE` to it (CI-safe, no global STOP disable). |
| 4 | `tests/kdp-local-export.test.ts` 2 STOP tests expected throw but export succeeded | Same cause: relied on missing-in-CI ignored STOP file. Also exposed P0: local export tool did not check STOP at all before fix. | Added STOP guards in `src/kdp/local-export.ts` before render/write/finalize; tests use isolated temp STOP flag files; added mid-flight STOP test. |

## Local vs CI STOP config difference
- Local: `docs/completion/controller/STOP` existed as untracked gitignored file.
- CI: file absent (not committed). Env vars not set. Therefore stop gate correctly reported cleared.
- Fix: tests no longer depend on repo-local ignored file; they create isolated STOP flag files.

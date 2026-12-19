# KDP TEST MATRIX

| Area | Test | Status | Result |
|---|---|---|---|
| Route contract | `tests/kdp-foundation-contract.test.ts` registers routes | EXECUTED | PASS |
| STOP gate | export prep blocked when STOP active | EXECUTED | PASS (409 STOP_ACTIVE) |
| API validation | invalid body/title/format/decision | NOT EXECUTED | TODO |
| Workspace isolation | cross-workspace project read/write denied | NOT EXECUTED | needs DB/integration harness |
| RBAC | non-owner/member roles | NOT EXECUTED | needs role harness |
| Job idempotency | export/job dedupe | NOT_EXECUTED | no job dispatch yet |
| Export artifacts | real PDF/EPUB generation + SHA256 | BLOCKED | no verified local runtime |
| Compliance/metadata | full schema validation | NOT EXECUTED | TODO |
| UI contract | KDP view renders/calls API | NOT EXECUTED | UI contract test TODO |
| R-KDP controller mapping | state/task mapping | NOT EXECUTED | MT-044/INT-05 mapping unclear |

## Executed command
- `node node_modules/vitest/vitest.mjs run tests/kdp-foundation-contract.test.ts --reporter=verbose`
- Exit: 0
- Result: 1 file passed, 2 tests passed

## Not run (resource/governance)
- typecheck/build/lint/full regression (no full regression under unchanged resource conditions).

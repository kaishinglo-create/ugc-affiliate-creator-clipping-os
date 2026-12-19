# SECURITY REPAIR

## P0 STOP hardening (fixed)
- `src/kdp/local-export.ts`: added `assertStopCleared()` using existing `stopGateActive()/StopGateError` before render, before each write, and before finalize. Temp files cleaned on failure.
- Mid-flight STOP test added: export succeeds when STOP cleared, then STOP activated, next export blocked and no artifacts written.
- Fail-closed: existing `stop-gate.ts` returns active on FS errors (unchanged, reused).

## KDP API security fixes (minimal)
- DB read failure no longer treated as empty state (`KDP_STATE_READ_FAILED` 503).
- Generic PATCH cannot set `APPROVED` (`KDP_APPROVAL_REQUIRED` 403); approval only via owner-approval endpoint.
- Royalty import rejects `projectId` not found in workspace (`KDP_PROJECT_REF_NOT_FOUND` 404).
- Compliance PASS recorded as `[SELF_REPORTED_NOT_VERIFIED]` note (no technical verification claim).

## Remaining (not fixed in this patch)
- Relational RLS/FORCE RLS not applied (migration not authorized).
- No AuditEvent emission for KDP mutations.
- No idempotency keys / lost-update concurrency guard for JSON-state writes.
- No rate-limit/budget guard on KDP routes.
- Future job/agent callers must use same guarded export functions (now guarded).

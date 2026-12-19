# CANONICAL BASELINE DECISION (SYNC-011)

## Decision
Selected baseline: `integration/ugc-master-canonical-sync-001` @ `4b2b39ab0799c652d65db042952a580b4c82a1e6` (local, verified).

## Why
- Already contains `origin/main@19dd37ed42e1e6adf101832fb0823d3d7d67c649` + merged `integration/orchestrator-v32-20261216T2105Z@905235ee2676fa8c9d842e7d766848268cfdbc38` + MASTER-11 C25-C28 evidence (per SYNC-006/009 reports).
- Preserves orchestrator backend/security fixes (STOP/Auth/RLS/Media lifecycle) and avoids regressing to older main-only state.
- `origin/main` advanced to `12bc3efe564df253cd847f1b54c2f960614f1646` (verified by fetch) — delta not merged in this pass; recorded as follow-up check.

## Alternatives rejected
- `origin/main@12bc3ef` alone: lacks orchestrator integration and dirty-worktree implementations.
- cockpit worktree (5e8f8a4): older backend base; would risk regressing canonical security fixes.

## STOP
- STOP marker created in integration worktree: `docs/completion/controller/STOP`.

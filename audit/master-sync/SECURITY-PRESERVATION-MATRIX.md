# SECURITY PRESERVATION MATRIX (SYNC-011)

| Control | Status | Evidence/Action |
|---|---|---|
| STOP gate active | PRESERVED | `docs/completion/controller/STOP` created in integration worktree |
| Canonical backend src/index.ts | PRESERVED | not overwritten by cockpit version |
| Canonical stop-gate/engine/jobs/publishing/media/browser-gateway | PRESERVED | existing Cell A files skipped (not overwritten) |
| Auth/RLS/FORCE RLS/workspace isolation | PRESERVED | no schema/DB/runtime changes; no RLS code overwritten |
| No secrets exported | PRESERVED | diff secret scan PASS |
| No migration/deploy/live provider | PRESERVED | no DB commands, no deploy, no installs |
| .gitignore updated | APPLIED | from cockpit overlay (includes STOP ignore etc.) |
| package.json merge | SAFE | only additive scripts merged; no dep changes |

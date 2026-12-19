# KDP RLS SECURITY MATRIX

| Control | Status | Evidence |
|---|---|---|
| Route auth | PASS | requireAuthWorkspace on all routes |
| RBAC write | PASS | OWNER/ADMIN only; test PASS (403) |
| RBAC read | PASS | workspace members |
| Workspace isolation (runtime) | PASS (foundation) | withWorkspaceTransaction + workspaceId scoping |
| STOP export side effect | PASS | 409 STOP_ACTIVE; test PASS |
| Relational RLS/FORCE RLS | PREPARED_NOT_APPLIED | migration draft notes only |
| AuditEvent | OPEN | not wired |
| Rate limit/budget | OPEN | not wired |
| Secrets | PASS | none |

DB tests not run (no authorized migration / not requested).

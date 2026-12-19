# KDP SECURITY MATRIX

| Control | Status | Evidence |
|---|---|---|
| Auth required | IMPLEMENTED | all routes use `preHandler: requireAuthWorkspace` |
| Workspace isolation | IMPLEMENTED (foundation) | state read/write via `withWorkspaceTransaction(workspaceId, ...)` and project.workspaceId checks |
| STOP gate for side-effect action | IMPLEMENTED | `/api/kdp/projects/:id/exports` checks `stopGateActive()` first; contract test PASS |
| No external KDP/Amazon calls | IMPLEMENTED | no network clients in kdp routes |
| No auto publish | IMPLEMENTED | no publish endpoints |
| Owner approval | IMPLEMENTED (record) | approval endpoint + status transition |
| Input validation | IMPLEMENTED (basic) | type/length/enum/range checks |
| RLS/FORCE RLS on KDP tables | PREPARED_NOT_APPLIED | migration draft includes RLS requirement; no DB migration applied |
| Audit events for KDP mutations | NOT_IMPLEMENTED | next slice |
| Budget/rate limits for KDP jobs | NOT_IMPLEMENTED | no job dispatch yet |
| Copyright/license provenance | NOT_IMPLEMENTED | compliance fields only |
| AI content declaration | PARTIAL | metadata.aiContentDeclared field exists |
| CSRF/session protections | INHERITED | existing app auth/session middleware |

## Fail-closed notes
- STOP active => export prep returns 409 STOP_ACTIVE.
- Missing project => 404.
- Invalid input => 400.

# KDP ARCHITECTURE CONTRACT

## Integration principle
KDP is a 4th business area inside existing UGC-OS monolith. No second auth/DB/agent platform.

## Reused platform components
- Auth/workspace: `requireAuthWorkspace` preHandler.
- DB isolation: `withWorkspaceTransaction(workspaceId, fn)` + workspace-scoped records.
- Storage (foundation): `OperationalPolicy` JSON key `kdp_department_foundation_v1` (no migration). Target: dedicated KDP tables with RLS/FORCE RLS (migration prepared).
- STOP: `stopGateActive()` checked before export-prep side-effect endpoint.
- Owner approval: approval records endpoint (`/api/kdp/projects/:id/owner-approval`).
- Audit/finance/jobs/media: not deeply wired yet; integration points documented for next slice.

## Boundaries
- No external Amazon/KDP API calls.
- No publishing/upload.
- No payments.
- No secrets.
- No auto-publication.

## API namespace
`/api/kdp/*` (registered in `src/index.ts`).

## UI
Existing `public/app.js` KDP view replaced with API-backed foundation workspace; honest NOT_IMPLEMENTED labels.

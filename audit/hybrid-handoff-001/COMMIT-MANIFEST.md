# COMMIT MANIFEST (proposed, NOT executed)

## Branch candidate
- Proposed branch: `feature/kdp-department-foundation` (already exists locally) or `handoff/kdp-foundation-gh-verify-001` (if owner wants isolated handoff branch)
- Base: `4282935d0329bb6a9b89e92297e73e3c66b37b9e`
- No changes to `main`.

## Files to include (exact)
- `public/app.js`
- `src/index.ts`
- `src/kdp/routes.ts`
- `src/kdp/local-export.ts`
- `tests/kdp-foundation-contract.test.ts`
- `tests/kdp-local-export.test.ts`
- `prisma/migrations_prepared/20261219000000_kdp_foundation/migration.sql`
- `audit/kdp-master-001/ARCHITECTURE-CONTRACT.md`
- `audit/kdp-master-001/CANONICAL-INTEGRATION-PLAN.md`
- `audit/kdp-master-001/IMPLEMENTATION-REPORT.md`
- `audit/kdp-master-001/KDP-AGENT-REGISTRY.md`
- `audit/kdp-master-001/KDP-API-CONTRACT.md`
- `audit/kdp-master-001/KDP-DATA-MODEL.md`
- `audit/kdp-master-001/KDP-PRODUCTION-PIPELINE.md`
- `audit/kdp-master-001/KDP-REMAINING-BACKLOG.md`
- `audit/kdp-master-001/KDP-SECURITY-MATRIX.md`
- `audit/kdp-master-001/KDP-TEST-MATRIX.md`
- `audit/kdp-master-001/KDP-UI-INVENTORY.md`
- `audit/kdp-master-002/AUDIT-JOB-FINANCE-INTEGRATION.md`
- `audit/kdp-master-002/BOOK-TEMPLATE-REGISTRY.md`
- `audit/kdp-master-002/COMPLIANCE-ENGINE.md`
- `audit/kdp-master-002/EXPORT-VALIDATION.md`
- `audit/kdp-master-002/FOUNDATION-REVIEW.md`
- `audit/kdp-master-002/HYBRID-HANDOFF-001.md`
- `audit/kdp-master-002/IMPLEMENTATION-REPORT.md`
- `audit/kdp-master-002/KDP-RLS-SECURITY-MATRIX.md`
- `audit/kdp-master-002/KDP-TEST-EVIDENCE.md`
- `audit/kdp-master-002/LOCAL-PRODUCTION-RUNTIME.md`
- `audit/kdp-master-002/MIGRATION-AND-ROLLBACK.md`
- `audit/kdp-master-002/R-KDP-CONTROLLER-MAPPING.md`
- `audit/kdp-master-002/RELATIONAL-PERSISTENCE.md`
- `audit/kdp-master-002/REMAINING-BLOCKERS.md`
- `audit/hybrid-handoff-001/HANDOFF-REPORT.md`
- `audit/hybrid-handoff-001/COMMIT-MANIFEST.md`
- `audit/hybrid-handoff-001/SECURITY-PREFLIGHT.md`
- `audit/hybrid-handoff-001/CI-COST-AND-DEPLOY-GUARD.md`
- `audit/hybrid-handoff-001/GITHUB-TEST-PLAN.md`
- `audit/hybrid-handoff-001/KDP-REMAINING-WORK.md`

## Files to exclude
- `.env*` (none tracked)
- `node_modules/`, `dist/`, `.tmp/`
- `/tmp/opencode/kdp-fixture-001/*` binaries (reproducible via test; hashes recorded)
- DB dumps / prod data / credentials
- `docs/completion/controller/STOP` (local untracked safety marker)
- `audit/master-sync/*` (belongs to other worktree)

## Diff stat (current)
- `public/app.js` | +70 -6
- `src/index.ts` | +2 -0
- 29 new files (code/tests/audit/prepared migration)

## Proposed commit message (if approved)
`feat(kdp): foundation api/ui + local fixture export (stop-safe, no migration applied)`

## Preconditions before commit
- Owner approval for file list and commit.
- Acknowledge STOP-policy gap for direct export script (see SECURITY-PREFLIGHT.md).

# KDP DATA MODEL (Foundation / Target)

## Foundation (implemented now, no migration)
- Storage: `OperationalPolicy` row per workspace, key `kdp_department_foundation_v1`.
- Shape: `{ version:1, projects: KdpProject[], royalties: [] }`
- Project fields: id, workspaceId, title/subtitle/language/productType/status/keywords/niche, manuscript(status/wordCount), chapters[], cover(status/assetRef/notes), layout(status/trimSize/notes), metadata(author/description/categories/isbn/aiContentDeclared), compliance[], approvals[], exports[], timestamps.
- Royalty: manual import/fixture only (amountCents, currency, period, market, source).

## Target relational model (prepared, NOT applied)
Prepared SQL: `prisma/migrations_prepared/20261219000000_kdp_foundation/migration.sql`
Tables:
- `KdpBookProject` (workspace-scoped)
- `KdpChapter` (project+workspace)
- `KdpComplianceCheck` (project+workspace)
- `KdpOwnerApproval` (project+workspace)
- `KdpExportArtifact` (project+workspace)
- `KdpRoyaltyRecord` (workspace, optional project)

## Required before migration apply
- Owner/DB authorization.
- RLS ENABLE + FORCE + workspace_isolation policies on all Kdp* tables.
- Minimal grants to approved app role only; no PUBLIC.
- Rollback SQL reviewed.
- Test DB guard (`ugc_v32_test`).

## Idempotency/audit notes
- Foundation JSON writes are last-write via upsert (single workspace key). Relational target should add idempotency keys for imports/exports/jobs.
- AuditEvent integration for mutating KDP actions is next slice.

# MIGRATION AND ROLLBACK

## Prepared
- `prisma/migrations_prepared/20261219000000_kdp_foundation/migration.sql` (NOT in active prisma/migrations; not applied).

## Checks before apply (owner-authorized only)
- DB guard: `node --env-file=.env.test.local scripts/verify-test-db-target.mjs` => ugc_v32_test.
- Review SQL + RLS/FORCE RLS + grants.
- Backup/snapshot per policy.

## Rollback (draft)
- Drop KDP tables in reverse dependency order (KdpRoyaltyRecord, KdpExportArtifact, KdpOwnerApproval, KdpComplianceCheck, KdpChapter, KdpBookProject) after confirming no dependent data.
- Full rollback SQL must be finalized before apply.

## Status
NOT APPLIED / NO AUTHORIZATION.

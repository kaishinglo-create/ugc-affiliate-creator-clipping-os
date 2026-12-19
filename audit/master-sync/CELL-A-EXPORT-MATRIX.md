# CELL A EXPORT MATRIX (SYNC-010)

Source: `/home/kaishinglo/ugc-affiliate-creator-clipping-os` (5e8f8a40) dirty entries bucket=ORCHESTRATOR_CELL_A (53 path entries).

## Export
- Branch: `backup/ugc-cell-a-sync-010`
- SHA: `5b4806b3028ebb25045fd5f26899c6074cbd4aad`
- Remote: https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/tree/backup/ugc-cell-a-sync-010
- Files committed: 54 (53 entries; `scripts/audit/` dir expanded to 2 files)
- Restore: 54/54 SHA256 MATCH vs source
- Secret scan: PASS (name + diff pattern)
- Tests: NOT_RUN

## Exported entries
| Path | Class | Status |
|---|---|---|
| eslint.config.js | CONFIG_SAFE | EXPORTED+RESTORE_VERIFIED |
| pilots/api-anything/package-lock.json | PRODUCT_CODE/LOCK | EXPORTED+RESTORE_VERIFIED |
| pilots/api-anything/smoke.mjs | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/browser-gateway.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/engine.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/jobs.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/media-composition.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/media-release.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/phase-g-pipeline.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/publishing.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/stop-gate.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/agnes-media.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/agnes-video-service.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/audio-mux.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/autonomous-runner-state.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/budget-enforcement.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/cross-business-margin.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/financial-engine.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/remotion-adapters.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/remotion-render.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/remotion-templates.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/revenue-read-model.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/video/clipforge-adapter.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/video/media-buffer-policy.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/video/media-buffer-reservations.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| src/video/provider-router.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| scripts/agent-workflow-dryrun.mjs | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| scripts/agnes-runtime.sh | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| scripts/audit/ (2 files) | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| scripts/autonomous-runner.mjs | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| scripts/business-workforce-dryrun.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| scripts/c01-c18-fullstack-acceptance.mjs | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| scripts/content-production-batch.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| scripts/master-execution-controller.mjs | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| scripts/master-execution-controller.selftest.mjs | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| scripts/quality-gate-2.mjs | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| scripts/remotion-small-render.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| scripts/render-asset-test.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| scripts/render-props-test.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| scripts/render-resource-matrix.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| scripts/render-third-variant.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| scripts/segmented-render.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| scripts/test-batch-runner.mjs | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| scripts/validate-master-execution-state.mjs | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| scripts/video-production-test.ts | PRODUCT_CODE | EXPORTED+RESTORE_VERIFIED |
| prisma/migrations/20261209220000_clipforge_job_type/ | MIGRATION | EXPORTED+RESTORE_VERIFIED |
| prisma/migrations/20261210000000_media_buffer_atomic_reservations/ | MIGRATION | EXPORTED+RESTORE_VERIFIED |
| prisma/migrations/20261210160000_agnes_studio_foundation/ | MIGRATION | EXPORTED+RESTORE_VERIFIED |
| prisma/migrations/20261210180000_remotion_render_job_type/ | MIGRATION | EXPORTED+RESTORE_VERIFIED |
| prisma/migrations/20261213010000_cross_business_revenue/ | MIGRATION | EXPORTED+RESTORE_VERIFIED |
| prisma/migrations/20261213020000_cross_business_cost_buckets/ | MIGRATION | EXPORTED+RESTORE_VERIFIED |
| prisma/migrations/20261213030000_budget_reservations/ | MIGRATION | EXPORTED+RESTORE_VERIFIED |
| prisma/migrations/20261213040000_financial_engine_completion/ | MIGRATION | EXPORTED+RESTORE_VERIFIED |

## Notes
- Shared conflict files `package.json` and `prisma/schema.prisma` are NOT in Cell A packet; handled in SHARED-INTEGRATION-CONFLICT-PLAN.md.
- No migrations executed. No deps installed.

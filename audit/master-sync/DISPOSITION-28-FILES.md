# DISPOSITION 28 FILES (SYNC-013)

Status: PARTIAL / NOT_FULLY_GENERATED

Context: The 28 Cell A existing backend files were skipped in SYNC-011 additive copy and then partially superseded by merge of `origin/integration/ugc-master-canonical-sync-011` (142539b) in SYNC-011.1, which included "fix(cell-a): reconcile schema and Agnes RLS..." and security/cockpit wiring fixes.

| File | Disposition | Evidence | Notes |
|---|---|---|---|
| eslint.config.js | ALREADY_PRESENT/REVIEWED | existed in canonical; not overwritten | no diff proof captured this pass |
| pilots/api-anything/package-lock.json | ALREADY_PRESENT | existed in canonical | |
| pilots/api-anything/smoke.mjs | ALREADY_PRESENT | existed in canonical | |
| src/browser-gateway.ts | INTEGRATED+FIXED | modified in SYNC-013 (443cf86) STOP fix; tests PASS | P0 closed |
| src/engine.ts | ALREADY_PRESENT/SUPERSEDED_BY_CANONICAL | canonical preserved | needs 3-way hash proof |
| src/jobs.ts | ALREADY_PRESENT/SUPERSEDED_BY_CANONICAL | canonical preserved | needs 3-way hash proof |
| src/media-composition.ts | ALREADY_PRESENT/SUPERSEDED_BY_CANONICAL | canonical preserved | needs 3-way hash proof |
| src/media-release.ts | ALREADY_PRESENT/SUPERSEDED_BY_CANONICAL | canonical preserved | needs 3-way hash proof |
| src/phase-g-pipeline.ts | ALREADY_PRESENT/SUPERSEDED_BY_CANONICAL | canonical preserved | needs 3-way hash proof |
| src/publishing.ts | ALREADY_PRESENT/SUPERSEDED_BY_CANONICAL | canonical preserved | needs 3-way hash proof |
| src/stop-gate.ts | ALREADY_PRESENT/SUPERSEDED_BY_CANONICAL | canonical preserved | needs 3-way hash proof |
| prisma/migrations/20261209220000_clipforge_job_type/ | ALREADY_PRESENT | existed in canonical | |
| prisma/migrations/20261210000000_media_buffer_atomic_reservations/ | ALREADY_PRESENT | existed in canonical | |
| prisma/migrations/20261210160000_agnes_studio_foundation/ | ALREADY_PRESENT | existed in canonical | |
| prisma/migrations/20261210180000_remotion_render_job_type/ | ALREADY_PRESENT | existed in canonical | |
| prisma/migrations/20261213010000_cross_business_revenue/ | ALREADY_PRESENT | existed in canonical | |
| prisma/migrations/20261213020000_cross_business_cost_buckets/ | ALREADY_PRESENT | existed in canonical | |
| prisma/migrations/20261213030000_budget_reservations/ | ALREADY_PRESENT | existed in canonical | |
| prisma/migrations/20261213040000_financial_engine_completion/ | ALREADY_PRESENT | existed in canonical | |
| src/agnes-media.ts | ALREADY_PRESENT/SUPERSEDED_BY_CANONICAL | canonical preserved | |
| src/agnes-video-service.ts | ALREADY_PRESENT/SUPERSEDED_BY_CANONICAL | canonical preserved | |
| src/cross-business-margin.ts | ALREADY_PRESENT/SUPERSEDED_BY_CANONICAL | canonical preserved | |
| src/financial-engine.ts | RECONCILED_BY_011_MERGE | conflict resolved taking 011 side during merge | needs hash proof |
| src/remotion-render.ts | ALREADY_PRESENT/SUPERSEDED_BY_CANONICAL | canonical preserved | |
| src/remotion-templates.ts | ALREADY_PRESENT/SUPERSEDED_BY_CANONICAL | canonical preserved | |
| src/revenue-read-model.ts | ALREADY_PRESENT/SUPERSEDED_BY_CANONICAL | canonical preserved | |
| src/video/media-buffer-policy.ts | ALREADY_PRESENT/SUPERSEDED_BY_CANONICAL | canonical preserved | |
| src/video/media-buffer-reservations.ts | ALREADY_PRESENT/SUPERSEDED_BY_CANONICAL | canonical preserved | |

Per-file source/backup/canonical SHA256 and 3-way diff evidence: NOT_EXECUTED (requires full hash matrix generation).

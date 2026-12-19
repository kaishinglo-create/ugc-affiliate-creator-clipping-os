# OWNER COCKPIT EXPORT MATRIX (SYNC-009)

## Source
- Worktree: /home/kaishinglo/ugc-affiliate-creator-clipping-os
- Branch: feature/dashboard-pixel-perfect-reference @ 5e8f8a40f8762f2e4160d148aabaa8f57f7bca0f
- Dirty entries total: 306 (classified earlier; not all unique product files)

## Exported packet B1/B7/B8 (20 files)
| File | Class | Package | Status |
|---|---|---|---|
| public/app.js | PRODUCT_CODE | B1/B7 | EXPORTED+RESTORE_VERIFIED |
| public/dashboard.css | PRODUCT_CODE | B1/B7 | EXPORTED+RESTORE_VERIFIED |
| public/dashboard.js | PRODUCT_CODE | B1/B7 | EXPORTED+RESTORE_VERIFIED |
| public/index.html | PRODUCT_CODE | B1/B7 | EXPORTED+RESTORE_VERIFIED |
| src/index.ts | PRODUCT_CODE | B8 | EXPORTED+RESTORE_VERIFIED |
| playwright.config.ts | TEST_CODE/CONFIG | B8 | EXPORTED+RESTORE_VERIFIED |
| scripts/owner-cockpit-visual-acceptance.mjs | PRODUCT_CODE | B1 | EXPORTED+RESTORE_VERIFIED |
| scripts/phase-g-frontend-acceptance.mjs | PRODUCT_CODE | B8 | EXPORTED+RESTORE_VERIFIED |
| scripts/phase-g-mece-browsercheck.mjs | PRODUCT_CODE | B8 | EXPORTED+RESTORE_VERIFIED |
| scripts/responsive-18x5-acceptance.mjs | PRODUCT_CODE | B7 | EXPORTED+RESTORE_VERIFIED |
| scripts/role-matrix-browser-acceptance.mjs | PRODUCT_CODE | B6/B8 | EXPORTED+RESTORE_VERIFIED |
| tests/e2e/api-integrations.spec.ts | TEST_CODE | B8 | EXPORTED+RESTORE_VERIFIED |
| tests/e2e/mece.spec.ts | TEST_CODE | B8 | EXPORTED+RESTORE_VERIFIED |
| tests/e2e/ugc-smoke.spec.ts | TEST_CODE | B8 | EXPORTED+RESTORE_VERIFIED |
| tests/frontend-controls.test.ts | TEST_CODE | B1 | EXPORTED+RESTORE_VERIFIED |
| tests/owner-cockpit-group-contract.test.ts | TEST_CODE | B1 | EXPORTED+RESTORE_VERIFIED |
| tests/owner-cockpit-p0.test.ts | TEST_CODE | B1 | EXPORTED+RESTORE_VERIFIED |
| tests/owner-cockpit-stop-consistency.test.ts | TEST_CODE | B6 | EXPORTED+RESTORE_VERIFIED |
| tests/responsive-18x5-contract.test.ts | TEST_CODE | B7 | EXPORTED+RESTORE_VERIFIED |
| tests/role-matrix-contract.test.ts | TEST_CODE | B6/B8 | EXPORTED+RESTORE_VERIFIED |

## Not exported (remaining from 306)
- Docs/audit/roadmap/.mece evidence (large, mixed sensitivity/review need)
- .opencode agents/commands/config (separate cell / review needed)
- Other product code not cockpit-core (remotion/agnes/financial/cross-business/video-provider etc.) — belongs to other cells
- Generated/temp/node_modules none staged
- UNKNOWN/sensitive: none intentionally exported

## Status
- B1/B7/B8 curated packet: BACKED_UP + RESTORE_VERIFIED + PARTIALLY_TECHNICALLY_VERIFIED
- Cell B full 306: PARTIALLY_EXPORTED

## Closure packet (SYNC-009.1) — 4 files
| File | Class | Package | Status |
|---|---|---|---|
| public/clipforge-studio.css | PRODUCT_CODE | B3/UI | EXPORTED+RESTORE_VERIFIED |
| public/clipforge-studio.html | PRODUCT_CODE | B3/UI | EXPORTED+RESTORE_VERIFIED |
| public/clipforge-studio.js | PRODUCT_CODE | B3/UI | EXPORTED+RESTORE_VERIFIED |
| public/studio/remotion/index.html | PRODUCT_CODE | B3/UI | EXPORTED+RESTORE_VERIFIED |

## Handoffs
- ORCHESTRATOR_CELL_A: 53
- REMAINING_IMPLEMENTATION_CELL_F: 104
- DOCUMENTATION: 90
- UNKNOWN: 34
- SHARED_INTEGRATION_CONFLICT: 2 (package.json, prisma/schema.prisma)

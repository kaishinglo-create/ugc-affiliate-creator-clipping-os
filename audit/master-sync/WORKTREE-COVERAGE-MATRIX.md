# WORKTREE COVERAGE MATRIX (SYNC-007)

| Worktree | Branch/HEAD | Dirty | Exported this run | Status |
|---|---|---:|---:|---|
| /home/kaishinglo/ugc-worktrees/orchestrator-v32-20261216T2105Z | integration/orchestrator-v32-20261216T2105Z @ 905235e | 36 modified / 619 untracked | evidence packet + docs exports | PARTIAL |
| /home/kaishinglo/ugc-affiliate-creator-clipping-os | feature/dashboard-pixel-perfect-reference @ 5e8f8a4 | 307 dirty | YES (24 cockpit + 54 CellA + 104 CellF + 65 docs + 53 unknown-resolved = 300 files exported; 5 not exported: 3 junk + graphify-out + my-video; 25 doc dirs review-needed; 2 shared conflicts plan-only) | PARTIALLY_EXPORTED_RESTORE_VERIFIED (safe packets) / INTEGRATION_PLAN_READY (shared conflicts) |
| /home/kaishinglo/ugc-worktrees/smart-setup-canonical-001 | integration/smart-setup-canonical-001 @ 905235e | 9 (2 mod + 7 untracked) | YES (9 product/test files) | EXPORTED_RESTORE_VERIFIED (audit/node_modules excluded) |
| /home/kaishinglo/ugc-worktrees/smart-setup-implementation-001 | smart-setup-implementation-001 @ 905235e | 9 | SAME as canonical (product/test identical; index.ts comment differs) | COVERED_BY_CANONICAL_EXPORT |
| /home/kaishinglo/ugc-affiliate-creator-clipping-os-hf-budget | feature/hyperframes-workspace-budget-reservation @ a501c52 | 3 mod + 4 untracked relevant | YES (7 files) | EXPORTED_RESTORE_VERIFIED (budget overlay) |
| /home/kaishinglo/ugc-affiliate-creator-clipping-os-hf02 | feature/hf-02-resource-governance @ 2ded581 | unknown | NO | NOT_EXPORTED |
| /home/kaishinglo/ugc-affiliate-creator-clipping-os-hf02-a501 | feature/hf-02-resource-governance-a501c522 @ 70aa819 | unknown | NO | NOT_EXPORTED |
| /home/kaishinglo/ugc-affiliate-creator-clipping-os-hf02-b3954136 | feature/hf-02-resource-governance-b3954136 @ b395413 | unknown | NO | NOT_EXPORTED |
| /home/kaishinglo/hf03-hyperframes | feature/hf-03-local-skills @ 13c3f1b | unknown | NO | NOT_EXPORTED |
| /home/kaishinglo/ugc-owner-cockpit-acceptance | detached eac916d | unknown | NO | NOT_EXPORTED |
| /home/kaishinglo/ugc-owner-cockpit-acceptance2 | detached 9a83247 | unknown | NO | NOT_EXPORTED |
| /tmp/opencode/* prunable worktrees | various | prunable | NO | NOT_EXPORTED |

Notes: original worktrees untouched. No deletions.

## SYNC-010.1 update
- Docs-closure exported: 5 dirs / 35 files (`backup/ugc-docs-closure-sync-010-1` @ 82a0ce2d6, 35/35 SHA256 MATCH).
- Evidence snapshot exported: 51 files (`backup/ugc-master-sync-evidence-010-1` @ b54cd78f, 51/51 SHA256 MATCH).
- my-video: local staging + manifest + restore verified (306/306), remote export OWNER_DECISION_REQUIRED.
- Remaining not-exported: 20 large evidence/audit dirs (review-needed), my-video remote (owner decision), 4 exclusions (junk/generated). Shared conflicts: package.json/prisma.schema plan only.

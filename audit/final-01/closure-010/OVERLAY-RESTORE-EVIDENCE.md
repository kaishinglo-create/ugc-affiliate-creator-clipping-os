# OVERLAY-RESTORE-EVIDENCE (CLOSURE-010)

## Inputs
- `/mnt/carryos/UGC-OS-BACKUP/FINAL-01-CLOSURE-003-20261219T203900Z/diffs/tracked-unstaged.diff` (392248 bytes, SHA256SUMS OK)
- `/mnt/carryos/UGC-OS-BACKUP/FINAL-01-CLOSURE-003-20261219T203900Z/diffs/staged.diff` (0 bytes, SHA256SUMS OK)

## Base determination (P0)
- Diff header: `.env.example` index `d2faeca..a77058a`.
- `git ls-tree 5e8f8a40f8762f2e4160d148aabaa8f57f7bca0f .env.example` => blob `d2faeca...` MATCH.
- Main dirty worktree HEAD: `5e8f8a40f8762f2e4160d148aabaa8f57f7bca0f` (feature/dashboard-pixel-perfect-reference, dirty).
- Conclusion: diff base = 5e8f8a4 (exact).

## Staged overlay
- `staged.diff` is empty (0 bytes). No staged overlay to reconstruct.
- Status: EXACT_RESTORE (empty staged state confirmed).

## Tracked unstaged overlay (isolated restore)
- Created clean isolated worktree: `/tmp/final01-overlay-restore` at `5e8f8a4` (detached).
- `git apply --check tracked-unstaged.diff` => RC=0.
- `git apply tracked-unstaged.diff` (unstaged form, matching original) => RC=0 (2 whitespace warnings only).
- Resulting state: `STAGED=0`, `UNSTAGED=55`, `TOTAL_STATUS=55`.
- `git diff --binary` after restore: 392248 bytes, byte-identical to backup diff (`diff -q` IDENTICAL, SHA256 match).

## Prior "5 patch conflicts" disposition
CLOSURE-009 reported `git apply --check` RC=1 conflicts in 5 test files when checked against dirty main worktree. Root cause: test was run in dirty `/home/kaishinglo/ugc-affiliate-creator-clipping-os` (dirty working tree), not a clean 5e8f8a4 worktree. Clean isolated restore proves all 5 apply cleanly.

| File | Restored | numstat | Disposition |
|---|---|---:|---|
| tests/k4-governance.test.ts | YES | +33 / -0 | EXACT_RESTORE |
| tests/media-release.test.ts | YES | +8 / -5 | EXACT_RESTORE |
| tests/owner-cockpit-p0.test.ts | YES | +12 / -3 | EXACT_RESTORE |
| tests/publishing.test.ts | YES | +7 / -1 | EXACT_RESTORE |
| tests/skill-evaluation.test.ts | YES | +1 / -1 | EXACT_RESTORE |

## Classification
- Tracked unstaged overlay: **EXACT_RESTORE**
- Staged overlay: **EXACT_RESTORE** (empty)
- No 3-way reconstruction needed. No conflict resolution applied.

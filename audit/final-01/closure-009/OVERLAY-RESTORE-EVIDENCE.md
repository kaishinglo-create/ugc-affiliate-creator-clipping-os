# OVERLAY-RESTORE-EVIDENCE (CLOSURE-009)

## Scope
Tracked/staged/untracked overlays, docs/testing/evidence, worktree deltas, non-regenerable my-video assets.

## Evidence
- Tracked unstaged diff: `closure-003/diffs/tracked-unstaged.diff` SHA256 OK. Isolated apply-check against main HEAD `5e8f8a40f8762f2e4160d148aabaa8f57f7bca0f`: **FAIL (RC=1)** with patch conflicts (`tests/k4-governance.test.ts`, `tests/media-release.test.ts`, `tests/owner-cockpit-p0.test.ts`, `tests/publishing.test.ts`, `tests/skill-evaluation.test.ts`). Diff content preserved; clean apply to moved HEAD not possible without merge resolution. No mutation performed.
- Staged diff: `closure-003/diffs/staged.diff` SHA256 OK. Not apply-tested (index-state specific).
- Untracked manifest: `closure-003/manifests/untracked-all.txt` SHA256 OK. Full per-file restore/match not completed.
- Stash overlays: 12/12 content-verified (see STASH-CONTENT-EVIDENCE.md).
- Worktree deltas: documented in closure-003 manifests (`worktrees-porcelain.txt`, status manifests) and deep audit.
- my-video source-only archive: listed/extractable; non-regenerable full assets not fully proven.

## Status
PARTIAL. Backup integrity verified; full overlay restore/apply not fully PASS due to moved-main conflicts and incomplete per-file untracked restore proof.

# STASH-CONTENT-EVIDENCE (CLOSURE-009)

## Scope
All 12 stashes in `/home/kaishinglo/ugc-affiliate-creator-clipping-os` (original repo). No stash mutation.

## Method (actual)
- Used existing isolated restore worktrees `/tmp/final01-stash-restore/wt-0..11` (created in closure-008 from original base commits; `git stash apply --index` RC=0 for all).
- Tracked content: compared `git diff HEAD --binary` in restored wt to `git diff stash^1 stash --binary` (byte-identical).
- Index/staged: compared `git diff --cached --binary` in restored wt to `git diff stash^1 stash^2 --binary` when index parent exists.
- Untracked: compared SHA256 of every file in stash untracked parent (`stash^3`) to restored worktree file content.
- External backup: compared closure-003 `stashes/stash-N.patch` SHA256 to `git stash show --binary [--include-untracked]` output; closure-003 SHA256SUMS.txt fully verified (`sha256sum -c`, no non-OK lines). Repo-all bundle also present in closure-003.

## Results
| stash | apply | tracked | index | untracked | external patch | final |
|---|---|---|---|---|---|---|
| stash@{0} 5f379296 | PASS | PASS | PASS | N/A | PASS (include-untracked hash match) | PASS_CONTENT_VERIFIED |
| stash@{1} 457e49d0 | PASS | PASS | PASS | N/A | PASS | PASS_CONTENT_VERIFIED |
| stash@{2} 803541ba | PASS | PASS | PASS | N/A | PASS | PASS_CONTENT_VERIFIED |
| stash@{3} d5078bd0 | PASS | PASS | PASS | N/A | PASS | PASS_CONTENT_VERIFIED |
| stash@{4} d2626fdc | PASS | PASS | PASS | N/A | PASS | PASS_CONTENT_VERIFIED |
| stash@{5} 05480946 | PASS | PASS | PASS | N/A | PASS | PASS_CONTENT_VERIFIED |
| stash@{6} 3c0f7c5f | PASS | PASS | PASS | PASS (2 files) | PASS | PASS_CONTENT_VERIFIED |
| stash@{7} 478b1dce | PASS | PASS | PASS | PASS (2 files) | PASS | PASS_CONTENT_VERIFIED |
| stash@{8} 43ea761d | PASS | PASS | PASS | PASS (6 files) | PASS | PASS_CONTENT_VERIFIED |
| stash@{9} 0317d4d6 | PASS | PASS | PASS | PASS (4 files) | PASS | PASS_CONTENT_VERIFIED |
| stash@{10} 59a67b62 | PASS | PASS | PASS | PASS (60 files) | PARTIAL hash diff vs show --include-untracked (patch hash 881080fa..., show hash 7e8882c2...); content verified from stash object; bundle+manifest present | PASS_WITH_EXTERNAL_PATCH_HASH_DIFF |
| stash@{11} 899290e0 | PASS | PASS | PASS | PASS (21 files) | PASS | PASS_CONTENT_VERIFIED |

## Notes
- `stash@{10}` external patch hash mismatch: backup patch bytes differ from current `git stash show --binary --include-untracked` output; tracked/index/untracked content all match stash object. Closure-003 SHA256SUMS verifies the stored patch file integrity (OK). Root cause of generation difference not re-derived (no mutation). Treat as evidence-format mismatch, not content loss.
- No temp worktrees deleted.

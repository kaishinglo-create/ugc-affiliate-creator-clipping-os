# STASH-RESTORE-EVIDENCE (CLOSURE-008)

## Scope
All 12 historical stashes in `/home/kaishinglo/ugc-affiliate-creator-clipping-os` (local git objects).

## Method (actual isolated restore)
- For each stash: created isolated temp worktree at the stash's original base commit (`git worktree add --detach /tmp/final01-stash-restore/wt-$i $BASE`).
- Applied stash with `git stash apply --index $SHA` inside that isolated worktree.
- Verified non-zero restored content via `git status --short`, `git diff`, `git diff --cached`.
- No stash applied to original worktree. No stash pop/drop. No prune/GC.

## Result
- 12/12: APPLY_RC=0, STATUS=PASS_ISOLATED_APPLY.
- Stashes with untracked parents (^3 present: stash 6,7,8,9,10,11) restored untracked files in isolated worktrees (observed in status).
- Stashes with staged/index changes (3,4,6) restored cached diffs.

## Limits
- Per-file checksum/tree match against an external stash payload manifest: NOT_COMPUTED.
- Temp worktrees left in place under /tmp/final01-stash-restore (no worktree deletion performed).
- Original stash refs unchanged.

See `RESTORE-MATRIX.json` for per-stash details.

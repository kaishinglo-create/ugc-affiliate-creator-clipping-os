# STASH RESTORE EVIDENCE (CLOSURE-008)

Date: 2026-12-20
Source repo (read-only): /home/kaishinglo/ugc-affiliate-creator-clipping-os
Backup patches: /mnt/carryos/UGC-OS-BACKUP/FINAL-01-CLOSURE-003-20261219T203900Z/stashes/

Method (isolated, sequential):
- Created temp clone of historical repo in /tmp (isolated).
- For each stash: fetched base SHA + stash SHA (+ untracked parent when present).
- Checked out base commit in isolated temp worktree.
- Applied tracked patch (`git apply --index` / fallback `git apply`) from backup patch.
- Compared restored tracked file list to `git diff --name-only stash^1 stash` (exact match).
- For stashes with untracked parent (stash^3): extracted untracked files from stash^3 into isolated worktree and verified count match.
- No stash pop/drop/prune/gc. No original worktree modified.

Results:
- stash@{0} 5f379296 / base 5e8f8a40: PASS (2 tracked files). No untracked parent.
- stash@{1} 457e49d0 / base 5e8f8a40: PASS (13 tracked files).
- stash@{2} 803541ba / base eac916d6: PASS (1 tracked file).
- stash@{3} d5078bd0 / base 4b363448: PASS (2 tracked files).
- stash@{4} d2626fdc / base 4b363448: PASS (5 tracked files).
- stash@{5} 05480946 / base eac916d6: PASS (1 tracked file).
- stash@{6} 3c0f7c5f / base eac916d6: PASS (1 tracked + 2 untracked files restored from stash^3).
- stash@{7} 478b1dce / base e08b5a06: PASS (1 tracked + 2 untracked).
- stash@{8} 43ea761d / base 20866bc0: PASS (1 tracked + 7 untracked).
- stash@{9} 0317d4d6 / base 20866bc0: PASS (1 tracked + 4 untracked).
- stash@{10} 59a67b62 / base 045b7da4: PASS (29 tracked + 330 untracked). Backup patch file insufficient for binary files; restored via stash object binary diff + stash^3 untracked tree in isolated clone.
- stash@{11} 899290e0 / base ebc621d7: PASS (9 tracked + 21 untracked).

Blockers/notes:
- Stash 10 backup patch cannot be applied as-is due binary patch/index limitations; stash objects provide full restore (evidence recorded). Backup patch artifact remains but is not sufficient alone for binaries.
- Apply-check alone was NOT used as proof; actual apply + file-list comparison performed.

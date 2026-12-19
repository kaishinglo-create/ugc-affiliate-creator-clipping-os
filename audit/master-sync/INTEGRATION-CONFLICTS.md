# INTEGRATION CONFLICTS (C28)

## High-risk conflicts / blockers
- Worktree is heavily dirty (36 modified, 605 untracked) mixing MASTER-11 evidence, code fixes, many unrelated agent/docs/files. Blind commit/push would risk secret/noise inclusion.
- .env.migration exists (ignored) but not a usable ugc_migrator path; cannot execute O1/O2 DB changes.
- External 2TB disk not present (O3 blocked).
- STOP file `docs/completion/controller/STOP` created locally (untracked) - intentional for STOP_ACTIVE but affects gate behavior.
- Existing foreign port 3000 process (not owned) blocks default e2e port.
- Smart Setup / HyperFrames / PR #143 / PR #164 not reconciled in this run.
- No merge to main.

## Not integrated
- SHK, CarryOS, Quantum Currency (excluded).

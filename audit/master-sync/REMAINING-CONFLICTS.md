# REMAINING CONFLICTS (SYNC-004)

## Integration conflicts / risks
- 655 dirty/untracked files in orchestrator worktree not classified-to-commit; many UNKNOWN.
- Main cockpit worktree (`/home/kaishinglo/ugc-affiliate-creator-clipping-os`, 306 dirty) not reconciled.
- Smart Setup worktrees (9 dirty each) not packaged.
- HyperFrames/HF02/HF03 worktrees not packaged.
- 12 stashes not exported.
- Canonical branch lacks dirty-overlay product changes (only committed code + evidence packet).
- Browser smoke failure (profile-name "Not signed in") unresolved.

## Blocked by owner/execution
- O1/O2/RB-01/RB-03: no legitimate ugc_migrator/definer-grant execution path.
- O3/RB-08: no external 2TB backup disk present.
- RB-09 T-PROD: owner gate.

## Safety blocks
- No bulk add; no secret-bearing files publishable.
- No main merge; no deploy.

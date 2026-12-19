# SYNC-011 ROLLBACK PLAN

- No main merge performed. No force push.
- Integration branch: `integration/ugc-master-canonical-sync-011-r2` @ `6f2b99fc3a70e7a79e695c63ec6540b241ee1e86` (pushed). Original branch name collision: remote already had `integration/ugc-master-canonical-sync-011` @ `142539b7bedeac5b8e1b9048a0429b192e262077` (not overwritten).
- Rollback: do not merge `integration/ugc-master-canonical-sync-011-r2`; delete remote branch only with explicit owner approval; keep canonical `integration/ugc-master-canonical-sync-001@4b2b39a` unchanged.
- Local worktree: `~/ugc-worktrees/ugc-master-canonical-sync-011` (can be removed only with explicit approval; no deletion performed).
- Original dirty worktrees untouched.

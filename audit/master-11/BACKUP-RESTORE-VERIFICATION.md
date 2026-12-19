# Backup Restore Verification (O3)

Status: NOT EXECUTED — no backup created (external 2TB disk not present/identifiable).

## Required when target is available
- Create collision-free directory on identified external disk only.
- Copy authorized scope (repo state, git refs, dirty overlay, test DB dump from ugc_v32_test, evidence, migrations, manifests/config templates) with exclusions for node_modules/caches/tmp.
- Encrypt sensitive dumps; no secrets in manifests/logs.
- Generate SHA256 manifest and verify by re-reading from disk.
- Perform non-destructive restore test to separate authorized test target (no overwrite of existing DB/worktree).

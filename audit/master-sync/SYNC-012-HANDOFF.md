# SYNC-012 HANDOFF

## Current candidate
- Branch: `integration/ugc-master-canonical-sync-011-r2`
- SHA: `6f2b99fc3a70e7a79e695c63ec6540b241ee1e86` (pushed)
- Base: `integration/ugc-master-canonical-sync-001@4b2b39ab0799c652d65db042952a580b4c82a1e6`
- Worktree: `~/ugc-worktrees/ugc-master-canonical-sync-011`

## What SYNC-011 did
- Created isolated worktree + STOP marker.
- Semantically merged package.json scripts (additive). Kept canonical schema.
- Integrated additive packets: unknown-resolved, cockpit UI/scripts/tests, Cell F .opencode/tests, Cell A additive new files (25), my-video own source (38).
- Preserved canonical backend/security files (no overwrite of existing src/index.ts/engine/jobs/stop-gate/media/publishing/browser-gateway/etc.).
- Secret/conflict-marker/syntax checks PASS. Typecheck/build/tests NOT RUN (no node_modules, no install).

## Must do in SYNC-012
1. Install/restore deps in isolated worktree ONLY if owner approves (not approved here) OR use existing node_modules strategy.
2. 3-way merge prisma/schema.prisma (main/canonical/cockpit) then `prisma validate` only.
3. 3-way review 28 skipped Cell A existing backend files; merge only safe deltas.
4. Integrate Smart Setup and HyperFrames backup branches with conflict review.
5. Merge/review origin/main delta 12bc3ef..19dd37e? (main moved forward) carefully.
6. Run typecheck/build/targeted vitest/STOP/RLS contracts.
7. Produce full acceptance matrix.

## Blockers
- No node_modules in integration worktree.
- RAM tight (~901Mi available).
- O1/O2/RB-08/T-PROD/MASTER-11 gates unchanged.

# INTEGRATION GAP MATRIX (SYNC-011)

| Gap | Status | Notes |
|---|---|---|
| prisma/schema.prisma 3-way semantic merge | BLOCKED_NEEDS_REVIEW | canonical kept; cockpit delta not applied |
| 28 Cell A existing backend files | BLOCKED_NEEDS_3WAY_REVIEW | canonical preserved; no overwrite |
| Smart Setup integration | NOT_APPLIED | backup branch exists; needs conflict-aware merge |
| HyperFrames integration | NOT_APPLIED | backup branches exist; needs conflict-aware merge |
| origin/main delta (12bc3ef vs 19dd37e) | NOT_MERGED | fetch verified; needs review |
| node_modules / typecheck / build / vitest | BLOCKED | no deps in worktree, no install authorized, RAM tight |
| DB migration validate (ugc_v32_test) | NOT_RUN | no migration execution; O1/O2 no execution path |
| 20 large evidence dirs publication | INTENTIONALLY_LOCAL_ONLY | persistent backup verified |
| my-video 268 non-own/license-unclear | INTENTIONALLY_LOCAL_ONLY | owner decision/licensing |
| Live provider/OAuth verification | BLOCKED_BY_POLICY | no live actions |

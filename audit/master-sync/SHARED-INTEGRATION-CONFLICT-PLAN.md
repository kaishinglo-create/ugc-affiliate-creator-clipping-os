# SHARED INTEGRATION CONFLICT PLAN (SYNC-010)

Status: **INTEGRATION_PLAN_READY (NO OVERWRITE / NO MIGRATION / NO DEP INSTALL)**

## Scope
Shared conflict files from cockpit worktree dirty set:
- `package.json`
- `prisma/schema.prisma`

## Facts (observed)

### package.json
- `origin/main` vs `integration/ugc-master-canonical-sync-001` (905235e): differs (1 line added per `git diff --stat origin/main..HEAD -- package.json`).
- Cockpit worktree (`feature/dashboard-pixel-perfect-reference` @ 5e8f8a4) has local dirty change to `package.json` (not exported).
- Risk: scripts/deps may diverge; lockfile also differs in cockpit context (not in 307 list except pilots lockfile exported separately).

### prisma/schema.prisma
- `origin/main` vs canonical (905235e): differs (+167 lines).
- Cockpit worktree has local dirty change to `prisma/schema.prisma` (not exported).
- Prisma migrations already exported separately as Cell A packet (8 migration dirs) — but schema and migrations must be reconciled together.

## Required 3-way semantic merge (before any canonical integration)
Compare, per hunk/field:
1. `origin/main:package.json` / `origin/main:prisma/schema.prisma`
2. `integration/ugc-master-canonical-sync-001` (canonical) versions
3. Cockpit dirty versions (`/home/kaishinglo/ugc-affiliate-creator-clipping-os`)

Also check:
- `package-lock.json` / npm lock state (cockpit has lock changes? not in 307 but may exist elsewhere)
- Prisma migrations present in Cell A packet vs schema models
- RLS-sensitive models/relations (workspace isolation, FORCE RLS expectations)
- Script name collisions (`check`, `build`, `test`, `db:*`, media/phase scripts)
- Runtime deps (Remotion/Agnes/ffmpeg-related packages) — no installs without approval

## Proposed safe integration order
1. Produce explicit 3-way diff artifacts for both files (no apply).
2. Classify each delta: canonical-already / cockpit-only / conflict.
3. For `package.json`: merge scripts/deps manually in isolated integration worktree; regenerate lockfile only in approved env; do not install unapproved packages.
4. For `prisma/schema.prisma`: reconcile with exported migration dirs; run `prisma validate` only; NO `migrate dev`, NO deploy, NO db push.
5. Run typecheck/build/tests after merge in isolated worktree with existing deps.
6. Only then propose canonical PR.

## Blockers / gates
- No schema migration/deploy without owner gate.
- No dependency install/download without approval.
- Shared-file merge must not drop cockpit UI wiring or canonical backend fixes.

## Output
- This plan is READY. Actual merge NOT performed.

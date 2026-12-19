# 04 Migration Recovery Evidence

## Status: ORIGINALS FOUND (SHA256-VERIFIED) — NOT APPLIED TO ANY EXISTING DB

### Recovered migrations
| Migration | SHA256 expected | SHA256 actual | Match | Source (read-only) | Worktree/Branch | Commit |
|---|---|---|---|---|---|---|
| `20261128020000_phase_j_runtime` | `135a400aef62c8a42ca8bdde0bd6e1b069787225917eb870a478d197654fcf78` | `135a400aef62c8a42ca8bdde0bd6e1b069787225917eb870a478d197654fcf78` | YES | `stash@{11}^3` (899290e0e1c43b3496a7f0b93ecf0c2591f32e74, "On feature/phase-j-autonomous-runtime: phase-j-stale-archive-before-local-sync") | `/tmp/opencode/pkg01-db-recovery` / `integration/package-01-db-recovery` | `20ffb0a78e890e5696ef6e616e62e254cf0b5d77` |
| `20261204000000_studio_projects` | `e19a0ca02acbb12b2c9e42d316ef6013e4bfae4e5ae31e27eef1d1105b02142c` | `e19a0ca02acbb12b2c9e42d316ef6013e4bfae4e5ae31e27eef1d1105b02142c` | YES | `stash@{10}^3` (59a67b625db231a9ffea7466662e33404a052e61, "On feature/phase-l: Owner Cockpit integration save") | `/tmp/opencode/pkg01-db-recovery` / `integration/package-01-db-recovery` | `20ffb0a78e890e5696ef6e616e62e254cf0b5d77` |

### Search scope (read-only)
- All 14 listed worktrees (including prunable): no file found.
- All local branches (`git for-each-ref refs/heads`): no file found.
- All 12 stashes checked via `git show stash@{n}^3:<path>` (untracked stash payload): both found with exact hash match.
- No stash applied/dropped/changed.

### Verification
- SHA256 verified against expected values: PASS (both).
- Migration chronological order: PASS (`20261128020000` before `20261129010000`; `20261204000000` before `20261207090000`).
- `prisma validate` in recovery worktree (placeholder DATABASE_URL): PASS (schema valid; pre-existing warnings only).
- No migration applied to any existing/staging/production DB.
- No historical checksum altered. No `_prisma_migrations` manipulation.

### Remaining DB blocker
- `20261210180000_remotion_render_job_type` exists locally but is NOT applied on existing DB (per prior read-only evidence). Applying requires separate Owner-Freigabe + Backup + Rollback + isolated test first.
- A fresh isolated test DB apply was not executed (no safe isolated DB creation performed in this run).

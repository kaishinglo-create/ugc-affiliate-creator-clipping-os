# CANONICAL BASELINE (UGC-EMERGENT-CANONICAL-HANDOFF-001)

Date (UTC): 2026-12-20
Status: evidence-based snapshot
STOP: ACTIVE

## Canonical baseline (verified)

- Canonical local worktree: `/home/kaishinglo/ugc-worktrees/ugc-final-canonical-001`
- Branch: `integration/ugc-final-canonical-001`
- HEAD: `1d08ed02d82f167b9fc089d4860fbc96182a865c` (`docs(audit): finalize local recovery and canonical acceptance`)
- Worktree state at verification: clean (`git status --short --branch` showed no dirty/untracked files)
- origin/main: `6611ffebf4bc9c5ada0a9dcc2fd61f5333296f12` (`Merge pull request #177 ...`)
- Ahead/behind vs origin/main: `ahead 3, behind 0` (no conflict/rebase pressure)

## Referenced historical commit (checked, not used blindly)

- User-provided reference: `69fa5f82980ed1b9a7b40262ea54d8d52959fcc2`
- Current relation: `69fa5f8` is present in local canonical history (HEAD~1). Newer canonical HEAD is `1d08ed0` (docs/audit finalization commit on top). Therefore `69fa5f8` is NOT the newest canonical HEAD.

## Commits ahead of origin/main (exact)

1. `fb2ce92` — `docs(roadmap): establish final UGC OS execution roadmap v4`
2. `69fa5f8` — `fix(media): reconstruct reservation lifecycle contracts`
3. `1d08ed0` — `docs(audit): finalize local recovery and canonical acceptance`

Diff stat (origin/main..HEAD): 29 files changed, 3567 insertions(+), 116 deletions(-).

## Change classification (ahead commits)

- Docs/roadmap/evidence only: `README.md`, `docs/roadmap/*`, `audit/final-01/*` (including closure-006/007/008 evidence).
- Backend/code (minimal, scoped): `src/index.ts` (media export/export-batch fail-closed reservation preflight + STOP/role guard ordering per diff), `src/video/media-buffer-reservations.ts` (reservation classification/preflight/release helpers).
- Test: `tests/media-reservation-contract.test.ts` (contract test, 5 tests).
- Audit artifact (not applied migration): `audit/final-01/closure-006/migration-candidate-media-buffer-release.sql` (DO NOT APPLY; no prisma/migrations change).
- No Prisma schema change. No applied migration. No Smart Setup code change. No production adapter code change. No governance code contract change.

## Merge #179 check

- Searched local refs/history for `#179`: no match found.
- `origin/main` latest observed: merge #177 (`6611ffe`).
- Conclusion: Merge #179 not present in verified local/origin-main refs at time of check. Treat as BLOCKED/UNKNOWN until confirmed on GitHub.

## Worktrees / stashes (observed)

- Multiple local worktrees exist (see `git worktree list`); this canonical worktree is the only one designated for FINAL 4.0 handoff.
- Stashes present: 12 (local). Closure-008 evidence reports 12/12 restore-verified in isolated env (`audit/final-01/closure-008/STASH-RESTORE-EVIDENCE.md`).
- Prunable /tmp worktrees exist in worktree metadata; not modified.

## Canonical baseline decision

- **Canonical branch for handoff:** `integration/ugc-final-canonical-001`
- **Canonical commit for handoff:** `1d08ed02d82f167b9fc089d4860fbc96182a865c`
- Rationale: newest verified local canonical FINAL 4.0 state; clean worktree; contains roadmap v4 + reservation contract reconstruction + closure evidence; ahead of origin/main with no conflicts.

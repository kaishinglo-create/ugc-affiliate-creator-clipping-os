# INT-001 Delta-Matrix (CLOSURE-006)

Date: 2026-12-20
Worktree: /home/kaishinglo/ugc-worktrees/ugc-final-canonical-001
Branch/HEAD: integration/ugc-final-canonical-001 @ fb2ce92466a9f9ab9c583c36ce159e4b37698d9b
Historical source repo: /home/kaishinglo/ugc-affiliate-creator-clipping-os

Legend: ALREADY_INTEGRATED | PATCH_EQUIVALENT | PORT_REQUIRED | CONFLICT | GENERATED | SENSITIVE | BLOCKED | NOT_APPLICABLE

| Delta source | Evidence | Classification | Roadmap package | Notes |
|---|---|---|---|---|
| MASTER-11 branch/worktree (`/tmp/ugc-master11-main`, master11/final-system-closure-001@5e6451f) | `audit/final-01/RESERVATION-DELTA-REPORT.md`, closure-005 `FINAL-RECOVERY-SEARCH.md` | PORT_REQUIRED (reservation delta) / BLOCKED (original 3 files missing) | INT-002, FINAL-01, then DB-001/FINAL-02, SEC-002/FINAL-03 | Original dirty/untracked reservation delta files NOT FOUND; only hashes+spec. 1f25757 base guard ported; release reconstruction candidate created in closure-006. No blind merge. |
| MASTER-11 commit 1f25757 reservation guard | git show 1f25757; canonical `src/video/media-buffer-reservations.ts` modified; index guard applied semantically in closure-006 | PATCH_EQUIVALENT (module) / PORT_REQUIRED->APPLIED (index guard semantic) | INT-002 | Not cherry-picked blindly due index drift; semantic port applied. DB/runtime acceptance still pending. |
| Agnes (historical Agnies source/worktree refs) | audit history refs in closure-003/004 manifests; no new source scan performed in closure-006 | BLOCKED (full content classification not re-proven in this run) | INT-001/Agnes package per roadmap queue | Existing backup manifests include worktree/source snapshots partially; no feature port. Needs targeted package-level diff when INT-001 owner picks package. |
| HyperFrames | historical repo/docs references; no new port | BLOCKED (not re-verified in closure-006) | HyperFrames roadmap package | No blind merge; classify by package when scheduled. |
| Remotion | package exists in repo; no new delta ported | ALREADY_INTEGRATED (base in mainline) / BLOCKED (delta completeness unproven) | Remotion/Studio package | No new port in closure-006. |
| KDP | docs/roadmap references; not ported | BLOCKED | KDP package | No live/external actions. |
| Smart Setup | prior closure evidence mentions setup deltas; not re-ported | BLOCKED | Smart Setup package | Requires targeted diff/evidence. |
| Canonical Sync | this closure uses canonical worktree; historical->canonical docs/evidence sync partial | PATCH_EQUIVALENT (docs commit 1b059fe/fb2ce92) / PORT_REQUIRED (remaining source deltas) | INT-001, INT-002, FINAL-01 | Canonical worktree is active; no second dev worktree created. |
| Dirty overlay (canonical) | `git status`: only `M src/video/media-buffer-reservations.ts` | PORT_REQUIRED (already in working tree, needs verified commit) | INT-002 | Single known dirty file; preserve and commit only after verification. |
| Dirty overlay (historical repo /tmp/ugc-master11-main etc.) | closure-003/004/005 manifests; not fully restored | BLOCKED / SENSITIVE (env/key material excluded) | INT-001, FINAL-01 | Full dirty overlay restore test not completed. Sensitive env files handled separately/encrypted; no secrets. |
| Staged overlays | closure-005 RESTORE-EVIDENCE: staged diff backed up, restore test not completed | BLOCKED | FINAL-01/WP01 | No staged content in canonical worktree. |
| Stashes | closure-003/005: 12 stash exports backed up (`stashes/`), reapply not tested in isolated env | BLOCKED | WP01/FINAL-01 | No stash reapply performed in closure-006. |
| Pull requests / remote sync | git status shows ahead 1; push blocked by deployment-gate uncertainty (OD-FINAL-012) | BLOCKED | INT-001/Git-Sync, FINAL-01 | No push performed. Remote PR state not altered. |
| Generated artifacts (`node_modules`, `dist`, `.remotion`, renders, graphify-out) | manifests/excludes | GENERATED / NOT_APPLICABLE | N/A | Excluded from backup/port. |
| Sensitive files (`.env`, key material) | closure-003 manifest: encrypted archive exists; key local-only | SENSITIVE | SEC/backup | No secrets output. Decrypt test not completed. |
| Untracked source files (historical) | 609K untracked manifest; selected archives present; complete archive missing | PORT_REQUIRED/BLOCKED (mixed) | INT-001 | Needs package-scoped classification; no blanket copy. |

## Roadmap assignment summary

- INT-001: complete delta classification matrix owner = this file (baseline) + remaining package-scoped classification.
- INT-002: reservation guard/release reconstruction (code+tests+migration candidate) — WP03.
- DB-001 / FINAL-02: migration apply/drift verification in isolated DB (blocked).
- SEC-001/SEC-002 / FINAL-03: RLS/runtime/STOP matrix fresh verification (blocked).
- FINAL-01: local acceptance limited to recovery/kanon/reconstruction/static+no-DB contract tests/docs evidence.

## No-go confirmations

- No blind merges.
- No feature porting performed.
- No original recovery claimed for missing INT-002 delta.

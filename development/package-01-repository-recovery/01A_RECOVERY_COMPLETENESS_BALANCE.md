# 01A Recovery Completeness Balance — Etappe 01.1

## Durable Copy (P0)
- Source: `/tmp/opencode/ugc-os-recovery-pkg01-20261214/wip-files-snapshot.tar.gz`
- Durable copy: `/home/kaishinglo/.local/share/ugc-os-recovery/package-01/2026-12-14/wip-files-snapshot.tar.gz`
- SHA256 (both): `f5587f4e0758b71ef0f497142cf6639e5129e3b4f786a9717c72e97084036410` (match)
- `sha256sum -c archive.sha256`: PASS (durable copy)
- Original archive: NOT deleted.
- Permissions: dir 700, files 600.
- Note: Path is local home dir; no cloud transfer performed. "Not auto-synced externally" assumed but not provably enforced by this audit.

## Isolated Restore Verification
- Extracted to `/tmp/opencode/pkg01-restore-test` (temp), then deleted after check.
- SHA256 verified for all included files: **2389/2389 OK, 0 bad**.
- Original working tree: not modified.

## Counts / Balance
| Metric | Value |
|---|---:|
| Git porcelain status entries | 294 |
| Modified tracked files | 51 |
| Staged files | 0 |
| Untracked files (actual, ls-files) | 2568 |
| Total candidate files (modified+staged+untracked) | 2619 |
| Archived/included files | 2389 |
| Skipped | 230 |
| Included + Skipped | 2619 (matches total) |

**Why 294 != 2568:** porcelain collapses untracked directories into single `?? dir/` entries; actual files inside are 2568.

## Skipped Items (complete categories)
| Category | Count | Recoverability | Reason |
|---|---:|---|---|
| `graphify-out/*` generated analysis | 216 | Reproducible/generated | excluded as generated artifact; originals remain in live worktree |
| Symlink entries (not regular files) | 14 | Reproducible/dev-tooling | `my-video/.claude/skills/remotion-*` symlinks -> `../../.agents/skills/remotion-*`; targets are skill dirs |
| Sensitive/secret patterns | 0 in candidates | N/A | `.env`/`.env.backup*` exist locally but were not in candidate list (gitignored) and would be excluded by pattern; no secrets copied |

No other excluded categories were produced by the snapshot run.

## Unersetzliche vs reproduzierbare (skipped)
- **Unersetzliche ausgeschlossene Entwicklungsartefakte:** none identified in skipped set.
- **Generiert/reproduzierbar:** graphify-out (216), remotion skill symlinks (14).
- **Sensitive lokal vorhanden, bewusst nicht archiviert:** `.env`, `.env.backup-2026-11-26T15-27-10-041Z` (gitignored/local secrets). `.env.example` is tracked separately (not in WIP candidates).

## Worktrees / Stashes Reconstructability
- Worktrees listed: 11 (manifest captured). No worktree changed/deleted.
- Stashes: 12/12 refs resolve to existing git commit objects (`git cat-file -t` = commit for all). No stash applied/dropped/changed.
- Reflog captured (50 lines).

## WIP_RECOVERY_VERIFIED scope
**VERIFIED** for: all 51 modified tracked files + 2389/2568 untracked files included by content+sha256; metadata captured; durable copy hash-verified; isolated restore test passed.
**NOT INCLUDED (documented):** 216 generated graphify-out files, 14 remotion symlinks, gitignored `.env*` secrets. Originals remain in live worktree. No unersetzliche Entwicklungsarbeit identified as excluded.

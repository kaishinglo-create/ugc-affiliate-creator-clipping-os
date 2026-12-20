# STASH-10-RECONCILIATION (CLOSURE-010)

## Stash
- ref: stash@{10}
- SHA: 59a67b625db231a9ffea7466662e33404a052e61
- base: 045b7da47361a187a429dfdaa96141ab0defb7af
- index parent: 55906c5fb3f0737c0e7a795f5a6086deec3a0a5d
- untracked parent: 7c55d4dedb4ed9a665f7be6f5cafaf7f1cff60bd (60 files)

## Observed mismatch
- `git stash show --binary --include-untracked stash@{10}` SHA256: `7e8882c2f1145d1f12a3555a667a7069058def21eb7c39ae82136b501058183b`
- Backup patch `closure-003/stashes/stash-10.patch` SHA256: `881080fa5b9ebe0e7f571b920cf4c0cbc8f1ef4bb7be2f520ead239fa4724676` (integrity OK per closure-003 SHA256SUMS)

## Content verification (actual)
- Isolated apply on original base: PASS (RC=0).
- Tracked diff (stash^1..stash vs restored): PASS (byte-identical).
- Index diff (stash^1..stash^2 vs restored cached): PASS.
- Untracked files: 60/60 SHA256 match vs stash^3 object content.
- File path set: both patch representations contain 359 `diff --git` paths (identical set).

## External patch restore attempt
- Applied backup patch to isolated worktree at 045b7da4: **PARTIAL FAIL** on binary files (`cannot apply binary patch ... without full index line` for .ttf/.coverage etc.). This indicates patch serialization/format difference (binary index-line representation), not missing content.
- No destructive change; temp worktree left in place.

## Disposition
- **CONTENT_EQUIVALENT / FORMAT_DIFFERENCE_BINARY_ENCODING** (not a content loss).
- Authoritative content proof: stash git object + isolated apply + per-file untracked SHA256 match.
- Backup patch file retained as historical artifact (checksum-verified).
- Additional recovery assurance: stash refs included in closure-003 `repo-all.bundle` (SHA256SUMS verified). No new backup rewrite needed.

## Final status
PASS_CONTENT_VERIFIED_WITH_FORMAT_NOTE.

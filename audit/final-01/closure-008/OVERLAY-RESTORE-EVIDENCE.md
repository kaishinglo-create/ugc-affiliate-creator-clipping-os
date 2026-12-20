# OVERLAY RESTORE EVIDENCE (CLOSURE-008)

## Tracked dirty overlay
- Status: PASS (backup + checksum evidence).
- Evidence: closure-003 `diffs/tracked-unstaged.diff` in SHA256SUMS; closure-007 supplement contains current tracked diff and file copies. No original modified.

## Staged overlay
- Status: PARTIAL.
- Evidence: closure-003 contains `diffs/staged.diff` in SHA256SUMS; canonical worktree currently has no staged content. Full isolated replay of historical staged overlay not executed in this run.

## Untracked source files
- Status: PARTIAL.
- Verified/restored in isolated extracts: `src-prisma-tests-scripts-public.tar.gz` (sha256 05c40d13e45dfd4715d4c157f9319e31fd9c656ba2791c666a670ef553d0abe5), `skills-agent-harness-config-infra-opencode.tar.gz` (sha256 9d707bdaf17adf52ea1920f5df61fe58a099742e325018e1d8481b7d37f1b715, 305 files extracted), `my-video-source-only.tar.gz` (sha256 e3830e17c5afcbe0ce06164f8fbd1f2f4b6cc6498f007f16bea628b1686af417, 35 files extracted).
- Not fully proven: complete untracked source archive for every historical untracked file outside selected archives.

## Worktree deltas
- Status: PARTIAL.
- Classified in INT-001 matrix/addendum; not every delta individually replay-restored beyond selected archives and stash restore proofs.

## Non-regenerable my-video assets
- Status: PARTIAL.
- Source-only archive verified. `node_modules/out/build/.remotion` intentionally excluded as regenerable/large. No separate proof for any non-source non-regenerable assets beyond source archive.

# ARCHIVE-RESTORE-EVIDENCE (CLOSURE-009)

## CarryOS preflight
- mountpoint /mnt/carryos: PASS (mounted)
- findmnt: /dev/sda1 vfat /mnt/carryos rw
- writable: PASS
- free: ~1.8T avail

## Snapshot integrity (actual)
- CLOSURE-003 SHA256SUMS.txt: 57/57 OK (`sha256sum -c`, no non-OK lines).
- CLOSURE-006 SHA256SUMS.txt: 5/5 OK.
- CLOSURE-007 SHA256SUMS.txt: 10/10 OK.
- CLOSURE-007 git/int-002-reconstruction.bundle: SHA256 `9332f2196e55b8c90430bb37880773f6e57c107fac58d7cd646720f0d825fe84` MATCH; `git bundle verify` OK (HEAD 69fa5f8, requires 6611ffe).
- CLOSURE-008 supplement bundle: `final-01-local-acceptance.bundle` SHA256 OK.

## Archive restore (isolated)
- `worktrees/skills-agent-harness-config-infra-opencode.tar.gz` (closure-003): listed + extracted to `/tmp/final01-restore-verify` PASS. Contains skills/, agent-harness/, config/, infra/, .opencode/, .mece/. SHA256 recorded: `9d707bdaf17adf52ea1920f5df61fe58a099742e325018e1d8481b7d37f1b715` (not in historical SHA256SUMS; recorded now).
- `worktrees/src-prisma-tests-scripts-public.tar.gz`: listed PASS. SHA256 `05c40d13e45dfd4715d4c157f9319e31fd9c656ba2791c666a670ef553d0abe5`.
- `worktrees/my-video-source-only.tar.gz`: listed PASS (source-only). SHA256 `e3830e17c5afcbe0ce06164f8fbd1f2f4b6cc6498f007f16bea628b1686af417`. Non-regenerable full assets not fully proven by source-only archive.
- `audit/audit-final-01.tar.gz`, `audit/audit-master-deep.tar.gz`, `roadmap-readme/roadmap-readme-docs.tar.gz`: listed PASS; checksums in closure-003 SHA256SUMS OK.

## Gaps
- Worktree archives above were not covered by closure-003 SHA256SUMS (manifest gap). Hashes recorded in this evidence; no historical manifest rewritten.
- No separate `docs/testing/evidence` archive found beyond audit/roadmap archives; canonical repo contains docs/audit evidence.
- Full per-file restore comparison against live main overlays not completed.

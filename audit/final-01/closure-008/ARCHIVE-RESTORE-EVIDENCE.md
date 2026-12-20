# ARCHIVE RESTORE EVIDENCE (CLOSURE-008)

Base snapshot: /mnt/carryos/UGC-OS-BACKUP/FINAL-01-CLOSURE-003-20261219T203900Z

## Checksums / integrity
- Original `SHA256SUMS.txt` present (57 entries) covering audit/roadmap/stashes/diffs/manifests/git bundle.
- Worktree archives (added after original manifest) hashed in closure-008:
  - `worktrees/src-prisma-tests-scripts-public.tar.gz` sha256 `05c40d13e45dfd4715d4c157f9319e31fd9c656ba2791c666a670ef553d0abe5`
  - `worktrees/skills-agent-harness-config-infra-opencode.tar.gz` sha256 `9d707bdaf17adf52ea1920f5df61fe58a099742e325018e1d8481b7d37f1b715`
  - `worktrees/my-video-source-only.tar.gz` sha256 `e3830e17c5afcbe0ce06164f8fbd1f2f4b6cc6498f007f16bea628b1686af417`

## Isolated extraction proofs (closure-008)
- `skills-agent-harness-config-infra-opencode.tar.gz`: extracted to /tmp isolated dir; 305 files; top-level `agent-harness/`, `config/`, `infra/`, `skills/` present.
- `roadmap-readme-docs.tar.gz`: extracted; 9 files; top-level `README.md`, `docs/` present.
- `my-video-source-only.tar.gz`: extracted; 35 files.

## Prior evidence reused
- closure-005 RESTORE-EVIDENCE: audit-master-deep extract PASS, audit-final-01 extract PASS, roadmap archive extract PASS, src/prisma/tests/scripts/public extract PASS, my-video source-only extract PASS.
- closure-007: sensitive-env.tar.enc decrypt+tar-list PASS (2 expected filenames); temp decrypted file removed; no secrets output.

## Open
- Full file-by-file manifest comparison for every archive against original source tree not completed.
- Stash backup patch for stash-10 is not binary-sufficient (object restore used). Consider supplemental stash object export if needed.

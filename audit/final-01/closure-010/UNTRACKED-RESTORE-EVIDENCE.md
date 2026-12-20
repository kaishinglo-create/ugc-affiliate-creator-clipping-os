# UNTRACKED-RESTORE-EVIDENCE (CLOSURE-010)

## Source
- Manifest: `closure-003/manifests/untracked-all.txt` (SHA256SUMS OK, 5328 entries).
- Comparison: main worktree `/home/kaishinglo/ugc-affiliate-creator-clipping-os` (read-only) + closure-003 backup archives (skills/src/my-video/audit/roadmap).
- Hashes: SHA256 computed for existing files <=5MB as NEW_BASELINE_EVIDENCE (no historical per-file hashes existed). Large files marked SKIPPED_LARGE.

## Summary
- Total entries: 5328
- PRESENT_MAIN_WORKTREE: 4779
- PRESENT_MAIN_AND_BACKUP_ARCHIVE: 333
- EXCLUDED_GENERATED: 216

## By classification
- EVIDENCE: 2650
- DOCUMENTATION: 1940
- SOURCE: 361
- GENERATED: 216
- CONFIG: 105
- TEST: 46
- NON_REGENERABLE_ASSET: 10

## Findings
- MISSING_NO_BACKUP_FOUND (non-generated): 0
- GENERATED/CACHE excluded: 216 (graphify-out). Regenerable; not restored as content.
- PRESENT_MAIN_AND_BACKUP_ARCHIVE: 333 (covered by backup archives and present in main).
- PRESENT_MAIN_WORKTREE: 4779 (exist in dirty main worktree; no separate per-file historical hash baseline).

## Critical categories
- NON_REGENERABLE_ASSET (my-video): 10 files, 8.0MB, present in main worktree. Not in source-only tar (source-only contains code/config; assets need explicit backup).
- SOURCE (my-video): 272 files, 1.19MB, present in main worktree; source-only archive covers subset.
- TEST: 46 files present in main worktree.
- CONFIG: 105 files present (and 333 category overlap covered by skills archive).

## Disposition
- No non-generated untracked file found missing from both main worktree and backup archives.
- Per-file NEW_BASELINE_EVIDENCE hashes recorded in `UNTRACKED-CLASSIFICATION.json` (not historical-original proof).
- Relevant available source/test/docs/non-regenerable assets remain available in main worktree; supplement backup recommended for 10 non-regenerable my-video assets and any not-yet-archived evidence/docs (large, 400MB).
- Historical INT-002 original losses remain dispositioned per OD-FINAL-013; no new recovery search.

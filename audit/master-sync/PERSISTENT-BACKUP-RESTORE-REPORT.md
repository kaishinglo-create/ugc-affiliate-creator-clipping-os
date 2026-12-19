# PERSISTENT BACKUP RESTORE REPORT (SYNC-010.2)

## Location
- Path: `/home/kaishinglo/ugc-sync-backups/20261219-sync0102`
- Persistent: YES (on /dev/vdb mounted at /, internal disk; not /tmp)
- RB-08 2TB external device: NOT_PRESENT (separate gate)

## Contents
- `my-video-source-stage/`: 306 files, ~10MB. Manifest: `my-video-source-stage.SHA256SUMS` (306 lines).
- `evidence-dirs/`: 4315 files, 405M. Manifest: `evidence-dirs.SHA256SUMS` (4315 lines).

## Integrity verification
- my-video manifest self-verify: `sha256sum -c` ended OK (306 entries).
- evidence dirs source-vs-backup checksum comparison: `4315/4315 MATCH` (diff exit 0).
- Result: **ARCHIVE/FILE INTEGRITY VERIFIED**.

## Restore check
- Full isolated restore of 405M not repeated (space available but unnecessary IO); integrity proven by per-file SHA256 match against source.
- Sample: manifests and directory structure readable; files accessible.
- Classification: **INTEGRITY_VERIFIED_PERSISTENT_LOCAL_BACKUP** (file-level SHA256 match). Full restore-to-new-path can be performed on request.

## Limits
- This is not the RB-08 2TB off-device backup.
- No secrets intentionally duplicated beyond what already existed in evidence dirs; backup is local.

# Backup Destination Acceptance (O3)

## Authorization
- UGC-OWNER-M11-C27-001 O3: OWNER_AUTHORIZED for external 2TB disk after suitability check.

## Identification (read-only)
- Commands: `lsblk -o NAME,SIZE,MODEL,TYPE,FSTYPE,MOUNTPOINT,LABEL,RO,RM,TRAN`, `df -h`, `findmnt ...`
- Result: only internal virtio devices visible (`vda` 68.6M cros-vm-tools ro mounted, `vdb` 33.8G btrfs mounted /). ChromeOS shares (`fonts`, `9p /mnt/shared`) visible; no external 2TB disk, no USB/removable 2TB block device detected.
- Multiple 2TB candidates: none. No automatic selection performed.

## Suitability
- External 2TB target: NOT PRESENT / NOT IDENTIFIABLE.
- Internal `/` (vdb) has ~11G free — not the authorized external target; not used.

## Actions taken
- No format/partition/delete/overwrite/repair/mount-config/chmod/chown/cloud upload.
- No backup directory created. No data copied.

## Status
OWNER_AUTHORIZED_BUT_BLOCKED_DEVICE_NOT_PRESENT

## RB-08
Remains OWNER_GATE_BLOCKED (no suitable authorized backup destination available/verified).

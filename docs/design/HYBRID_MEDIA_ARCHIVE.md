# Hybrid media archive

Owner decision: all compute remains online; optional Chromebook USB 2 TB archive. Supabase is a proposed temporary private cloud buffer. Neon remains authoritative. No inbound Chromebook endpoint or local agent runtime required.

## Transfer protocol
Authenticated owner requests a manifest of completed exports in their workspace. Download via short-lived scoped URLs. Archive client writes a temporary file, verifies byte count and SHA-256, then renames atomically on the same filesystem. Retry safely without overwriting conflicting files. Report verified receipt to backend. A receipt is not independent proof of a durable backup: cloud deletion requires explicit owner approval and verified backup policy. Never delete originals automatically.

## Availability and capacity
Chromebook may be offline indefinitely. Production continues only within reserved cloud capacity. At quota exhaustion pause new jobs; never buy storage or delete files automatically. Offline archive is not a live media source; restore requires authenticated upload. Do not expose service-role keys to the archive client. Use outbound HTTPS only. Linux USB mount support, filesystem, available capacity and background execution must be verified on device.

## Acceptance
Test interrupted download, checksum mismatch, duplicate file, missing USB mount, full disk, expired URL, wrong workspace, offline device and full cloud buffer. No automatic cloud deletion. Keep a second copy of important exports. No live storage or device configuration performed.

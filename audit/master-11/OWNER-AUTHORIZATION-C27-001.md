# OWNER AUTHORIZATION — C27-001

- Authorization-ID: `UGC-OWNER-M11-C27-001`
- Status: OWNER_AUTHORIZED
- Date recorded: 2026-12-19
- Mode: LOCAL_ONLY / FREE_ONLY / STOP_ACTIVE
- Worktree: `~/ugc-worktrees/orchestrator-v32-20261216T2105Z` (expected HEAD 905235e)

## Authorizations (purpose-bound)
- **O1 (ERTEILT):** Execute prepared MediaReservation SQL migration ONLY via legitimately authorized `ugc_migrator` on dedicated local test DB `ugc_v32_test@127.0.0.1:5432`. No prod DB, no global role attribute changes, no role memberships, no privilege escalation.
- **O2 (ERTEILT):** Minimal required EXECUTE grants for `write_system_audit_event` / `read_system_audit_events` to `ugc_test_runtime` ONLY on `ugc_v32_test`, ONLY after successful security review. No GRANT ALL, no PUBLIC, no table rights, no BYPASSRLS/SUPERUSER, no membership changes, no prod DB, no ownership changes, no RLS weakening.
- **O3 (ERTEILT):** Use owner's external 2TB disk as preferred local backup target after suitability check. Read-only identification; no format/partition/delete/overwrite/repair/mount-config/chmod-chown/cloud upload.

## Unchanged constraints
STOP active. LOCAL_ONLY. FREE_ONLY. No live providers/publishing/prod DBs/unauthorized DDL-DCL/privilege escalation/commits/pushes/merges/deploys/foreign process kills/foreign worktree changes/secret disclosure/production approval. RB-09 T-PROD remains OWNER_GATE_BLOCKED. MASTER-12 not started.

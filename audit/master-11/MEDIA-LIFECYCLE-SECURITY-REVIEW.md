# Media Lifecycle Security Review (C24)

## Authorization
- UGC-OWNER-M11-CLOSURE-001 + UGC-OWNER-M11-MEDIA-005 (narrow UPDATE policy for ugc_migrator in ugc_v32_test only) documented.

## DB Guard
- PASS before review: ugc_v32_test@127.0.0.1:5432 role=ugc_test_migrator (`audit/master-11/regression/db-target-guard-c21.log` / session guard).

## Preflight facts
- MediaReservation owner: ugc_migrator. RLS enabled+forced.
- Policies: owner_insert (INSERT, ugc_migrator, WITH CHECK workspace=current_workspace_id()); workspace_isolation (SELECT, PUBLIC, USING workspace=current_workspace_id()). No UPDATE/DELETE policies.
- reserve_media_buffer: SECURITY DEFINER, owner ugc_migrator, search_path `pg_catalog, public, pg_temp`, workspace context fail-closed.
- Roles: ugc_test_runtime/migrator/ugc_os_app/ugc_migrator all NOSUPERUSER NOBYPASSRLS LOGIN.
- Existing table grants: ugc_test_migrator has DELETE/INSERT/SELECT/UPDATE (pre-existing).

## Proposed SQL review (MEDIA-LIFECYCLE-SQL-PROPOSAL.sql)
- Positive: workspace context fail-closed; row lock FOR UPDATE; idempotent terminal states; conflict on cross-terminal; no dynamic SQL; schema-qualified table; PUBLIC EXECUTE revoked.
- Gaps/risks to fix before apply:
  1. **Owner/role mismatch:** connected role is `ugc_test_migrator` (only member of itself), existing reserve function owner is `ugc_migrator`. CREATE OR REPLACE as ugc_test_migrator would create wrong owner or fail; cannot satisfy "owner ugc_migrator" / "policy TO ugc_migrator" without appropriate role. APPLY BLOCKED until executed as correct authorized role/credentials.
  2. search_path should match existing hardened style (`pg_catalog, public, pg_temp`) for consistency.
  3. reason parameter is unused/stored nowhere (no column) — acceptable but must be documented; do not log.
  4. No UPDATE/DELETE grants added (good). No PUBLIC policy (good).
  5. Need post-apply verification of effective memberships so ugc_test_runtime does not inherit ugc_migrator.

## Decision
- **Stufe B NOT APPLIED** (fail-closed): credential/owner mismatch prevents safe application under current connection role. No DDL/DCL executed.
- Required next: run migration as authorized DB role that can create ugc_migrator-owned function/policy (or owner provides explicit decision to use ugc_test_migrator-owned equivalent with adjusted policy/grants) within test DB only.

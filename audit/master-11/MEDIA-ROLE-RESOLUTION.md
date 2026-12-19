# Media Role Resolution (C25)

## Scope
Targeted investigation only (no DDL/DCL, no role changes). DB: ugc_v32_test@127.0.0.1:5432 (guard PASS).

## Evidence (read-only)
- current_user/session_user: `ugc_test_migrator` (NOSUPERUSER, NOBYPASSRLS, NOINHERIT, NOCREATEROLE, NOCREATEDB, LOGIN).
- pg_has_role(ugc_test_migrator, ugc_migrator, MEMBER)=false; cannot SET ROLE to ugc_migrator or ugc_test_runtime.
- Existing `reserve_media_buffer(p_workspace_id text, p_key text, p_bytes integer)` owner=`ugc_migrator`, SECURITY DEFINER, return table(reservationId text,reservedBytes integer).
- DB owner: `ugc_migrator`. Schema `public` owner: `pg_database_owner`.
- ugc_migrator memberships: member of `ugc_audit_definer` only (admin_option false).
- No existing migration script/connection in workspace provides ugc_migrator credentials; `.env.test.local` used by guard resolves to ugc_test_migrator role.

## Path A decision
**NOT AVAILABLE.** No already-authorized execution path was proven that allows ugc_test_migrator to create/replace ugc_migrator-owned SECURITY DEFINER functions/policy for ugc_v32_test without role membership/privilege expansion.

## Constraint
MEDIA-005 authorizes narrow UPDATE policy for `ugc_migrator` and finalize/release implementation in ugc_v32_test only. It does NOT authorize role membership changes, role attribute changes, new roles, or ownership transfer of existing objects.

## Result
MediaReservation Stufe B/C/D remains fail-closed blocked pending owner decision (see MEDIA-ROLE-OWNER-DECISION-PACKET.md). Independent work continues (audit crash gap, browser/PWA, security, business E2E, canonical prep).

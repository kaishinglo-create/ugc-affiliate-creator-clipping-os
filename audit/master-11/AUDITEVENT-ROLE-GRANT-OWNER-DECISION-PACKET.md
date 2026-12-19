# AuditEvent System-Audit EXECUTE Grant — Owner Decision Packet (C26)

## Context
- Failing tests: `tests/rls-auditevent-isolation.test.ts` (3/8 fail, 5 pass) on `ugc_v32_test@127.0.0.1:5432` as `ugc_test_migrator`.
- Error: `42501 permission denied for function write_system_audit_event`.
- Read-only evidence: `write_system_audit_event` / `read_system_audit_events` owner=`ugc_audit_definer`, SECURITY DEFINER; EXECUTE false for public/ugc_test_runtime/ugc_test_migrator (`audit/master-11/regression/rls-auditevent-c25-20261219T023331Z.log`).
- The test expects the authorized app/test path to call these definer functions (role-gated, no PUBLIC). PUBLIC execute is already false (desired).

## Minimal proposed fix (test DB only)
Option A (recommended, minimal): GRANT EXECUTE ON FUNCTION public.write_system_audit_event(text,text,text,text,text,jsonb) TO ugc_test_runtime; GRANT EXECUTE ON FUNCTION public.read_system_audit_events(text) TO ugc_test_runtime; (and optionally ugc_test_migrator only if test harness requires) — ONLY on ugc_v32_test.
- No PUBLIC grant. No table grants. No role attribute/membership changes. No RLS/FORCE RLS changes.
- Rollback: REVOKE EXECUTE ... FROM ugc_test_runtime (/migrator).

## Risk
Low if limited to test DB and app/test roles; matches intended role-gated design (no PUBLIC).

## Required owner authorization
Explicit owner decision to apply this minimal GRANT on ugc_v32_test only.

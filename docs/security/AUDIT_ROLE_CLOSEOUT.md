# Audit role separation — PR 161 closeout

Status: OPEN; design requirements only, not implementation evidence.

## Required architecture
- Migration owner distinct from runtime login; runtime must not own AuditEvent or privileged functions, inherit their owner roles, or have BYPASSRLS.
- Dedicated NOLOGIN, NOSUPERUSER, NOBYPASSRLS, NOCREATEROLE, NOCREATEDB definer role with only SELECT/INSERT on AuditEvent and explicit NULL-workspace policies. No runtime ALTER TABLE. Restrict workspace policies to intended roles; ensure definer cannot access workspace rows even with a manipulated context.
- Schema-qualified objects, fixed safe search_path, revoke PUBLIC EXECUTE, grant only intended runtime role. Validate role provisioning on PostgreSQL 16 and supported managed service before declaring readiness.
- Preserve historical migration checksums if applied anywhere; use a forward migration in that case. No production migration without approval.

## Acceptance gates
- Provision distinct roles in disposable CI database; exercise migration and historical upgrade/restore fixtures.
- Verify runtime cannot SET ROLE to owner/definer, alter table or policies, directly read/write NULL-workspace rows, or cross workspace boundaries.
- Verify system function access, rollback, concurrent reads/writes with workspace transactions, and unchanged FORCE RLS throughout. Check unauthorized role EXECUTE denial.
- Run full CI and Phase J monitoring on exact head against current main. Record evidence and deployment compatibility blockers.

STOP and integration freeze remain active. No merge, production deployment, paid provider or production DB mutation authorized.

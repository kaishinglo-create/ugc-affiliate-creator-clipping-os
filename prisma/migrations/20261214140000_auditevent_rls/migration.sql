-- Package 02: enforce workspace RLS on AuditEvent (was missing RLS/policies).
-- Security:
-- - workspace rows require matching workspace context for SELECT/INSERT/UPDATE/DELETE.
-- - NULL-workspace (system) rows readable/insertable ONLY with explicit system-audit context
--   (workspace_id = '__system_audit__' AND app.system_audit = '1' set by SECURITY DEFINER fn).
-- - session variable alone (workspace_id) is insufficient for system audit.
-- - system audit rows are append-only (no update/delete policy).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema='public' AND table_name='AuditEvent'
  ) THEN
    RAISE EXCEPTION 'AuditEvent table missing; refusing to skip RLS migration silently';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='AuditEvent' AND column_name='workspaceId'
  ) THEN
    RAISE EXCEPTION 'AuditEvent.workspaceId missing; refusing to skip RLS migration silently';
  END IF;

  EXECUTE $fn$
    CREATE OR REPLACE FUNCTION enable_system_audit_context()
    RETURNS void
    LANGUAGE plpgsql
    SECURITY DEFINER
    AS $body$
    BEGIN
      IF current_setting('app.current_workspace_id', true) IS DISTINCT FROM '__system_audit__' THEN
        RAISE EXCEPTION 'SYSTEM_AUDIT_CONTEXT_NOT_AUTHORIZED';
      END IF;
      PERFORM set_config('app.system_audit', '1', true);
    END;
    $body$;
  $fn$;

  EXECUTE 'REVOKE ALL ON FUNCTION enable_system_audit_context() FROM PUBLIC';
  EXECUTE 'GRANT EXECUTE ON FUNCTION enable_system_audit_context() TO PUBLIC';

  EXECUTE 'ALTER TABLE "AuditEvent" ENABLE ROW LEVEL SECURITY';
  EXECUTE 'ALTER TABLE "AuditEvent" FORCE ROW LEVEL SECURITY';
  EXECUTE 'DROP POLICY IF EXISTS "AuditEvent_workspace_isolation" ON "AuditEvent"';
  EXECUTE 'DROP POLICY IF EXISTS "AuditEvent_select" ON "AuditEvent"';
  EXECUTE 'DROP POLICY IF EXISTS "AuditEvent_insert" ON "AuditEvent"';
  EXECUTE 'DROP POLICY IF EXISTS "AuditEvent_update" ON "AuditEvent"';
  EXECUTE 'DROP POLICY IF EXISTS "AuditEvent_delete_workspace" ON "AuditEvent"';

  EXECUTE $policy$
    CREATE POLICY "AuditEvent_select" ON "AuditEvent"
    FOR SELECT
    USING (
      ("workspaceId" IS NOT NULL AND "workspaceId" = current_workspace_id())
      OR ("workspaceId" IS NULL AND current_workspace_id() = '__system_audit__' AND current_setting('app.system_audit', true) = '1')
    )
  $policy$;

  EXECUTE $policy$
    CREATE POLICY "AuditEvent_insert" ON "AuditEvent"
    FOR INSERT
    WITH CHECK (
      ("workspaceId" IS NOT NULL AND "workspaceId" = current_workspace_id())
      OR ("workspaceId" IS NULL AND current_workspace_id() = '__system_audit__' AND current_setting('app.system_audit', true) = '1')
    )
  $policy$;

  -- Workspace-scoped updates only (e.g. AI reservation completion). No system-row updates.
  EXECUTE $policy$
    CREATE POLICY "AuditEvent_update" ON "AuditEvent"
    FOR UPDATE
    USING ("workspaceId" IS NOT NULL AND "workspaceId" = current_workspace_id())
    WITH CHECK ("workspaceId" IS NOT NULL AND "workspaceId" = current_workspace_id())
  $policy$;

  -- Workspace erasure needs delete of own workspace rows only. No system-audit delete.
  EXECUTE $policy$
    CREATE POLICY "AuditEvent_delete_workspace" ON "AuditEvent"
    FOR DELETE
    USING ("workspaceId" IS NOT NULL AND "workspaceId" = current_workspace_id())
  $policy$;
END $$;

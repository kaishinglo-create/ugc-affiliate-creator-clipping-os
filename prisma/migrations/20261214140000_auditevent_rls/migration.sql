-- Package 02: enforce workspace RLS on AuditEvent (was missing RLS/policies).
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

  EXECUTE 'ALTER TABLE "AuditEvent" ENABLE ROW LEVEL SECURITY';
  EXECUTE 'ALTER TABLE "AuditEvent" FORCE ROW LEVEL SECURITY';
  EXECUTE 'DROP POLICY IF EXISTS "AuditEvent_workspace_isolation" ON "AuditEvent"';
  EXECUTE $policy$
    CREATE POLICY "AuditEvent_workspace_isolation" ON "AuditEvent"
    FOR ALL
    USING (
      ("workspaceId" IS NOT NULL AND "workspaceId" = current_workspace_id())
      OR ("workspaceId" IS NULL AND current_workspace_id() = '__system_audit__')
    )
    WITH CHECK (
      ("workspaceId" IS NOT NULL AND "workspaceId" = current_workspace_id())
      OR ("workspaceId" IS NULL AND current_workspace_id() = '__system_audit__')
    )
  $policy$;
END $$;

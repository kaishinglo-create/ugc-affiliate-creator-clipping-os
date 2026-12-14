-- Package 02: enforce workspace RLS on AuditEvent (was missing RLS/policies).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='AuditEvent' AND column_name='workspaceId'
  ) THEN
    EXECUTE 'ALTER TABLE "AuditEvent" ENABLE ROW LEVEL SECURITY';
    EXECUTE 'ALTER TABLE "AuditEvent" FORCE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "AuditEvent_workspace_isolation" ON "AuditEvent"';
    EXECUTE 'CREATE POLICY "AuditEvent_workspace_isolation" ON "AuditEvent" FOR ALL USING ("workspaceId" = current_workspace_id()) WITH CHECK ("workspaceId" = current_workspace_id())';
  END IF;
END $$;

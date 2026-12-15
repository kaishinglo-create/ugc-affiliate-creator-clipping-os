-- Package 02: enforce workspace RLS on AuditEvent.
-- Security:
-- - workspace rows require matching workspace context for SELECT/INSERT/UPDATE/DELETE.
-- - NULL-workspace (system) rows have NO RLS policy => normal role cannot read/write them directly.
-- - System audit writes/reads go only through SECURITY DEFINER functions (role-gated, not PUBLIC).
-- - No GUC-based system-audit activation.
-- - Dedicated NOLOGIN non-BYPASSRLS function owner has narrow system-row policies.
-- - Runtime and migration roles are different; no runtime DDL.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='AuditEvent'
  ) THEN RAISE EXCEPTION 'AuditEvent table missing; refusing to skip RLS migration silently'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='AuditEvent' AND column_name='workspaceId'
  ) THEN RAISE EXCEPTION 'AuditEvent.workspaceId missing; refusing to skip RLS migration silently'; END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='ugc_audit_definer' AND NOT rolcanlogin AND NOT rolsuper AND NOT rolbypassrls) THEN
    RAISE EXCEPTION 'Missing restricted ugc_audit_definer role';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='ugc_os_app' AND NOT rolsuper AND NOT rolbypassrls) THEN
    RAISE EXCEPTION 'Missing restricted ugc_os_app role';
  END IF;
  IF pg_has_role('ugc_os_app','ugc_audit_definer','MEMBER') THEN
    RAISE EXCEPTION 'Runtime must not inherit audit definer role';
  END IF;

  EXECUTE $fn$
    CREATE OR REPLACE FUNCTION write_system_audit_event(
      p_id text, p_type text, p_actor text, p_user_id text, p_run_id text, p_data jsonb
    ) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
    AS $body$
    BEGIN
      INSERT INTO public."AuditEvent" ("id","workspaceId","userId","runId","type","actor","data","createdAt")
      VALUES (p_id, NULL, p_user_id, p_run_id, p_type, p_actor, p_data, now());
    END;
    $body$;
  $fn$;

  EXECUTE $fn$
    CREATE OR REPLACE FUNCTION read_system_audit_events(p_id text DEFAULT NULL)
    RETURNS SETOF public."AuditEvent"
    LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
    AS $body$
    BEGIN
      RETURN QUERY SELECT * FROM public."AuditEvent" WHERE "workspaceId" IS NULL AND (p_id IS NULL OR id = p_id) ORDER BY "createdAt" DESC;
    END;
    $body$;
  $fn$;

  -- The restricted definer does not own the table or have role inheritance.
  EXECUTE 'GRANT USAGE ON SCHEMA public TO ugc_audit_definer';
  EXECUTE 'GRANT SELECT, INSERT ON public."AuditEvent" TO ugc_audit_definer';
  EXECUTE 'REVOKE ALL ON FUNCTION write_system_audit_event(text,text,text,text,text,jsonb) FROM PUBLIC';
  EXECUTE 'REVOKE ALL ON FUNCTION read_system_audit_events(text) FROM PUBLIC';
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ugc_os_app') THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION write_system_audit_event(text,text,text,text,text,jsonb) TO "ugc_os_app"';
    EXECUTE 'GRANT EXECUTE ON FUNCTION read_system_audit_events(text) TO "ugc_os_app"';
  END IF;

  EXECUTE 'ALTER TABLE "AuditEvent" ENABLE ROW LEVEL SECURITY';
  EXECUTE 'ALTER TABLE "AuditEvent" FORCE ROW LEVEL SECURITY';
  EXECUTE 'DROP POLICY IF EXISTS "AuditEvent_workspace_isolation" ON "AuditEvent"';
  EXECUTE 'DROP POLICY IF EXISTS "AuditEvent_select" ON "AuditEvent"';
  EXECUTE 'DROP POLICY IF EXISTS "AuditEvent_insert" ON "AuditEvent"';
  EXECUTE 'DROP POLICY IF EXISTS "AuditEvent_update" ON "AuditEvent"';
  EXECUTE 'DROP POLICY IF EXISTS "AuditEvent_delete_workspace" ON "AuditEvent"';

  -- Workspace-scoped rows only for the application; system NULL scope is dedicated to definer.
  EXECUTE 'DROP POLICY IF EXISTS "AuditEvent_system_select" ON public."AuditEvent"';
  EXECUTE 'DROP POLICY IF EXISTS "AuditEvent_system_insert" ON public."AuditEvent"';
  EXECUTE $policy$
    CREATE POLICY "AuditEvent_select" ON "AuditEvent"
    FOR SELECT TO ugc_os_app USING ("workspaceId" IS NOT NULL AND "workspaceId" = public.current_workspace_id())
  $policy$;
  EXECUTE $policy$
    CREATE POLICY "AuditEvent_insert" ON "AuditEvent"
    FOR INSERT TO ugc_os_app WITH CHECK ("workspaceId" IS NOT NULL AND "workspaceId" = public.current_workspace_id())
  $policy$;
  EXECUTE $policy$
    CREATE POLICY "AuditEvent_update" ON "AuditEvent"
    FOR UPDATE TO ugc_os_app USING ("workspaceId" IS NOT NULL AND "workspaceId" = public.current_workspace_id())
             WITH CHECK ("workspaceId" IS NOT NULL AND "workspaceId" = public.current_workspace_id())
  $policy$;
  EXECUTE $policy$
    CREATE POLICY "AuditEvent_delete_workspace" ON "AuditEvent"
    FOR DELETE TO ugc_os_app USING ("workspaceId" IS NOT NULL AND "workspaceId" = public.current_workspace_id())
  $policy$;
  EXECUTE $policy$
    CREATE POLICY "AuditEvent_system_select" ON public."AuditEvent"
    FOR SELECT TO ugc_audit_definer
    USING ("workspaceId" IS NULL)
  $policy$;
  EXECUTE $policy$
    CREATE POLICY "AuditEvent_system_insert" ON public."AuditEvent"
    FOR INSERT TO ugc_audit_definer
    WITH CHECK ("workspaceId" IS NULL)
  $policy$;

  EXECUTE 'ALTER FUNCTION public.write_system_audit_event(text,text,text,text,text,jsonb) OWNER TO ugc_audit_definer';
  EXECUTE 'ALTER FUNCTION public.read_system_audit_events(text) OWNER TO ugc_audit_definer';
  EXECUTE 'REVOKE CREATE ON SCHEMA public FROM ugc_audit_definer';
END $$;

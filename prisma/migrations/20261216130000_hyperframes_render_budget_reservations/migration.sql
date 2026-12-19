BEGIN;

-- Durable, workspace-scoped reservations for HyperFrames render attempts.
-- Limits are intentionally conservative and enforced by the serialized RPC:
-- 60 render-time minutes per UTC day (timeout is the CPU-budget proxy), 4 GiB
-- active memory, and 2 GiB rendered output.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ugc_audit_definer' AND NOT rolcanlogin AND NOT rolsuper AND NOT rolbypassrls) THEN
    RAISE EXCEPTION 'Missing restricted ugc_audit_definer role';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ugc_os_app' AND NOT rolsuper AND NOT rolbypassrls) THEN
    RAISE EXCEPTION 'Missing restricted ugc_os_app role';
  END IF;
  IF pg_has_role('ugc_os_app', 'ugc_audit_definer', 'MEMBER') THEN
    RAISE EXCEPTION 'Runtime must not inherit render budget definer role';
  END IF;
END $$;

CREATE TABLE "RenderBudgetReservation" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "workspaceId" TEXT NOT NULL REFERENCES "Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "idempotencyKey" TEXT NOT NULL,
  "reservedCpuMs" INTEGER NOT NULL,
  "reservedMemBytes" BIGINT NOT NULL,
  "reservedDiskBytes" BIGINT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'RESERVED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "settledAt" TIMESTAMP(3),
  CONSTRAINT "RenderBudgetReservation_cpu" CHECK ("reservedCpuMs" BETWEEN 1 AND 600000),
  CONSTRAINT "RenderBudgetReservation_memory" CHECK ("reservedMemBytes" BETWEEN 0 AND 4294967296),
  CONSTRAINT "RenderBudgetReservation_disk" CHECK ("reservedDiskBytes" BETWEEN 0 AND 524288000),
  CONSTRAINT "RenderBudgetReservation_status" CHECK ("status" IN ('RESERVED', 'SETTLED', 'RELEASED'))
);
CREATE UNIQUE INDEX "RenderBudgetReservation_workspaceId_idempotencyKey_key"
  ON "RenderBudgetReservation"("workspaceId", "idempotencyKey");
CREATE INDEX "RenderBudgetReservation_workspaceId_status_createdAt_idx"
  ON "RenderBudgetReservation"("workspaceId", "status", "createdAt");
CREATE INDEX "RenderBudgetReservation_workspaceId_status_settledAt_idx"
  ON "RenderBudgetReservation"("workspaceId", "status", "settledAt");

ALTER TABLE "RenderBudgetReservation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RenderBudgetReservation" FORCE ROW LEVEL SECURITY;
CREATE POLICY "RenderBudgetReservation_workspace_app" ON "RenderBudgetReservation"
  FOR SELECT TO ugc_os_app
  USING ("workspaceId" = current_setting('app.current_workspace_id', true));
CREATE POLICY "RenderBudgetReservation_definer" ON "RenderBudgetReservation"
  FOR ALL TO ugc_audit_definer
  USING ("workspaceId" = current_setting('app.current_workspace_id', true))
  WITH CHECK ("workspaceId" = current_setting('app.current_workspace_id', true));

GRANT USAGE ON SCHEMA public TO ugc_audit_definer;
GRANT SELECT, INSERT, UPDATE ON public."RenderBudgetReservation" TO ugc_audit_definer;

CREATE FUNCTION public.reserve_hyperframes_render_budget(
  p_workspace_id TEXT,
  p_key TEXT,
  p_cpu_ms INTEGER,
  p_memory_bytes BIGINT,
  p_disk_bytes BIGINT
) RETURNS TABLE ("allowed" BOOLEAN, "reservationId" TEXT, "reason" TEXT)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $function$
DECLARE
  v_existing public."RenderBudgetReservation"%ROWTYPE;
  v_id TEXT;
  v_day_start TIMESTAMPTZ;
  v_cpu_used BIGINT;
  v_memory_used BIGINT;
  v_disk_used BIGINT;
BEGIN
  IF p_workspace_id IS NULL OR p_workspace_id IS DISTINCT FROM nullif(current_setting('app.current_workspace_id', true), '')
     OR length(p_workspace_id) < 1 OR length(p_workspace_id) > 64
     OR p_key IS NULL OR length(p_key) < 1 OR length(p_key) > 160
     OR p_cpu_ms IS NULL OR p_cpu_ms < 1 OR p_cpu_ms > 600000
     OR p_memory_bytes IS NULL OR p_memory_bytes < 1 OR p_memory_bytes > 4294967296
     OR p_disk_bytes IS NULL OR p_disk_bytes < 1 OR p_disk_bytes > 524288000 THEN
    RAISE EXCEPTION 'HYPERFRAMES_BUDGET_RESERVATION_INVALID';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('hyperframes_render_budget:' || p_workspace_id, 0));
  SELECT * INTO v_existing FROM public."RenderBudgetReservation"
    WHERE "workspaceId" = p_workspace_id AND "idempotencyKey" = p_key FOR UPDATE;
  IF FOUND THEN
    IF v_existing."reservedCpuMs" <> p_cpu_ms
       OR v_existing."reservedMemBytes" <> p_memory_bytes
       OR v_existing."reservedDiskBytes" <> p_disk_bytes
       OR v_existing."status" <> 'RESERVED' THEN
      RAISE EXCEPTION 'HYPERFRAMES_BUDGET_RESERVATION_CONFLICT';
    END IF;
    RETURN QUERY SELECT TRUE, v_existing."id", NULL::TEXT;
    RETURN;
  END IF;

  v_day_start := date_trunc('day', CURRENT_TIMESTAMP AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
  SELECT COALESCE(SUM("reservedCpuMs"), 0) INTO v_cpu_used
    FROM public."RenderBudgetReservation"
    WHERE "workspaceId" = p_workspace_id
      AND (
        "status" = 'RESERVED'
        OR ("status" = 'SETTLED' AND "settledAt" >= v_day_start)
      );
  SELECT COALESCE(SUM("reservedMemBytes"), 0) INTO v_memory_used
    FROM public."RenderBudgetReservation"
    WHERE "workspaceId" = p_workspace_id AND "status" = 'RESERVED';
  SELECT COALESCE(SUM("reservedDiskBytes"), 0) INTO v_disk_used
    FROM public."RenderBudgetReservation"
    WHERE "workspaceId" = p_workspace_id AND "status" IN ('RESERVED', 'SETTLED');

  IF v_cpu_used + p_cpu_ms > 3600000 THEN
    RETURN QUERY SELECT FALSE, NULL::TEXT, 'WORKSPACE_DAILY_RENDER_CPU_QUOTA_EXCEEDED'::TEXT;
    RETURN;
  END IF;
  IF v_memory_used + p_memory_bytes > 4294967296 THEN
    RETURN QUERY SELECT FALSE, NULL::TEXT, 'WORKSPACE_RENDER_MEMORY_QUOTA_EXCEEDED'::TEXT;
    RETURN;
  END IF;
  IF v_disk_used + p_disk_bytes > 2147483648 THEN
    RETURN QUERY SELECT FALSE, NULL::TEXT, 'WORKSPACE_RENDER_DISK_QUOTA_EXCEEDED'::TEXT;
    RETURN;
  END IF;

  v_id := gen_random_uuid()::TEXT;
  INSERT INTO public."RenderBudgetReservation"
    ("id", "workspaceId", "idempotencyKey", "reservedCpuMs", "reservedMemBytes", "reservedDiskBytes")
  VALUES (v_id, p_workspace_id, p_key, p_cpu_ms, p_memory_bytes, p_disk_bytes);
  RETURN QUERY SELECT TRUE, v_id, NULL::TEXT;
END;
$function$;

CREATE FUNCTION public.settle_hyperframes_render_budget(
  p_workspace_id TEXT, p_key TEXT, p_actual_disk_bytes BIGINT
) RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $function$
DECLARE
  v_row public."RenderBudgetReservation"%ROWTYPE;
BEGIN
  IF p_workspace_id IS NULL OR p_workspace_id IS DISTINCT FROM nullif(current_setting('app.current_workspace_id', true), '')
     OR p_key IS NULL OR length(p_key) < 1 OR length(p_key) > 160
     OR p_actual_disk_bytes IS NULL OR p_actual_disk_bytes < 0 OR p_actual_disk_bytes > 524288000 THEN
    RAISE EXCEPTION 'HYPERFRAMES_BUDGET_SETTLEMENT_INVALID';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('hyperframes_render_budget:' || p_workspace_id, 0));
  SELECT * INTO v_row FROM public."RenderBudgetReservation"
    WHERE "workspaceId" = p_workspace_id AND "idempotencyKey" = p_key FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'HYPERFRAMES_BUDGET_RESERVATION_MISSING'; END IF;
  IF v_row."status" = 'SETTLED' THEN
    IF v_row."reservedDiskBytes" <> p_actual_disk_bytes THEN
      RAISE EXCEPTION 'HYPERFRAMES_BUDGET_SETTLEMENT_CONFLICT';
    END IF;
    RETURN TRUE;
  END IF;
  IF v_row."status" <> 'RESERVED' OR p_actual_disk_bytes > v_row."reservedDiskBytes" THEN
    RAISE EXCEPTION 'HYPERFRAMES_BUDGET_SETTLEMENT_CONFLICT';
  END IF;
  UPDATE public."RenderBudgetReservation"
    SET "reservedMemBytes" = 0, "reservedDiskBytes" = p_actual_disk_bytes,
        "status" = 'SETTLED', "settledAt" = CURRENT_TIMESTAMP, "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = v_row."id";
  RETURN TRUE;
END;
$function$;

CREATE FUNCTION public.release_hyperframes_render_budget(p_workspace_id TEXT, p_key TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $function$
DECLARE
  v_row public."RenderBudgetReservation"%ROWTYPE;
BEGIN
  IF p_workspace_id IS NULL OR p_workspace_id IS DISTINCT FROM nullif(current_setting('app.current_workspace_id', true), '')
     OR p_key IS NULL OR length(p_key) < 1 OR length(p_key) > 160 THEN
    RAISE EXCEPTION 'HYPERFRAMES_BUDGET_RELEASE_INVALID';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('hyperframes_render_budget:' || p_workspace_id, 0));
  SELECT * INTO v_row FROM public."RenderBudgetReservation"
    WHERE "workspaceId" = p_workspace_id AND "idempotencyKey" = p_key FOR UPDATE;
  IF NOT FOUND OR v_row."status" <> 'RESERVED' THEN RETURN TRUE; END IF;
  UPDATE public."RenderBudgetReservation"
    SET "status" = 'RELEASED', "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = v_row."id";
  RETURN TRUE;
END;
$function$;

CREATE FUNCTION public.hyperframes_render_budget_reservation_status(p_workspace_id TEXT, p_key TEXT)
RETURNS TABLE ("status" TEXT)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $function$
BEGIN
  IF p_workspace_id IS NULL OR p_workspace_id IS DISTINCT FROM nullif(current_setting('app.current_workspace_id', true), '')
     OR p_key IS NULL OR length(p_key) < 1 OR length(p_key) > 160 THEN
    RAISE EXCEPTION 'HYPERFRAMES_BUDGET_STATUS_INVALID';
  END IF;
  RETURN QUERY SELECT r."status" FROM public."RenderBudgetReservation" r
    WHERE r."workspaceId" = p_workspace_id AND r."idempotencyKey" = p_key;
END;
$function$;


REVOKE ALL ON FUNCTION public.reserve_hyperframes_render_budget(TEXT, TEXT, INTEGER, BIGINT, BIGINT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.settle_hyperframes_render_budget(TEXT, TEXT, BIGINT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.release_hyperframes_render_budget(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.hyperframes_render_budget_reservation_status(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reserve_hyperframes_render_budget(TEXT, TEXT, INTEGER, BIGINT, BIGINT) TO ugc_os_app;
GRANT EXECUTE ON FUNCTION public.settle_hyperframes_render_budget(TEXT, TEXT, BIGINT) TO ugc_os_app;
GRANT EXECUTE ON FUNCTION public.release_hyperframes_render_budget(TEXT, TEXT) TO ugc_os_app;
GRANT EXECUTE ON FUNCTION public.hyperframes_render_budget_reservation_status(TEXT, TEXT) TO ugc_os_app;

-- PostgreSQL requires CREATE on the containing schema for the new function owner.
-- Grant it only within this transaction, after restricting runtime execution.
GRANT CREATE ON SCHEMA public TO ugc_audit_definer;
ALTER FUNCTION public.reserve_hyperframes_render_budget(TEXT, TEXT, INTEGER, BIGINT, BIGINT) OWNER TO ugc_audit_definer;
ALTER FUNCTION public.settle_hyperframes_render_budget(TEXT, TEXT, BIGINT) OWNER TO ugc_audit_definer;
ALTER FUNCTION public.release_hyperframes_render_budget(TEXT, TEXT) OWNER TO ugc_audit_definer;
ALTER FUNCTION public.hyperframes_render_budget_reservation_status(TEXT, TEXT) OWNER TO ugc_audit_definer;
REVOKE CREATE ON SCHEMA public FROM ugc_audit_definer;

COMMIT;

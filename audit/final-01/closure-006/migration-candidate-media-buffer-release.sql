-- CANDIDATE ONLY (FINAL-01). DO NOT APPLY.
-- Purpose: controlled reconstruction candidate for missing media buffer release path.
-- Evidence basis: prisma/migrations/20261210000000_media_buffer_atomic_reservations/migration.sql
-- Missing original: 20261219000000_media_buffer_release/migration.sql (NOT FOUND; SHA256 f461305a51064c0f69b816d4dafa15b5718ffc47484873b2f8a50186d869ab00).
-- This is RECONSTRUCTION, not original recovery.

BEGIN;

-- Allow RELEASED state while preserving existing RESERVED rows.
ALTER TABLE "MediaReservation" DROP CONSTRAINT IF EXISTS "MediaReservation_status";
ALTER TABLE "MediaReservation"
  ADD CONSTRAINT "MediaReservation_status" CHECK ("status" IN ('RESERVED', 'RELEASED'));

-- Idempotent, workspace-scoped, atomic release.
-- - Locks the global quota row before mutation.
-- - Releases only when reservation exists in same workspace and status is RESERVED.
-- - Double release (already RELEASED, same key/reservation) is idempotent NO-OP.
-- - Missing reservation or workspace/key mismatch fails closed (no quota mutation).
-- - reservationId mismatch fails closed.
CREATE OR REPLACE FUNCTION release_media_buffer(
  p_workspace_id TEXT,
  p_key TEXT,
  p_reservation_id TEXT DEFAULT NULL
)
RETURNS TABLE ("reservationId" TEXT, "releasedBytes" INTEGER, "status" TEXT, "idempotent" BOOLEAN)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $function$
DECLARE
  v_current BIGINT;
  v_existing public."MediaReservation"%ROWTYPE;
BEGIN
  IF p_workspace_id IS NULL OR p_workspace_id IS DISTINCT FROM nullif(current_setting('app.current_workspace_id', true), '')
     OR length(p_workspace_id) < 1 OR length(p_workspace_id) > 64
     OR p_key IS NULL OR length(p_key) < 1 OR length(p_key) > 160
     OR (p_reservation_id IS NOT NULL AND (length(p_reservation_id) < 1 OR length(p_reservation_id) > 128)) THEN
    RAISE EXCEPTION 'MEDIA_RESERVATION_INVALID';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public."Workspace" WHERE "id" = p_workspace_id) THEN
    RAISE EXCEPTION 'MEDIA_RESERVATION_WORKSPACE_NOT_FOUND';
  END IF;

  SELECT q."reservedBytes" INTO v_current
    FROM public."MediaBufferQuota" q WHERE q."id" = 'global' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'MEDIA_QUOTA_UNKNOWN'; END IF;

  SELECT * INTO v_existing FROM public."MediaReservation" r
    WHERE r."workspaceId" = p_workspace_id AND r."idempotencyKey" = p_key
    FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'MEDIA_RESERVATION_NOT_FOUND';
  END IF;

  IF p_reservation_id IS NOT NULL AND v_existing."id" <> p_reservation_id THEN
    RAISE EXCEPTION 'MEDIA_RESERVATION_CONFLICT';
  END IF;

  IF v_existing."status" = 'RELEASED' THEN
    "reservationId" := v_existing."id";
    "releasedBytes" := v_existing."reservedBytes";
    "status" := 'RELEASED';
    "idempotent" := TRUE;
    RETURN NEXT;
    RETURN;
  END IF;

  IF v_existing."status" <> 'RESERVED' THEN
    RAISE EXCEPTION 'MEDIA_RESERVATION_CONFLICT';
  END IF;

  IF v_current < v_existing."reservedBytes" THEN
    RAISE EXCEPTION 'MEDIA_QUOTA_UNKNOWN';
  END IF;

  UPDATE public."MediaReservation"
    SET "status" = 'RELEASED', "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = v_existing."id" AND "workspaceId" = p_workspace_id AND "status" = 'RESERVED';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'MEDIA_RESERVATION_CONFLICT';
  END IF;

  UPDATE public."MediaBufferQuota"
    SET "reservedBytes" = v_current - v_existing."reservedBytes", "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = 'global';

  "reservationId" := v_existing."id";
  "releasedBytes" := v_existing."reservedBytes";
  "status" := 'RELEASED';
  "idempotent" := FALSE;
  RETURN NEXT;
END;
$function$;

REVOKE ALL ON FUNCTION release_media_buffer(TEXT,TEXT,TEXT) FROM PUBLIC;
-- No EXECUTE grant in candidate. Requires reviewed rollout after DB owner/runtime role verification.

COMMIT;

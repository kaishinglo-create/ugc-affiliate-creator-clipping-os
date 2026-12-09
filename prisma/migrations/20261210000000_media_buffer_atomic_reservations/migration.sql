-- Central reservation ledger: only one global quota row, locked for every reservation.
-- This is a conservative reserved-byte ledger, NOT a measure of provider storage usage.
CREATE TABLE "MediaBufferQuota" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "reservedBytes" BIGINT NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MediaBufferQuota_nonnegative" CHECK ("reservedBytes" >= 0 AND "reservedBytes" <= 800000000),
  CONSTRAINT "MediaBufferQuota_singleton" CHECK ("id" = 'global')
);
INSERT INTO "MediaBufferQuota" ("id", "reservedBytes") VALUES ('global', 0);
-- Prevent ordinary app roles from modifying the aggregate directly. Updates
-- happen only through a narrowly scoped security-definer function below.
REVOKE ALL ON TABLE "MediaBufferQuota" FROM PUBLIC;
ALTER TABLE "MediaBufferQuota" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MediaBufferQuota" FORCE ROW LEVEL SECURITY;
-- The migration/function owner needs access even under FORCE RLS.
-- Production runtime must be a distinct non-owner role.
CREATE POLICY "MediaBufferQuota_owner" ON "MediaBufferQuota" TO CURRENT_USER USING (true) WITH CHECK (true);

CREATE TABLE "MediaReservation" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "workspaceId" TEXT NOT NULL REFERENCES "Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "idempotencyKey" TEXT NOT NULL,
  "reservedBytes" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'RESERVED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MediaReservation_bytes" CHECK ("reservedBytes" BETWEEN 1 AND 40000000),
  CONSTRAINT "MediaReservation_status" CHECK ("status" = 'RESERVED')
);
CREATE UNIQUE INDEX "MediaReservation_workspaceId_idempotencyKey_key" ON "MediaReservation"("workspaceId", "idempotencyKey");
CREATE INDEX "MediaReservation_workspaceId_status_idx" ON "MediaReservation"("workspaceId", "status");
ALTER TABLE "MediaReservation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MediaReservation" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MediaReservation_workspace_isolation" ON "MediaReservation"
  FOR SELECT USING ("workspaceId" = current_workspace_id());
CREATE POLICY "MediaReservation_owner_insert" ON "MediaReservation" FOR INSERT TO CURRENT_USER
  WITH CHECK ("workspaceId" = current_workspace_id());

-- All writes to the ledger go through this atomic, workspace-scoped operation.
-- It locks the singleton before checking global space, and repeats return for
-- the same key without incrementing. Deliberately NO release function yet:
-- uncertain upload outcomes cannot silently free capacity.
CREATE FUNCTION reserve_media_buffer(p_workspace_id TEXT, p_key TEXT, p_bytes INTEGER)
RETURNS TABLE ("reservationId" TEXT, "reservedBytes" INTEGER)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $function$
DECLARE
  v_current BIGINT;
  v_existing public."MediaReservation"%ROWTYPE;
  v_id TEXT;
BEGIN
  IF p_workspace_id IS NULL OR p_workspace_id IS DISTINCT FROM nullif(current_setting('app.current_workspace_id', true), '')
     OR length(p_workspace_id) < 1 OR length(p_workspace_id) > 64
     OR p_key IS NULL OR length(p_key) < 1 OR length(p_key) > 160
     OR p_bytes IS NULL OR p_bytes < 1 OR p_bytes > 40000000 THEN
    RAISE EXCEPTION 'MEDIA_RESERVATION_INVALID';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public."Workspace" WHERE "id" = p_workspace_id) THEN
    RAISE EXCEPTION 'MEDIA_RESERVATION_WORKSPACE_NOT_FOUND';
  END IF;
  SELECT q."reservedBytes" INTO v_current
    FROM public."MediaBufferQuota" q WHERE q."id" = 'global' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'MEDIA_QUOTA_UNKNOWN'; END IF;
  SELECT * INTO v_existing FROM public."MediaReservation" r
    WHERE r."workspaceId" = p_workspace_id AND r."idempotencyKey" = p_key;
  IF FOUND THEN
    IF v_existing."reservedBytes" <> p_bytes OR v_existing."status" <> 'RESERVED' THEN
      RAISE EXCEPTION 'MEDIA_RESERVATION_CONFLICT';
    END IF;
    "reservationId" := v_existing."id"; "reservedBytes" := v_existing."reservedBytes"; RETURN NEXT; RETURN;
  END IF;
  IF v_current > 800000000 - p_bytes THEN
    RAISE EXCEPTION 'MEDIA_BUFFER_FULL';
  END IF;
  -- An opaque identifier; not an authorization credential.
  v_id := gen_random_uuid()::text;
  INSERT INTO public."MediaReservation" ("id", "workspaceId", "idempotencyKey", "reservedBytes")
    VALUES (v_id, p_workspace_id, p_key, p_bytes);
  UPDATE public."MediaBufferQuota" SET "reservedBytes" = v_current + p_bytes,
    "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'global';
  "reservationId" := v_id; "reservedBytes" := p_bytes; RETURN NEXT;
END;
$function$;
REVOKE ALL ON FUNCTION reserve_media_buffer(TEXT,TEXT,INTEGER) FROM PUBLIC;
-- Access to the privileged operation must be explicitly granted per role.
-- This migration does not enable the RPC for any application role.
-- A dedicated least-privilege EXECUTE grant requires a reviewed rollout after
-- the database owner and runtime role have been verified. In CI, a separate
-- post-migration test grant is necessary. No PUBLIC execute access.

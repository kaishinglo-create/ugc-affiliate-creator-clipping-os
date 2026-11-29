ALTER TABLE "RecoveryRun"
  ADD COLUMN "windowStart" TIMESTAMP(3),
  ADD COLUMN "windowEnd" TIMESTAMP(3),
  ADD CONSTRAINT "RecoveryRun_window_valid" CHECK (
    ("windowStart" IS NULL AND "windowEnd" IS NULL) OR
    ("windowStart" IS NOT NULL AND "windowEnd" IS NOT NULL AND "windowStart" < "windowEnd")
  );
CREATE INDEX "RecoveryRun_workspaceId_status_windowEnd_idx"
  ON "RecoveryRun" ("workspaceId", "status", "windowEnd");

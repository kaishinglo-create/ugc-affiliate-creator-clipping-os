-- Financial engine completion: dimensions, FX, adjustments, working time.
ALTER TABLE "RevenueEvent" ADD COLUMN IF NOT EXISTS "dimension" TEXT;
ALTER TABLE "CostBucket" ADD COLUMN IF NOT EXISTS "dimension" TEXT;
CREATE INDEX IF NOT EXISTS "RevenueEvent_workspaceId_dimension_idx" ON "RevenueEvent"("workspaceId", "dimension");
CREATE INDEX IF NOT EXISTS "CostBucket_workspaceId_dimension_idx" ON "CostBucket"("workspaceId", "dimension");

CREATE TABLE "FxRate" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "base" TEXT NOT NULL,
  "quote" TEXT NOT NULL,
  "rateMicros" INTEGER NOT NULL,
  "source" TEXT NOT NULL,
  "observedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FxRate_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "FxRate_workspaceId_base_quote_key" ON "FxRate"("workspaceId", "base", "quote");
CREATE INDEX "FxRate_workspaceId_observedAt_idx" ON "FxRate"("workspaceId", "observedAt");
ALTER TABLE "FxRate" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FxRate" FORCE ROW LEVEL SECURITY;
CREATE POLICY "FxRate_workspace_isolation" ON "FxRate" FOR ALL
  USING ("workspaceId" = current_workspace_id()) WITH CHECK ("workspaceId" = current_workspace_id());

CREATE TABLE "RevenueAdjustment" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "revenueEventId" TEXT,
  "kind" TEXT NOT NULL,
  "amountCents" INTEGER NOT NULL,
  "currency" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "externalId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RevenueAdjustment_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RevenueAdjustment_workspaceId_externalId_key" ON "RevenueAdjustment"("workspaceId", "externalId");
CREATE INDEX "RevenueAdjustment_workspaceId_kind_status_idx" ON "RevenueAdjustment"("workspaceId", "kind", "status");
ALTER TABLE "RevenueAdjustment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RevenueAdjustment" FORCE ROW LEVEL SECURITY;
CREATE POLICY "RevenueAdjustment_workspace_isolation" ON "RevenueAdjustment" FOR ALL
  USING ("workspaceId" = current_workspace_id()) WITH CHECK ("workspaceId" = current_workspace_id());

CREATE TABLE "WorkLog" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "agentId" TEXT,
  "minutesWorked" INTEGER NOT NULL,
  "hourlyRateCents" INTEGER NOT NULL,
  "description" TEXT,
  "workDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "externalId" TEXT,
  CONSTRAINT "WorkLog_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "WorkLog_workspaceId_externalId_key" ON "WorkLog"("workspaceId", "externalId");
CREATE INDEX "WorkLog_workspaceId_agentId_workDate_idx" ON "WorkLog"("workspaceId", "agentId", "workDate");
ALTER TABLE "WorkLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WorkLog" FORCE ROW LEVEL SECURITY;
CREATE POLICY "WorkLog_workspace_isolation" ON "WorkLog" FOR ALL
  USING ("workspaceId" = current_workspace_id()) WITH CHECK ("workspaceId" = current_workspace_id());

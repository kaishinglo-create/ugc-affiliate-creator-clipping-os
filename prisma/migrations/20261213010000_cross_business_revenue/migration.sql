-- MT-055: workspace-scoped cross-business revenue read model.
-- Amounts may be NULL; consumers must report UNKNOWN, never fabricated values.
CREATE TABLE "RevenueEvent" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "source" TEXT NOT NULL,
  "amountCents" INTEGER,
  "currency" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "externalId" TEXT,
  "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RevenueEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RevenueEvent_workspaceId_externalId_key" ON "RevenueEvent"("workspaceId", "externalId");
CREATE INDEX "RevenueEvent_workspaceId_source_status_idx" ON "RevenueEvent"("workspaceId", "source", "status");
CREATE INDEX "RevenueEvent_workspaceId_recordedAt_idx" ON "RevenueEvent"("workspaceId", "recordedAt");

ALTER TABLE "RevenueEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RevenueEvent" FORCE ROW LEVEL SECURITY;
CREATE POLICY "RevenueEvent_workspace_isolation" ON "RevenueEvent" FOR ALL
  USING ("workspaceId" = current_workspace_id())
  WITH CHECK ("workspaceId" = current_workspace_id());

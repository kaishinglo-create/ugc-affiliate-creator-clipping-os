-- MT-056: persisted workspace-scoped cost buckets for margin calculation.
CREATE TABLE "CostBucket" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "category" TEXT NOT NULL,
  "amountCents" INTEGER,
  "currency" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "externalId" TEXT,
  "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CostBucket_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CostBucket_workspaceId_externalId_key" ON "CostBucket"("workspaceId", "externalId");
CREATE INDEX "CostBucket_workspaceId_category_status_idx" ON "CostBucket"("workspaceId", "category", "status");
ALTER TABLE "CostBucket" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CostBucket" FORCE ROW LEVEL SECURITY;
CREATE POLICY "CostBucket_workspace_isolation" ON "CostBucket" FOR ALL
  USING ("workspaceId" = current_workspace_id())
  WITH CHECK ("workspaceId" = current_workspace_id());

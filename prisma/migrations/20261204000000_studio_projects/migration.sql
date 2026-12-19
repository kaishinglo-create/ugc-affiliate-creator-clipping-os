CREATE TABLE "StudioProject" (
  "id" TEXT PRIMARY KEY,
  "workspaceId" TEXT NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "area" TEXT NOT NULL CHECK ("area" IN ('affiliate', 'youtube', 'clipping', 'kdp')),
  "title" TEXT NOT NULL,
  "campaignId" TEXT,
  "dueAt" TIMESTAMP(3),
  "status" TEXT NOT NULL DEFAULT 'draft',
  "revision" INTEGER NOT NULL DEFAULT 1,
  "sections" JSONB NOT NULL DEFAULT '{}',
  "handoff" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "StudioProject_workspaceId_area_updatedAt_idx" ON "StudioProject"("workspaceId", "area", "updatedAt");
CREATE INDEX "StudioProject_workspaceId_campaignId_idx" ON "StudioProject"("workspaceId", "campaignId");
ALTER TABLE "StudioProject" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StudioProject" FORCE ROW LEVEL SECURITY;
CREATE POLICY "StudioProject_workspace_isolation" ON "StudioProject" FOR ALL
  USING ("workspaceId" = current_workspace_id())
  WITH CHECK ("workspaceId" = current_workspace_id());

-- SPRINT-03 fix (confirmed runtime gap): VideoProject/VideoScene/GenerationJob
-- were created in 20261210160000_agnes_studio_foundation WITHOUT row level
-- security. Under the non-superuser runtime role, a workspace context could
-- read rows of other workspaces (verified on isolated PG17 test cluster).
-- Enable FORCE RLS + the standard workspace-isolation policy on all three.
ALTER TABLE "VideoProject" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "VideoProject" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "VideoProject_workspace_isolation" ON "VideoProject";
CREATE POLICY "VideoProject_workspace_isolation" ON "VideoProject"
  FOR ALL USING ("workspaceId" = current_workspace_id()) WITH CHECK ("workspaceId" = current_workspace_id());

ALTER TABLE "VideoScene" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "VideoScene" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "VideoScene_workspace_isolation" ON "VideoScene";
CREATE POLICY "VideoScene_workspace_isolation" ON "VideoScene"
  FOR ALL USING ("workspaceId" = current_workspace_id()) WITH CHECK ("workspaceId" = current_workspace_id());

ALTER TABLE "GenerationJob" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "GenerationJob" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "GenerationJob_workspace_isolation" ON "GenerationJob";
CREATE POLICY "GenerationJob_workspace_isolation" ON "GenerationJob"
  FOR ALL USING ("workspaceId" = current_workspace_id()) WITH CHECK ("workspaceId" = current_workspace_id());

-- Phase L.1: central skill registry. Workspace-scoped, RLS-protected.
-- The existing AgentDefinition.capabilities and Department allowed-tools
-- lists remain unchanged; this table adds a reusable, keyed definition.

CREATE TABLE "Skill" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "key" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "capability" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "definition" JSONB NOT NULL,
  "createdBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Skill_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Skill_workspaceId_key_key" ON "Skill"("workspaceId", "key");
CREATE INDEX "Skill_workspaceId_enabled_idx" ON "Skill"("workspaceId", "enabled");

ALTER TABLE "Skill" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Skill" FORCE ROW LEVEL SECURITY;
CREATE POLICY "Skill_workspace_isolation" ON "Skill" FOR ALL
  USING ("workspaceId" = current_workspace_id())
  WITH CHECK ("workspaceId" = current_workspace_id());

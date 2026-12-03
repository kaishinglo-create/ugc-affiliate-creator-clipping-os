-- Phase L.2: immutable skill versions with a hash and a checked dependency
-- graph. One ACTIVE version per skill is enforced in the service layer.

-- Composite FK target: a version must belong to the same workspace as its skill.
CREATE UNIQUE INDEX "Skill_workspaceId_id_key" ON "Skill"("workspaceId", "id");

CREATE TABLE "SkillVersion" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "skillId" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "contentHash" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "dependencies" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "createdBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SkillVersion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SkillVersion_workspaceId_skillId_fkey" FOREIGN KEY ("workspaceId", "skillId") REFERENCES "Skill"("workspaceId", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "SkillVersion_workspaceId_skillId_version_key" ON "SkillVersion"("workspaceId", "skillId", "version");
CREATE INDEX "SkillVersion_workspaceId_skillId_status_idx" ON "SkillVersion"("workspaceId", "skillId", "status");

ALTER TABLE "SkillVersion" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SkillVersion" FORCE ROW LEVEL SECURITY;
CREATE POLICY "SkillVersion_workspace_isolation" ON "SkillVersion" FOR ALL
  USING ("workspaceId" = current_workspace_id())
  WITH CHECK ("workspaceId" = current_workspace_id());

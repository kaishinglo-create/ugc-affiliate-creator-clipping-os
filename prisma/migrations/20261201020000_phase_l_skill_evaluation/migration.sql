-- Phase L.3: deterministic local skill-version evaluations.
-- No external services, no second audit pipeline, no agent runtime changes.

CREATE UNIQUE INDEX "SkillVersion_workspaceId_id_key" ON "SkillVersion"("workspaceId", "id");

CREATE TABLE "SkillEvaluation" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "skillVersionId" TEXT NOT NULL,
  "outcome" TEXT NOT NULL,
  "score" INTEGER NOT NULL,
  "checks" JSONB NOT NULL,
  "evidence" JSONB NOT NULL,
  "createdBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SkillEvaluation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SkillEvaluation_workspaceId_skillVersionId_fkey" FOREIGN KEY ("workspaceId", "skillVersionId") REFERENCES "SkillVersion"("workspaceId", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "SkillEvaluation_workspaceId_skillVersionId_outcome_idx" ON "SkillEvaluation"("workspaceId", "skillVersionId", "outcome");

ALTER TABLE "SkillEvaluation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SkillEvaluation" FORCE ROW LEVEL SECURITY;
CREATE POLICY "SkillEvaluation_workspace_isolation" ON "SkillEvaluation" FOR ALL
  USING ("workspaceId" = current_workspace_id())
  WITH CHECK ("workspaceId" = current_workspace_id());

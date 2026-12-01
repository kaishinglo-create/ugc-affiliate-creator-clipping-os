-- Phase L.6: isolated decision replay/simulation. Read-only projection of
-- stored orchestration rows or explicit task input. No queue jobs, provider
-- calls, approvals or publishing side effects.

CREATE TABLE "DecisionReplay" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "key" TEXT NOT NULL,
  "mode" TEXT NOT NULL,
  "sourceType" TEXT NOT NULL,
  "sourceId" TEXT,
  "input" JSONB NOT NULL,
  "decision" JSONB NOT NULL,
  "contentHash" TEXT NOT NULL,
  "outcome" TEXT NOT NULL,
  "evidence" JSONB NOT NULL,
  "provenance" JSONB NOT NULL,
  "createdBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DecisionReplay_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DecisionReplay_workspaceId_key_key" ON "DecisionReplay"("workspaceId", "key");
CREATE INDEX "DecisionReplay_workspaceId_mode_outcome_idx" ON "DecisionReplay"("workspaceId", "mode", "outcome");

ALTER TABLE "DecisionReplay" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DecisionReplay" FORCE ROW LEVEL SECURITY;
CREATE POLICY "DecisionReplay_workspace_isolation" ON "DecisionReplay" FOR ALL
  USING ("workspaceId" = current_workspace_id())
  WITH CHECK ("workspaceId" = current_workspace_id());

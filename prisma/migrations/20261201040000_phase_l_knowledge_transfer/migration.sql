-- Phase L.5: knowledge transfer records. Existing EnterpriseMemory and
-- SkillVersion rows are referenced; no knowledge is copied and no second
-- memory system, queue or agent runtime is created.

CREATE UNIQUE INDEX "EnterpriseMemory_workspaceId_id_key" ON "EnterpriseMemory"("workspaceId", "id");

CREATE TABLE "KnowledgeTransfer" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "key" TEXT NOT NULL,
  "fromAgentKey" TEXT NOT NULL,
  "toAgentKey" TEXT NOT NULL,
  "memoryId" TEXT,
  "skillVersionId" TEXT,
  "status" TEXT NOT NULL DEFAULT 'proposed',
  "note" TEXT,
  "provenance" JSONB NOT NULL,
  "createdBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "decidedBy" TEXT,
  "decidedAt" TIMESTAMP(3),
  CONSTRAINT "KnowledgeTransfer_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "KnowledgeTransfer_workspaceId_memoryId_fkey" FOREIGN KEY ("workspaceId", "memoryId") REFERENCES "EnterpriseMemory"("workspaceId", "id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "KnowledgeTransfer_workspaceId_skillVersionId_fkey" FOREIGN KEY ("workspaceId", "skillVersionId") REFERENCES "SkillVersion"("workspaceId", "id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "KnowledgeTransfer_workspaceId_key_key" ON "KnowledgeTransfer"("workspaceId", "key");
CREATE INDEX "KnowledgeTransfer_workspaceId_status_idx" ON "KnowledgeTransfer"("workspaceId", "status");
CREATE INDEX "KnowledgeTransfer_workspaceId_toAgentKey_idx" ON "KnowledgeTransfer"("workspaceId", "toAgentKey");

ALTER TABLE "KnowledgeTransfer" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "KnowledgeTransfer" FORCE ROW LEVEL SECURITY;
CREATE POLICY "KnowledgeTransfer_workspace_isolation" ON "KnowledgeTransfer" FOR ALL
  USING ("workspaceId" = current_workspace_id())
  WITH CHECK ("workspaceId" = current_workspace_id());

-- Phase L.4: enterprise memory. Workspace-scoped, RLS-protected, with
-- provenance, retention and department visibility. No second database,
-- vector store or analytics pipeline is introduced.

CREATE TABLE "EnterpriseMemory" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "key" TEXT NOT NULL,
  "content" JSONB NOT NULL,
  "sourceType" TEXT NOT NULL,
  "sourceId" TEXT,
  "provenance" JSONB NOT NULL,
  "visibility" TEXT NOT NULL DEFAULT 'workspace',
  "allowedDepartments" JSONB NOT NULL,
  "sensitivity" TEXT NOT NULL DEFAULT 'internal',
  "retentionUntil" TIMESTAMP(3),
  "supersededById" TEXT REFERENCES "EnterpriseMemory"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "createdBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EnterpriseMemory_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EnterpriseMemory_workspaceId_key_key" ON "EnterpriseMemory"("workspaceId", "key");
CREATE INDEX "EnterpriseMemory_workspaceId_visibility_sensitivity_idx" ON "EnterpriseMemory"("workspaceId", "visibility", "sensitivity");
CREATE INDEX "EnterpriseMemory_workspaceId_retentionUntil_idx" ON "EnterpriseMemory"("workspaceId", "retentionUntil");

ALTER TABLE "EnterpriseMemory" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EnterpriseMemory" FORCE ROW LEVEL SECURITY;
CREATE POLICY "EnterpriseMemory_workspace_isolation" ON "EnterpriseMemory" FOR ALL
  USING ("workspaceId" = current_workspace_id())
  WITH CHECK ("workspaceId" = current_workspace_id());

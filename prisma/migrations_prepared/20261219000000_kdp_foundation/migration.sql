-- PREPARED ONLY - DO NOT APPLY WITHOUT OWNER/DB AUTHORIZATION
-- Target: KDP foundation relational model (workspace-isolated, RLS/FORCE RLS required before use)
-- Current foundation uses OperationalPolicy JSON key "kdp_department_foundation_v1" as no-migration bridge.

CREATE TABLE "KdpBookProject" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "subtitle" TEXT,
  "language" TEXT NOT NULL DEFAULT 'de',
  "productType" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "niche" TEXT,
  "keywords" JSONB NOT NULL DEFAULT '[]',
  "authorName" TEXT,
  "description" TEXT,
  "categories" JSONB NOT NULL DEFAULT '[]',
  "isbn" TEXT,
  "aiContentDeclared" BOOLEAN,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "KdpBookProject_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "KdpChapter" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "orderNo" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "wordCount" INTEGER,
  "contentRef" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "KdpChapter_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "KdpComplianceCheck" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "notes" TEXT,
  "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KdpComplianceCheck_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "KdpOwnerApproval" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "decision" TEXT NOT NULL,
  "ownerNote" TEXT,
  "decidedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KdpOwnerApproval_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "KdpExportArtifact" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "format" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'NOT_IMPLEMENTED',
  "localPath" TEXT,
  "sha256" TEXT,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KdpExportArtifact_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "KdpRoyaltyRecord" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "projectId" TEXT,
  "period" TEXT NOT NULL,
  "market" TEXT NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'EUR',
  "amountCents" INTEGER NOT NULL,
  "source" TEXT NOT NULL DEFAULT 'MANUAL_IMPORT',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KdpRoyaltyRecord_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "KdpBookProject_workspaceId_idx" ON "KdpBookProject"("workspaceId");
CREATE INDEX "KdpChapter_workspaceId_projectId_idx" ON "KdpChapter"("workspaceId","projectId");
CREATE INDEX "KdpComplianceCheck_workspaceId_projectId_idx" ON "KdpComplianceCheck"("workspaceId","projectId");
CREATE INDEX "KdpOwnerApproval_workspaceId_projectId_idx" ON "KdpOwnerApproval"("workspaceId","projectId");
CREATE INDEX "KdpExportArtifact_workspaceId_projectId_idx" ON "KdpExportArtifact"("workspaceId","projectId");
CREATE INDEX "KdpRoyaltyRecord_workspaceId_projectId_idx" ON "KdpRoyaltyRecord"("workspaceId","projectId");

ALTER TABLE "KdpBookProject" ADD CONSTRAINT "KdpBookProject_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "KdpChapter" ADD CONSTRAINT "KdpChapter_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "KdpChapter" ADD CONSTRAINT "KdpChapter_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "KdpBookProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "KdpComplianceCheck" ADD CONSTRAINT "KdpComplianceCheck_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "KdpComplianceCheck" ADD CONSTRAINT "KdpComplianceCheck_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "KdpBookProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "KdpOwnerApproval" ADD CONSTRAINT "KdpOwnerApproval_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "KdpOwnerApproval" ADD CONSTRAINT "KdpOwnerApproval_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "KdpBookProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "KdpExportArtifact" ADD CONSTRAINT "KdpExportArtifact_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "KdpExportArtifact" ADD CONSTRAINT "KdpExportArtifact_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "KdpBookProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "KdpRoyaltyRecord" ADD CONSTRAINT "KdpRoyaltyRecord_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "KdpRoyaltyRecord" ADD CONSTRAINT "KdpRoyaltyRecord_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "KdpBookProject"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RLS (REQUIRED before runtime use) - prepared, not applied:
-- ENABLE + FORCE ROW LEVEL SECURITY on all Kdp* tables;
-- policy workspace_isolation using ("workspaceId" = current_workspace_id());
-- grants only to approved app role; no PUBLIC.

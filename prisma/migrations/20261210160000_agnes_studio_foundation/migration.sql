-- Agnes AI Video Studio foundation (additive, workspace-scoped)
CREATE TABLE "VideoProject" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "campaignId" TEXT,
    "productId" TEXT,
    "name" TEXT NOT NULL,
    "brief" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "meta" JSONB,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "VideoProject_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "VideoScene" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "kind" TEXT NOT NULL DEFAULT 'scene',
    "prompt" TEXT,
    "script" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "meta" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "VideoScene_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GenerationJob" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "projectId" TEXT,
    "sceneId" TEXT,
    "provider" TEXT NOT NULL DEFAULT 'agnes',
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "externalId" TEXT,
    "prompt" TEXT,
    "input" JSONB,
    "output" JSONB,
    "error" TEXT,
    "idempotencyKey" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "GenerationJob_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "VideoProject_workspaceId_createdAt_idx" ON "VideoProject"("workspaceId", "createdAt");
CREATE INDEX "VideoProject_workspaceId_campaignId_idx" ON "VideoProject"("workspaceId", "campaignId");
CREATE INDEX "VideoScene_workspaceId_projectId_idx" ON "VideoScene"("workspaceId", "projectId");
CREATE UNIQUE INDEX "GenerationJob_workspaceId_idempotencyKey_key" ON "GenerationJob"("workspaceId", "idempotencyKey");
CREATE INDEX "GenerationJob_workspaceId_status_idx" ON "GenerationJob"("workspaceId", "status");
CREATE INDEX "GenerationJob_workspaceId_projectId_idx" ON "GenerationJob"("workspaceId", "projectId");
CREATE INDEX "GenerationJob_workspaceId_externalId_idx" ON "GenerationJob"("workspaceId", "externalId");

ALTER TABLE "VideoScene" ADD CONSTRAINT "VideoScene_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "VideoProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GenerationJob" ADD CONSTRAINT "GenerationJob_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "VideoProject"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "GenerationJob" ADD CONSTRAINT "GenerationJob_sceneId_fkey" FOREIGN KEY ("sceneId") REFERENCES "VideoScene"("id") ON DELETE SET NULL ON UPDATE CASCADE;

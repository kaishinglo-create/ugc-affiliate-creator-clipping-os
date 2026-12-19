-- Phase J: persistent runtime instances and events. All tenant-scoped with
-- ROW LEVEL SECURITY + FORCE RLS.

CREATE TABLE "RuntimeInstance" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE,
  "instanceId" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "pid" INTEGER NOT NULL,
  "pidStartTime" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'starting',
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastHeartbeatAt" TIMESTAMP(3),
  "stoppedAt" TIMESTAMP(3),
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "RuntimeInstance_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RuntimeInstance_workspaceId_instanceId_key" ON "RuntimeInstance"("workspaceId", "instanceId");
CREATE INDEX "RuntimeInstance_workspaceId_status_idx" ON "RuntimeInstance"("workspaceId", "status");
ALTER TABLE "RuntimeInstance" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RuntimeInstance" FORCE ROW LEVEL SECURITY;
CREATE POLICY "RuntimeInstance_workspace_isolation" ON "RuntimeInstance"
  USING ("workspaceId" = current_workspace_id()) WITH CHECK ("workspaceId" = current_workspace_id());

CREATE TABLE "RuntimeEvent" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE,
  "instanceId" TEXT,
  "type" TEXT NOT NULL,
  "severity" TEXT NOT NULL DEFAULT 'info',
  "data" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RuntimeEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "RuntimeEvent_workspaceId_createdAt_idx" ON "RuntimeEvent"("workspaceId", "createdAt");
CREATE INDEX "RuntimeEvent_workspaceId_type_idx" ON "RuntimeEvent"("workspaceId", "type");
ALTER TABLE "RuntimeEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RuntimeEvent" FORCE ROW LEVEL SECURITY;
CREATE POLICY "RuntimeEvent_workspace_isolation" ON "RuntimeEvent"
  USING ("workspaceId" = current_workspace_id()) WITH CHECK ("workspaceId" = current_workspace_id());

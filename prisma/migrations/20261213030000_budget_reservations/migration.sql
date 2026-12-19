-- Simulated transactional budget reservations (no real money movement).
CREATE TABLE "BudgetReservation" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "key" TEXT NOT NULL,
  "amountCents" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'EUR',
  "status" TEXT NOT NULL DEFAULT 'RESERVED',
  "provider" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BudgetReservation_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "BudgetReservation_workspaceId_key_key" ON "BudgetReservation"("workspaceId", "key");
CREATE INDEX "BudgetReservation_workspaceId_status_idx" ON "BudgetReservation"("workspaceId", "status");
ALTER TABLE "BudgetReservation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BudgetReservation" FORCE ROW LEVEL SECURITY;
CREATE POLICY "BudgetReservation_workspace_isolation" ON "BudgetReservation" FOR ALL
  USING ("workspaceId" = current_workspace_id())
  WITH CHECK ("workspaceId" = current_workspace_id());

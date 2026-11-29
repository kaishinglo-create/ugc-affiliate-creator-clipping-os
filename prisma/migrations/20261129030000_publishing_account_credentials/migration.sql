CREATE UNIQUE INDEX "PublishingAccount_workspaceId_id_key" ON "PublishingAccount"("workspaceId", "id");
CREATE TABLE "PublishingAccountCredential" (
  "accountId" TEXT NOT NULL PRIMARY KEY,
  "workspaceId" TEXT NOT NULL,
  "ciphertext" TEXT NOT NULL,
  "iv" TEXT NOT NULL,
  "tag" TEXT NOT NULL,
  "hint" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PublishingAccountCredential_workspaceId_accountId_fkey" FOREIGN KEY ("workspaceId", "accountId") REFERENCES "PublishingAccount"("workspaceId", "id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "PublishingAccountCredential_workspaceId_accountId_key" ON "PublishingAccountCredential"("workspaceId", "accountId");
ALTER TABLE "PublishingAccountCredential" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PublishingAccountCredential" FORCE ROW LEVEL SECURITY;
CREATE POLICY "publishing_account_credential_workspace" ON "PublishingAccountCredential"
USING ("workspaceId" = current_setting('app.current_workspace_id', true))
WITH CHECK ("workspaceId" = current_setting('app.current_workspace_id', true));

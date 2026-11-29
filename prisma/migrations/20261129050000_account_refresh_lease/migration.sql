ALTER TABLE "PublishingAccountCredential"
  ADD COLUMN "refreshLeaseId" TEXT,
  ADD COLUMN "refreshLeaseUntil" TIMESTAMP(3),
  ADD COLUMN "refreshFailures" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "nextRefreshAt" TIMESTAMP(3);

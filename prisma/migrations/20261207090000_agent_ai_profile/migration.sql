ALTER TABLE "AgentDefinition" ADD COLUMN "aiProvider" TEXT, ADD COLUMN "aiModel" TEXT, ADD COLUMN "dailyRequestLimit" INTEGER;
ALTER TABLE "AgentDefinition" ADD CONSTRAINT "AgentDefinition_dailyRequestLimit_check" CHECK ("dailyRequestLimit" IS NULL OR "dailyRequestLimit" BETWEEN 0 AND 100000);

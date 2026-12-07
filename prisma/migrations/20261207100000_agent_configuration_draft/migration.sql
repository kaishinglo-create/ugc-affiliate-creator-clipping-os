ALTER TABLE "AgentDefinition" ADD COLUMN "configurationDraft" JSONB, ADD COLUMN "configurationVersion" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "AgentDefinition" ADD CONSTRAINT "AgentDefinition_configurationVersion_check" CHECK ("configurationVersion" >= 0);

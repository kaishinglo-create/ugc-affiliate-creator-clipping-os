-- Bind approvals to immutable content evidence (e.g. clip sha256 checksum).
ALTER TABLE "Approval" ADD COLUMN "contentChecksum" TEXT;

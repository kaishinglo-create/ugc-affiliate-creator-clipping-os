-- Additive: HyperFrames render job type (fail-closed runtime; no existing enum values changed).
ALTER TYPE "JobType" ADD VALUE IF NOT EXISTS 'HYPERFRAMES_RENDER';

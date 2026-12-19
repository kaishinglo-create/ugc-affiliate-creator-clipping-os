# Recovery

## Purpose
Retry nur über bestehende Job-Engine, kein neuer Scheduler, Budget-Neureservierung nötig. Wiederherstellung bestehender Jobs über die bereits laufende Job-Engine, ohne einen neuen Scheduler zu starten und ohne zusätzliche Budget-Neureservierung abseits der bestehenden Engine-Kontrolle.

## Prerequisites
- Failed job ID from existing HyperFrames job system
- Access to existing job engine configuration

## Input/Output
- **Input**: `failedJobId` (string) - Identifier of the failed job to recover
- **Output**: `recoveryResult` (object) - Result of recovery operation
- **Output**: `rescheduledJobId` (string) - New job ID if recovery reschedules the job

## Schrittfolge mit Budget-Bezug
1. Identify failed job using failedJobId from workspace/jobs/
2. Query existing job engine for job status and recovery options
3. Initiate retry through existing job engine (not a new scheduler)
4. Apply budget reservation within existing engine controls
5. Output recoveryResult with status and details of recovery operation
6. Output rescheduledJobId if job was successfully rescheduled
7. All recovery within budget: maxSteps=4, maxWallSeconds=60

## Fehlerfall / Fail-closed
- If failedJobId does not exist in workspace/jobs/, fail closed with error "Job not found: <jobId>"
- If existing job engine is unavailable or fails, fail closed with error "Job engine unavailable for recovery"
- If budget reservation within existing engine fails, fail closed with "Budget reservation failed for recovery"
- If job cannot be recovered after max retries, fail closed with "Recovery exhausted maxSteps (<4>)"
- All fail-closed conditions produce structured error output for developer action
- Skill never creates new schedulers or bypasses existing engine controls

## Schema-Verweise
- Manifest: skills/hyperframes/schemas/skill-manifest.schema.json
- Budget: skills/hyperframes/schemas/skill-budget.schema.json
- Permissions: skills/hyperframes/schemas/skill-permissions.schema.json

## Fail-closed Abschnitt
This skill always fails closed: missing jobs, unavailable engines, or budget failures produce structured error output, never silent success. No new schedulers are created. Budget reservations stay within existing engine controls. Recovery is strictly bounded by the existing job infrastructure.
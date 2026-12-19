# Master Controller Migration Plan

Generated: 2026-12-09T20:46:23.479730+01:00

## Current state
- Active `UGC_OS_MASTER_EXECUTION_STATE.json` contains 76 tasks with minimal schema.
- Proposed controller in this blueprint contains richer task schema but is not activated.

## Migration
1. Keep active controller unchanged.
2. Add schema version + backward-compatible fields (`schemaVersion`, `bulks`, `requirements`, `childRequirements`, `dependencies`, `currentCheckpoint`, `nextExecutableTasks`).
3. Preserve all existing task IDs and statuses.
4. Add alias map for C01-C18/C02/C03 naming mismatch (do not delete either ID).
5. Validate with existing validator + semantic validator.
6. Owner approval required before replacing active controller.

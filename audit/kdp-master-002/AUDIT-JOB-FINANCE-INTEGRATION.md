# AUDIT / JOB / FINANCE INTEGRATION

## Status
NOT IMPLEMENTED in KDP slice (foundation only).

## Required next integration
- AuditEvent: emit on project create/update, chapter add, export prep, compliance check, owner approval, royalty import (transactional where possible).
- Jobs: export/render jobs via existing job queue with idempotency key, STOP check, budget guard, retry/DLQ.
- Finance: royalty imports mapped to existing finance/revenue read model (no external payouts).

## Constraint
No second queue/finance engine. No external provider/payment activation.

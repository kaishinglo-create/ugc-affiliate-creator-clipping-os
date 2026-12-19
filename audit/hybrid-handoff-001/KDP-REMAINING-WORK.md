# KDP REMAINING WORK

## P0
- Fix STOP-policy gap: local export tool must enforce STOP/explicit owner-local-test guard (direct script bypassed STOP in code path).
- Relational migration (prepared only) needs owner/DB authorization + RLS/FORCE RLS + rollback + test DB guard.

## P1
- Replace OperationalPolicy JSON state with relational tables after authorized migration.
- Add AuditEvent emission for KDP mutations.
- Add job queue + idempotency + retry/DLQ + budget/rate limits for export/production jobs.
- Finance integration for royalties/revenue read model.
- Compliance engine: provenance/licensing/AI disclosure validation, rule versioning.
- Export validation: epubcheck/PDF preflight/print-grade layout/fonts.

## P2
- Full KDP UI workflows (manuscript editor, cover/layout/compliance screens with real data flows).
- R-KDP/MT-044/INT-05 controller mapping decision.
- E2E fixture flow and acceptance package.

## Not authorized
- DB migration apply, live KDP publishing, external providers, payments, deploys.

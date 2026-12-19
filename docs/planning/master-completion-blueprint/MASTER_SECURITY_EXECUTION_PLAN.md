# Master Security Execution Plan

Generated: 2026-12-09T20:46:23.479730+01:00

## P0
- MG-P0-001 STOP/kill-switch full side-effect no-dispatch matrix (all callers, races, restart, stale state, DB unavailable).
- MG-P0-002 Media/clipping rights/path containment/quality/contract safety on current branch.
- MG-P0-003 Re-proof historical F-01..F-10 + auth/RLS/secret hygiene.

## Priority corrections (binding for planning)
- AUDIT-C-001 (P0 queue/idempotency/lease safety) must not be hidden in P1-only gate bulk; tracked as P0/P1 split (security/runtime integrity vs general gate rerun).
- AUDIT-C-002/AUDIT-C-006/AUDIT-B-007 contain security-critical subparts (lease race/STOP scheduler bypass/contract+RBAC bypass risk) and must be split into security vs contract vs test tasks.
- AUDIT-A-010 is audit/logging integrity, not responsive/mobile.

## Rules
- No fix without evidence-first failing/unknown verification.
- Fail closed on unknown STOP state, missing workspace scope, invalid rights/path, missing credentials.

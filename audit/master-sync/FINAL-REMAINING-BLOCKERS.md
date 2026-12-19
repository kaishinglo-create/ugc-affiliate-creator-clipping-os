# FINAL REMAINING BLOCKERS (SYNC-012)

1. **Browser-gateway STOP tests failing (P0)** — reproduced locally; StopGateError thrown correctly but test harness shows unhandled rejections/failures (eager promise creation pattern). CI logs 50453188793/50452893137 not fetched. No code fix applied without evidence.
2. **No node_modules in integration worktree** — symlink to orchestrator used for local run (same lockfile). `npm ci`/install not authorized.
3. **Typecheck/build/full regression/Owner Cockpit Acceptance not run** — dependency/runtime/RAM constraints; not faked.
4. **28 Cell-A file disposition matrix** — 011 merge reconciled backend; full per-file SHA256/3-way matrix not generated this pass.
5. **Smart Setup / HyperFrames targeted verification** — not run.
6. **O1/O2 DB execution path (MediaReservation migration / AuditEvent grants)** — blocked.
7. **RB-08 2TB device** — not present.
8. **T-PROD/RB-09** — owner gate.
9. **MASTER-11/12** — unchanged.

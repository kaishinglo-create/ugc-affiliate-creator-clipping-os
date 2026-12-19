---
name: stop-approval-verification
description: Verifiziert STOP/Kill-Switch, Approval-Gates, Dispatch-Prevention, Cancellation, Fail-Closed.
---

# stop-approval-verification

- Prüfe Aufrufer vor Side-Effects (dispatch, media, publish, automation, retries/recovery). Siehe `src/stop-gate.ts` und Tests `tests/stop-*`, `tests/*stop*`.
- Race/Concurrency-Fälle beachten (concurrent workers, stale approval). Keine neuen Bypässe.
- Bei Unklarheit: Verhalten als blockierend/fail-closed dokumentieren, nicht „wahrscheinlich ok“.

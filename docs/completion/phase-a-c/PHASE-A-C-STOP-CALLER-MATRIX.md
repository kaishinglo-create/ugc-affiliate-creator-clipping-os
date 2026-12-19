# Phase A–C STOP Caller Matrix (living)

Generated: 2026-12-09 (local, evidence-based). Status: IN_PROGRESS (P0 browser gateway fixed; full matrix not complete).

## P0 root cause (B-008 / C-003 / C-007)

- **Observed failure (before fix):** `tests/browser-gateway-stop.test.ts` “suspends sessions and blocks side effects when STOP becomes active” expected reject on `click/navigate` under active STOP, but gateway returned `{ ok: true }`.
- **Root cause:** Actual side-effect bypass in `src/browser-gateway.ts` — no STOP gate (`stopGateActive`/`assertStopClear`) before dispatching browser runtime actions (navigate/click/type/etc.), including human-driven controller actions. Not UI-only; not a test-contract-only issue.
- **Fix (implemented):** Added fail-closed `assertStopClear(...)` before and immediately before runtime dispatch in side-effecting browser-gateway methods (`createSession`, `navigate`, `back/forward/reload`, `tabs` runtime refresh, `newTab/closeTab`, `read/click/type/screenshot/wait/download`, `requestControl/approveControl`). Containment actions `releaseControl`, `takeover`, `closeSession` remain allowed during STOP (safety/containment; no external site side effect) — documented decision.
- **Evidence after fix:** `tests/browser-gateway-stop.test.ts` PASS (now also spies to prove no runtime click/navigate/type/screenshot/createSession dispatch while STOP active). `tests/stop-gate.test.ts` PASS 7/7, `tests/stop-gate-failclosed.test.ts` PASS 1/1, `tests/browser-gateway.test.ts` PASS, `owner-cockpit-stop-consistency` PASS. `tsc --noEmit` EXIT 0.

## Caller matrix (current evidence)

| Path | Caller / boundary | AuthZ/workspace | STOP check | Execution boundary | Result on STOP | Audit/evidence | Status |
|---|---|---|---|---|---|---|---|
| Browser runtime actions | `src/browser-gateway.ts` (`createSession/navigate/back/forward/reload/tabs/newTab/closeTab/read/click/type/screenshot/wait/download`) | workspace-scoped session lookup + controller assertion + agent permission checks | `assertStopClear('browser.*')` before and before runtime dispatch (fail-closed) | `this.runtime.*` adapter call | throws `STOP_ACTIVE` (StopGateError) before dispatch | `tests/browser-gateway-stop.test.ts` PASS with dispatch spies | VERIFIED (targeted) |
| Browser control request/approve | `src/browser-gateway.ts` request/approve | workspace + agent validation + pending request check | `assertStopClear` | state transition / audit | throws `STOP_ACTIVE` | code inspection | IMPLEMENTED_UNVERIFIED |
| Browser release/takeover/close | `src/browser-gateway.ts` | workspace/session ownership | intentionally allowed (containment) | local session state/runtime close | allowed | code inspection; needs explicit test | IMPLEMENTED_UNVERIFIED (decision) |
| Job claim/dispatch | `src/jobs.ts` | workspace tx / RLS | `stopGateActive()` checked before claim | claim/update job row | no claim / blocked | code inspection; jobs tests not rerun this pass | IMPLEMENTED_UNVERIFIED |
| Workflow execution | `src/workflows.ts` / engine/index paths | workspace + approval/kill-switch checks | uses stop/kill-switch gates (needs line-level matrix) | step execution / job completion | blocked/cancelled per path | code inspection | IMPLEMENTED_UNVERIFIED |
| Orchestration runtime | `src/orchestration.ts` | workspace + role/approval | `stopGateActive`/assert checks present | agent/task dispatch | blocked | code inspection | IMPLEMENTED_UNVERIFIED |
| Engine autonomy tick | `src/engine.ts` | workspace/system context | `stopGateActive()` checks | enqueue/execute work | skips/blocks | code inspection | IMPLEMENTED_UNVERIFIED |
| Publishing side effects | `src/publishing.ts` | workspace/auth/approval/credentials | `stopGateActive()` present (line ~10/1480) | adapter publish call boundary | blocked | code inspection; tests not rerun | IMPLEMENTED_UNVERIFIED |
| Media download/ingest external | `src/media-download.ts` | workspace/auth | `stopGateActive()` present | download/fetch boundary | blocked | code inspection | IMPLEMENTED_UNVERIFIED |
| Discovery external | `src/discovery.ts` | workspace/auth | `stopGateActive()` present | external discovery call | blocked | code inspection | IMPLEMENTED_UNVERIFIED |
| AI/provider calls | `src/ai/provider.ts`, `src/ai/gateway.ts`, `src/ollama.ts` | workspace/budget/config | `assertStopClear`/`stopGateActive` present | provider request | blocked | code inspection | IMPLEMENTED_UNVERIFIED |
| Recovery/improvement/decision replay | `src/recovery-engine.ts`, `src/improvement-engine.ts`, `src/decision-replay.ts` | workspace | stop checks present | recovery/analysis actions | blocked/limited | code inspection | IMPLEMENTED_UNVERIFIED |
| Manual agent tasks / K4 governance | `src/manual-agent-tasks.ts`, `src/k4-governance.ts` | workspace/role | `assertStopClear` present | task/governance action | blocked | code inspection | IMPLEMENTED_UNVERIFIED |
| Phase G pipeline | `src/phase-g-pipeline.ts` | workspace | `stopGateActive()` present | pipeline step | skipped/blocked | code inspection | IMPLEMENTED_UNVERIFIED |
| Account refresh scheduler | `src/account-refresh-scheduler.ts` | workspace | `stopGateActive()` present | refresh job | blocked | code inspection | IMPLEMENTED_UNVERIFIED |

## Still required for P0 closure
- Prove no runtime dispatch for every browser action type (navigate/back/forward/reload/tabs/newTab/closeTab/read/click/type/screenshot/wait/download) with spies.
- Prove STOP unknown/FS error/EACCES/EPERM semantics at gateway call sites (gateway relies on `assertStopClear` fail-closed; add targeted tests).
- Prove worker/scheduler/publishing/media/discovery/provider paths do not dispatch under STOP using local test adapters/spies (no real external calls).
- Verify restart/stale-cache behavior: STOP file absence/presence read at call time (stop-gate already does); ensure no cached allow in gateway (gateway has no cache).
- Map index.ts browser routes to gateway methods and confirm no route bypasses gateway.

## 2026-12-09 execution evidence (targeted)
- Browser gateway route/MCP contract hardened: `src/index.ts` maps browser STOP to 409 (`STOP_ACTIVE`) and MCP tool errors to 409/404/403/400 by class; control request/approve routes pre-check STOP before agent validation/ownership transfer.
- Tests PASS:
  - `tests/browser-gateway-stop.test.ts` (5 tests): side-effect action matrix under STOP with runtime dispatch spies (no dispatch), EACCES fail-closed, containment allowed under STOP (release/takeover/close) + workspace isolation, control handoff blocked under STOP (request/approve) with no state change.
  - `tests/browser-gateway-stop-routes.test.ts` (1): HTTP navigate/read 409 STOP, MCP navigate/open 409 STOP, control request/approve 409 STOP, close containment 200 under STOP.
  - `tests/browser-gateway-control-isolation.test.ts` (2): foreign-workspace control actions return 404/no leak (request/approve/release/takeover), unknown agent 404.
  - `tests/stop-no-dispatch-families.test.ts` (5): media-download no DNS/fetch under STOP; Ollama provider no network fetch under STOP; AI gateway reserveRequest blocked under STOP; stopGateStatus fail-closed on EACCES; ENOENT treated as clear.
- Still NOT proven (remaining P0): publishing job execution/upload path no-network-under-STOP; discovery MCP/CLI spawn no-dispatch; phase-g ffmpeg/export no-dispatch spy; account-refresh provider call no-dispatch (existing tests cover stop/kill/budget but not STOP-active provider spy in same harness); manual-agent-tasks tx no-dispatch; K4 governance deny + no downstream dispatch; recovery/improvement/decision-replay side effects; jobs/engine/orchestration/workflow/scheduler race windows (STOP between claim/lease/approval/dispatch); restart/stale-cache/DB-unavailable matrix across families.

# MT-001 — STOP Caller Matrix Audit (Zelle B, READ-ONLY)

- Task-ID: MT-001 (PARTIAL; deps MT-002 + MT-004)
- Rolle: Zelle B (MECE-Team), Parent build-agents. Kein Code-/Test-/Controller-Edit. Einziger Write: diese Datei.
- Datum: 2026-12-10. Branch `feature/dashboard-pixel-perfect-reference` @ `5e8f8a4`, dirty WIP erhalten (unangetastet).
- Geprüft gegen: `docs/completion/master-a-t/evidence/MT-001-stop-caller-matrix.md` (67 Zeilen, STATIC_EVIDENCE_ONLY 2026-12-09) vs. aktueller Code (grep/read, alle Zeilen unten = heutiger Stand).
- Controller (read-only): MT-001 `PARTIAL`, MT-002 `IMPLEMENTED_UNVERIFIED`, MT-004 `VERIFIED_PASS` (Stand dieser Prüfung).

## Status

**READY_FOR_VERIFIED_PASS_AFTER_MT002** — konditional darauf, dass (a) Zelle A/Parent MT-002 auf `VERIFIED_PASS` hebt und (b) Parent die unten in §5 präzise gelisteten Matrix-Zeilen aktualisiert und die Residual-Findings F1–F7 als dokumentierte Restrisiken/Follow-ups in der Evidence führt. Wörtlich-universale Lesart ("jede Library-Funktion blockt unter STOP") wäre dagegen PARTIAL wegen F1/F2/F3 — diese Lesart wird hiermit explizit NICHT behauptet.

## 1. Verifizierte Surfaces (Surface -> aktuelle Datei:Zeile -> Urteil)

| Surface | Aktuell | Urteil |
|---|---|---|
| Stop-Gate selbst | `src/stop-gate.ts:49` Status, `:62` Active, `:76` assert, `:83` blocks; fail-closed `:57-58` (`STOP_CHECK_FAILED`), ENOENT=false `:43` | ok (Matrix korrekt); Runtime heute bewiesen (§2) |
| Job-Claim | `src/jobs.ts:247` `claimDueJobs` Entry `:250`, in-Tx `:269`; `claimJobById:967` Entry `:976`, in-Tx `:1000`; `claimJob:242` delegiert | ok |
| `runSchedulerOnce` | `src/jobs.ts:803` — **KEIN Entry-STOP-Check** (verifiziert); Schutz via `claimDueJobs:825` (->250/269) + Kill `:820-824`; `recoverExpiredJobs:819` läuft vorher (Settlement) | **STALE in Matrix**: `~976/~1000` sind `claimJobById`-intern, nicht `runSchedulerOnce` |
| Job-Transitions/Settlement | keine direkten STOP-Checks (by design; Kommentar `src/jobs.ts:248-249`: Settlement/Heartbeat/Cancel bleiben verfügbar) | ok (Partial/indirect korrekt) |
| Engine-Tick | `src/engine.ts:263`; Entry `:275`, Per-Workspace-Re-Check `:322`, Resume-Gate `:366` | ok (Matrix `~275,322,366` exakt) |
| Engine Start/Stop/Status | `:559/:576/:637`; Start dispositioniert nur Timer->Tick (`:588`), Tick gated | ok |
| `resumeStaleOrchestrations` | `src/engine.ts:432` kein interner STOP; Caller-Gate `:366` + `runOrchestration:575` | NEU (Matrix-Zusatz nötig; Direkt-Residual F7) |
| Orchestration | `processOrchestrationJob:411` Check `:433`; `runOrchestration:570` Entry `:575`; Drive-Loop `:629`; Approve `decideOrchestrationTaskApproval:781` Check `:787`. **`createOrchestrationRun:248` OHNE STOP** (DB-Create queued) | teil-stale: Matrix-Row zu "create" überzogen -> splitten |
| Discovery Execute | `executeDiscovery:274`; Reserve-Check `:318`, `permitted()`-Re-Check `:345` | ok |
| Discovery Enqueue | `enqueueDiscovery:178` + `enqueueDueDiscoverySchedules:243` **ohne internen STOP**; Due-Pfad via Engine `:322` gated; Route `POST /api/discovery/searches` `src/index.ts:2882-2889` ohne STOP | **STALE**: Matrix vermengt Enqueue/Execute -> splitten (F4) |
| Publishing Process | `processPublishingJob:1320` Check `:1341`; Preflight-Re-Check `:1487` (Matrix `~1480`) | ok, Zeile präzisieren (`1487`) |
| Publishing Enqueue | `enqueuePublishingJob:725` + `enqueueDuePublishingSchedules:1073` (nur Kill `:1082`) **ohne STOP**; Route `POST /api/publishing/jobs` `src/index.ts:2517` ohne STOP; Adapter-Dispatch erst in Process/Preflight | splitten (F4) |
| Phase-G | Helper `assertStop:72-73`; `runPhaseGPipeline:76` Stufen `:82,87,99,115,127,130`; `executePhaseGPipelineJob:150` Check `:170` (Matrix `~160` stale). `enqueuePhaseGPipeline:39` ohne Lib-STOP; Route `src/index.ts:4053-4054` gated | ok mit Zeilen-Korrektur |
| Browser-Gateway | `src/browser-gateway.ts` `assertStopClear` u.a. `:384,405,408,412,489,504,553,559,569,573,580,584,591,595,602,606,617,628,633,645,649,660,663,668,672,679,683,690,693,698,702,707,712`; Routen `src/index.ts:4614,4631`, MCP `:4795-4796` | ok; Matrix-vage Aussage durch exakte Liste ersetzen |
| Account-Refresh | `refreshStopped:8-9`; Entry `:15`, Loop `:17`, Pre-Provider `:39` (Kill in Tx `:21,39`) | **STALE Zeilen** (Matrix `~9,20,23,45` -> `8/15/17/39`) |
| Recovery | `recoveryStopped:79-91`; `executeRecovery:194` Check `:234`; `dispatchRecoveryWindow:268` `:269`; `rollbackRecovery:319` `:320`. **`planRecovery:94` + `approveRecovery:128` ohne STOP** (DB-only, Execute gated) | Zeilen stale (`~91-105`); Split nötig (F6) |
| Improvement | `refreshImprovements:22`, `assertStopClear:27` | ok exakt |
| Decision-Replay | `replayOrchestrationDecision:91` nur Kill `:99`; `simulateDecision:133` nur Kill `:146`; `stopGateActive()` nur als Report-Feld `:172` (`policy.stopActive`) — **kein blockierendes Gate**; beide persistieren DB-Zeilen | Matrix-Gap bestätigt (F3) |
| Coding-Agent | **0 STOP-Treffer in gesamter Datei.** `createSandbox:35` (git worktree add `:49`), `runSandboxTests:96` (exec `:113`), `destroySandbox:158` (git remove --force `:167`), `proposePatch:64`/`reviewSandbox:133` DB-only. `sandboxEnabled:24` default-off; in `src/` einziger Caller `sandboxCapabilities` (`src/index.ts:4214`, GET `/api/system/sandbox`); Create/Run/Destroy nur aus Tests (`tests/phase-i.test.ts`) | **FEHLENDER GUARD, dormant** (F1) |
| Incident-Monitor | 0 Treffer; `recordIncident:111`/`resolveIncident:175` DB-only, keine Remediation-Dispatch | ok |
| MCP/Provider (Matrix-Row STALE) | `src/ai/provider.ts` asserts `:79,87,169,222,283,328`; `src/ai/gateway.ts:64` `reserveRequest`; `src/ollama.ts:24` delegiert an `provider.chat:33` (kein eigener Connect, `StopGateError`-Mapping `:40`); `src/mcp-client.ts` 0 Treffer (Caller Discovery gated `:318/:345`) | Row komplett ersetzen |
| HTTP-Routen (Index) | Media-Guards `src/index.ts:3441,3536,3906,3922,3943,3958,4008,4054`; Browser `:4614,4631`; STOP-Mapping `:4390-4402` | **STALE** (Matrix `~3494`); Route-Konsistenz weiter offen (MT-006/B17) |
| **NEU: k4-governance** | `src/k4-governance.ts` `assertAutonomousAction:28`: in-Tx assert `:46`, `recoveryStopped:50`, Re-Check `:98`; `governanceStatus:123` `:134`; Route `src/index.ts:4238` | NEU, guarded; Runtime heute via stop-gate.test (K4-Case) |
| **NEU: manual-agent-tasks** | `src/manual-agent-tasks.ts` `executeManualAgentTask:25`: assert `:32` (in Claim-Tx) + `:74` (vor Execution) | NEU, guarded (static) |
| **NEU: Media-Helfer** | `src/media-composition.ts` `assertMediaStop:15-16` (Usages `:35,40,51,56,82,88`); `src/media-release.ts:10-11` (Usages `:34,70`); `src/media-download.ts:238` (`downloadUrlSource:236`) | NEU, guarded (static; Phase-G gated zusätzlich) |
| **NEU: Workflows (fehlte in Matrix)** | `src/workflows.ts` `executeRun:52` nur Kill (`:57,71`), kein STOP; `ACTION_REGISTRY:8` nur `echo`/`delay`. Engine-Pfad via Claim gated; **Direkt-Route `POST /api/workflows/:id/run` `src/index.ts:504-511` synchron ohne STOP-Check** (nur Workspace-Auth) | NEU/FEHLEND (F2) |

## 2. Ausgeführte Pflicht-Tests (exakt, Exit Codes)

Browser-Dateiliste zuerst ermittelt: `ls -1 tests/browser-gateway-stop*.test.ts` -> `tests/browser-gateway-stop-routes.test.ts`, `tests/browser-gateway-stop.test.ts`. (In der Matrix referenzierte `tests/browser-gateway-stop-final.test.ts` existiert NICHT.)

Lauf 1:
```
node node_modules/vitest/vitest.mjs run tests/stop-gate.test.ts tests/stop-gate-failclosed.test.ts
EXIT_CODE=0
Test Files 2 passed (2); Tests 8 passed (8); Duration 14.80s
```
Aufschlüsselung (statisch gezählte `it`, = Gesamt 8): `stop-gate.test.ts` 7 (fail-closed/call-time; Claims+Engine bei Settlement; K4-Deny; STOP-Flag unverändert; Phase-G-Leased-Skip; Recovery-ohne-Window; Account-Refresh-Stopped), `stop-gate-failclosed.test.ts` 1 (EACCES -> `STOP_CHECK_FAILED`).

Lauf 2:
```
node node_modules/vitest/vitest.mjs run tests/browser-gateway-stop.test.ts tests/browser-gateway-stop-routes.test.ts
EXIT_CODE=0
Test Files 2 passed (2); Tests 6 passed (6); Duration 24.95s
```
Aufschlüsselung (= Gesamt 6): `browser-gateway-stop.test.ts` 5 (Side-Effect-Actions blockiert/kein Runtime-Dispatch; Control-Handoff blockiert; **Containment erlaubt** (release/takeover/close) bei Workspace-Isolation; EACCES fail-closed; Agent-Actions blockiert->nach Clear erlaubt), `browser-gateway-stop-routes.test.ts` 1 (409 `STOP_ACTIVE` für Side-Effect-Routen + MCP).

NICHT von Zelle B gefahren: `tests/stop-no-dispatch-families.test.ts` — läuft parallel in Zelle A, Parent konsolidiert. Keine weiteren Tests gefahren.

## 3. Containment unter STOP (dokumentiert, teils runtime-bewiesen)

- Browser: **Containment-Actions (close/release/takeover) bleiben unter STOP erlaubt**, Side-Effect-Actions (navigate/click/type/download/control) blockiert — runtime-bewiesen Lauf 2.
- Queue: Settlement-Pfade (fail/cancel/heartbeat/transition) bleiben verfügbar, nur neue Claims blockiert (`src/jobs.ts:248-250`) — runtime-bewiesen Lauf 1.
- Engine: Entry-STOP (`:275`) gibt stopped-Summary zurück und überspringt auch Crash-Recovery; wird STOP mid-tick pro Workspace gesetzt, lief Recovery dieses Workspaces (`:312,317`) bereits vor dem Re-Check `:322` — Nuance für Parent-Evidence.
- Recovery: Execute/Dispatch/Rollback unter STOP verweigert (`:234,269,320`) — Verweigerung statt Containment-Ausführung; Rollback-Blockade unter STOP als bewusste Semantik dokumentieren.

## 4. Findings (keine Fixes — READ-ONLY)

- F1 (dormant, Library): `src/coding-agent.ts` ohne jeden STOP-Guard; `createSandbox`/`runSandboxTests`/`destroySandbox` führen git/exec aus. Aktuell nicht HTTP-/Engine-erreichbar (nur `sandboxCapabilities` in `src/index.ts:4214`; Sandbox default-off). Vor jeder Freischaltung Gate + Test nötig.
- F2 (niedrig heute): Workflows synchroner Direktpfad ohne STOP (`src/workflows.ts:52` nur Kill; Route `src/index.ts:504-511`); Aktionen aktuell nur `echo`/`delay` (`ACTION_REGISTRY:8`), aber DB-Step-Writes unter STOP + Registry erweiterbar. Engine-Pfad zusätzlich TOCTOU: STOP-Flip nach Claim wird in `executeRun` nicht erneut geprüft.
- F3 (DB-only): Decision-Replay schreibt unter STOP weiter (nur Kill blockt; STOP wird nur reportet `:172`). Kein externer Dispatch.
- F4 (Enqueue != Dispatch): Discovery-/Publishing-/Phase-G-Enqueue + `createOrchestrationRun` ohne Lib-STOP (Routen teils ohne STOP). Externer Dispatch bleibt an Claim/Execute/Preflight gated; Risiko = Job queued unter STOP und läuft nach Clear (Publishing re-gated Approval beim Process; Discovery re-checkt Reserve/Permitted). Schedule-Fortschreibung bei Direkt-Enqueue beachten.
- F5 (Divergenz, niedrig): `recoveryStopped()` Legacy-Branch (`src/recovery-engine.ts:83-90`, nur wenn `UGC_STOP_FILE` leer + `PHASE_K_RECOVERY_STOP_FILE` gesetzt) nutzt `existsSync` statt fail-closed `statSync` wie `src/stop-gate.ts:37-58` — EACCES-Fall dort potenziell nicht fail-closed.
- F6 (DB-only): `planRecovery`/`approveRecovery` ohne STOP; nur Execute (`:234`) gated.
- F7 (Caller-Gate): `resumeStaleOrchestrations` (`src/engine.ts:432`) + `kickOrchestration` (`:391`) ohne internen STOP; Schutz nur über Caller (`:366`) bzw. `runOrchestration:575`.

## 5. Empfohlene Evidence-Updates für Parent (in `MT-001-stop-caller-matrix.md`)

1. Header: Runtime-Abschnitt mit Datum + beiden Läufen aus §2 (Kommandos, Exit 0, 8/8 + 6/6)ergänzen; Status von `STATIC_EVIDENCE_ONLY` auf "static + partial runtime (Zelle B)" heben, `stop-no-dispatch-families` als "parallel Zelle A, Parent konsolidiert" führen.
2. Test-Referenzliste: `browser-gateway-stop-final.test.ts` streichen (existiert nicht); nur die zwei realen Browser-Dateien nennen.
3. Zeilen-Korrekturen: Scheduler-Row (`803` kein Entry-Check, Schutz `:825->250/269`); Account-Refresh (`8/15/17/39`); Recovery-Helper (`79-91`, Checks `234/269/320`); Phase-G (`170`, Helper `73`, Stufen-Liste); Publishing (`1341` + `1487`); Index (`3441...4054`, `4614/4631`, `4390-4402` statt `~3494`).
4. Rows splitten: Orchestration (Create `:248` ohne Guard vs. `:433/575/629/787`), Discovery (Enqueue `:178/:243` vs. Execute `:318/:345`), Publishing (Enqueue `:725/:1073` vs. Process `:1341/:1487`), Recovery (Plan/Approve ohne Guard vs. Execute).
5. Decision-Replay-Row auf "kein blockierendes STOP-Gate, nur Report `:172`" aktualisieren; Coding-Agent-Row auf "0 Treffer verifiziert, dormant" aktualisieren.
6. Provider-Row ersetzen (ai/provider + ai/gateway asserts; ollama delegiert; mcp-client caller-gated).
7. Neue Rows: k4-governance, manual-agent-tasks, media-composition/download/release, workflows (inkl. Direkt-Route `index.ts:504-511`).
8. Residuals F1–F7 + Containment-Semantik (§3) als offene Restrisiken/Follow-ups führen; keine VERIFIED_PASS-Aussage für F1/F2 vor separater Behandlung.

## 6. Urteil / offene Runtime-Lücken

- "Matrix aktuell" nach §5-Updates: JA (alle Surfaces mit heutiger Datei:Zeile abgedeckt inkl. neuer Rows).
- "Runtime bewiesen" heute durch Zelle B: Stop-Gate inkl. EACCES-Fail-closed, Job-Claim/Engine-Block mit Settlement, K4, Phase-G-Leased-Skip, Recovery-Execute, Account-Refresh (via `stop-gate.test.ts`); Browser-Side-Effects blockiert + Containment erlaubt + EACCES (Browser-Lauf).
- Explizit offen: Per-Family-Dispatch-Spuren (Publishing-Adapter, Discovery-MCP, Provider, Media) = MT-002/Zelle A ("parallel Zelle A, Parent konsolidiert", von Zelle B nicht gefahren); Runtime-Beweise für F1 (Coding-Agent), F2 (Workflows), F3 (Replay), F7 fehlen; TOCTOU-Mid-Handler nur statisch (Orchestration-Loop `:629`, Discovery `permitted():345`) — MT-002-Scope.

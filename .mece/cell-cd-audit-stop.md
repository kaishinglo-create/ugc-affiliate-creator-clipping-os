# MECE-CD-B — STOP/Security Static Audit (dirty diffs)

- **Task-ID:** MECE-CD-B (stop-safety-reviewer, Zelle B)
- **Scope (read-only):** `src/stop-gate.ts`, `src/index.ts` (STOP/Auth/Dispatch-relevante Hunks), `src/browser-gateway.ts`, `src/publishing.ts`, `src/media-composition.ts`, `src/media-release.ts`, `src/phase-g-pipeline.ts` + angefragte STOP-Tests (nur gelesen)
- **Nicht gemacht (Grenzen):** keine Datei außer diesem Report geschrieben; kein Fix; keine Tests ausgeführt; kein Commit/Push/Deploy; keine destruktive Git-Aktion; keine Secrets ausgegeben; keine Live-/Prod-Aktion; keine DB-Schreiboperation.
- **Repo-Kontext:** `/home/kaishinglo/ugc-affiliate-creator-clipping-os`, Branch `feature/dashboard-pixel-perfect-reference @5e8f8a4`, großer dirty WIP (`git status --short --branch` geprüft).

## 1) Geprüfte Dateien/Hunks (git diff)

Geprüfter Diff (read-only): `git diff --unified=5 -- src/stop-gate.ts src/index.ts src/browser-gateway.ts src/publishing.ts src/media-composition.ts src/media-release.ts src/phase-g-pipeline.ts` (vollständig gesichtet; Index-Hunks zusätzlich per `grep` auf STOP-Marker geprüft).

| Datei | Diff-Status | STOP-relevante Änderung |
|---|---|---|
| `src/stop-gate.ts` | M | `existsSync` -> `stopPathExists` (statSync, fail-closed bei nicht-ENOENT). Neuer Export `stopPathExists`. |
| `src/browser-gateway.ts` | M | `assertStopClear` in allen side-effect/actions (create/navigate/back/forward/reload/tabs/activate/newTab/closeTab/read/click/type/screenshot/wait/download + control.request/approve). Containment (close/release/takeover) explizit OHNE STOP, mit Kommentar. |
| `src/index.ts` | M | STOP-Guards auf Media-Dispatch-Routen (`/api/media/jobs`, `/api/media/sources/:id/download`, `/api/media/thumbnail`, `/api/media/subtitles/vtt`, `/api/media/clip-candidates/auto`, `/api/media/releases/:id/export`, `/api/phase-g/pipeline`). Browser: `replyForBrowserError`/`isStopGateError` mappt `StopGateError` -> 409; route-level `assertStopClear` für control/request+approve; MCP-Handler fängt STOP -> 409 JSON-RPC. Keine neuen Routen hinzugefügt/entfernt (`git diff | grep "^+/-app.(post|put|patch|delete)"` leer). |
| `src/publishing.ts` | M | In `processPublishingJob` vor Gate/Side-Effect: kill-switch + `stopGateActive()` -> final FAIL `KILL_SWITCH_ACTIVE`/`STOP_ACTIVE` (409). (Bestehender späterer STOP-Check bei ~1487 bleibt vorhanden.) |
| `src/media-composition.ts` | M | `assertMediaStop` (stopGateActive->409) am Einstieg + unmittelbar vor ffmpeg/write in `generateThumbnail`, `createVtt`, `autoRankClips`. |
| `src/media-release.ts` | M | `assertMediaStop` am Einstieg von `requestClipRelease` und `assertClipReleased`; `rightsStatus` aus Caller ignoriert, stattdessen gespeicherter `source.rightsStatus` verwendet (Härtung). |
| `src/phase-g-pipeline.ts` | M | `assertStop(stage)` vor probe/analysis/export/thumbnail/register/quality in `runPhaseGPipeline`. |

## 2) Grep-Audit (read-only)

Kommandos (Exit Code je 0, außer wo notiert):
- `grep -rn "assertStopClear|stopGateActive|stopBlocks|stopGateStatus|StopGateError" src/` → 123 Treffer (alle realen STOP-Symbole; kein `assertNotStopped`-Symbol im Code).
- `grep -rn "assertStopClear|stopGateActive|stopBlocks|stopGateStatus|StopGateError" src/ | sort` → zeigt Nutzung in `src/stop-gate.ts`, `src/browser-gateway.ts`, `src/index.ts`, `src/publishing.ts`, `src/media-composition.ts`, `src/media-release.ts`, `src/phase-g-pipeline.ts`, `src/media-download.ts`, `src/jobs.ts`, `src/orchestration.ts`, `src/engine.ts`, `src/discovery.ts`, `src/ai/provider.ts`, `src/ai/gateway.ts`, `src/decision-replay.ts`, `src/recovery-engine.ts`, `src/account-refresh-scheduler.ts`, `src/improvement-engine.ts`, `src/k4-governance.ts`, `src/manual-agent-tasks.ts`, `src/ollama.ts`.
- `grep -n "app.post|app.put|app.patch|app.delete" src/index.ts | wc -l` → 159 Mutations-Routen gesamt.
- `git diff --unified=2 -- src/index.ts | grep "^+.*app.(post|put|patch|delete)"` → **kein Treffer** (keine neue Route/Familie im Diff).
- `git diff --unified=2 -- src/index.ts | grep "^-.*app.(post|put|patch|delete)"` → **kein Treffer**.
- `grep -n "stopGateActive|STOP_ACTIVE|assertStopClear|isKillSwitchActive" src/jobs.ts src/orchestration.ts src/publishing.ts src/media-download.ts` → bestehende Guards vorhanden (jobs claim/claimById/dispatch: 250/269/820/976/988/1000; orchestration: 433/575/629/787; publishing: 1341/1487; media-download: 238).

Einordnung "neue Routen/Familien ohne STOP-Guard": Im diff wurden **keine** neuen Routen hinzugefügt. Die geänderten side-effect-Routen (Media enqueue/download/thumbnail/vtt/auto/export/pipeline, Browser control request/approve, Browser-MCP Fehlerpfad) erhielten STOP-Guards. S. aber Befund F-001 für eine bestehende Route.

## 3) Befunde je Datei

### `src/stop-gate.ts`
- **Klassifikation:** `NO_WEAKENING_FOUND_STATIC`
- **Beleg (Diff):** `src/stop-gate.ts` ca. Z. 8-88: `stopPathExists` nutzt `statSync`; `ENOENT => false`, jeder andere Fehler (`EACCES` etc.) wird geworfen; `stopGateStatus()` fängt und liefert `{active:true, reason:'STOP_CHECK_FAILED'}`. Damit wird das frühere `existsSync`-Verhalten (kann bei Permission-Fehler fail-open wirken) durch fail-closed ersetzt.
- **Risiko:** keines aus diesem Diff erkennbar. Härter als vorher.

### `src/browser-gateway.ts`
- **Klassifikation:** `NO_WEAKENING_FOUND_STATIC`
- **Beleg (Diff):** `src/browser-gateway.ts` Z. ~384/405/408/412 (`createSession`), 489 (`requestControl`), 504 (`approveControl`), 553/559 (`navigate`), 569/573 (`back`), 580/584 (`forward`), 591/595 (`reload`), 602/606 (`tabs`), 617 (`activateTab`), 628/633 (`newTab`), 645/649 (`closeTab`), 660/663 (`read`), 668/672 (`click`), 679/683 (`type`), 690/693 (`screenshot`), 698/702 (`wait`), 707/712 (`download`) — jeweils `assertStopClear(...)` vor Dispatch/Runtime-Seiteneffekt (teilweise doppelt: vor und nach URL/Runtime-Auflösung, was TOCTOU verkleinert).
- **Containment bewusst erlaubt:** `closeSession` Z. ~444 Kommentar "Close is containment/cleanup; allowed during STOP."; `releaseControl` Z. ~518 "containment action; allowed during STOP..."; `takeover` Z. ~535 "Human takeover is a safety action; allowed during STOP." Keine Runtime-Dispatch-Seiteneffekte außer best-effort close/State+Audit; entspricht STOP-Sicherheitsabsicht.
- **Risiko:** gering. Kein neuer Bypass erkennbar.

### `src/index.ts`
- **Klassifikation:** `NO_WEAKENING_FOUND_STATIC` für die geänderten Hunks; **1 bestehende Lücke** separat als F-001.
- **Beleg (Diff):** Media-Routen prüfen STOP vor Job-Enqueue/Download/Processing/Export/Pipeline (Z. ~3440-3442, 3905-3906, 3921-3922, 3942-3943, 3957-3958, 4007-4008, 4053-4054). `isStopGateError`/`replyForBrowserError` mappt STOP auf 409 (Z. ~4389-4413). Browser control/request+approve haben route-level `assertStopClear` (Z. ~4614, 4631). MCP fängt STOP und antwortet 409 JSON-RPC + Audit (Z. ~4794-4801). Keine Route-Neuzugänge im Diff.
- **Negativ geprüft:** keine Entfernung bestehender Guards sichtbar; Diff fügt nur Guards/Mappings hinzu.

#### F-001 (bestehender Pfad, nicht durch diesen Diff eingeführt)
- **Klassifikation:** `UNCLEAR_NEEDS_RUNTIME`
- **Datei/Beleg:** `src/index.ts` Z. 4438-4450 (`POST /api/browser/sessions`): Route ruft `validateBrowserUrl(initialUrl)` Z. 4444 auf, *bevor* `browserGateway.createSession(...)` Z. 4447 aufgerufen wird. `validateBrowserUrl` (`src/browser-gateway.ts` Z. 348-368) löst Hostnamen per DNS auf (`resolveHostAddresses`) und wirft bei privaten/blockierten Adressen. Der Gateway-`createSession` macht `assertStopClear('browser.createSession')` erst bei Z. 384/405 — damit wird der eigentliche Browser-Session-Dispatch bei STOP blockiert, aber die DNS-Auflösung/URL-Validierung läuft bereits vor dem STOP-Check.
- **Zusatz:** derselbe Route-Pfad fängt `StopGateError` nicht; ein STOP während `createSession` würde als ungefangener Fehler propagieren (wahrscheinlich 500 statt 409), während andere Browser-Routen via `replyForBrowserError` 409 liefern. Das ist ein Contract-/Beobachtbarkeits-Mangel, kein Dispatch-Bypass.
- **Warum nicht CONFIRMED_WEAKENING:** nicht im Diff neu eingeführt; der gefährliche Seiteneffekt (Runtime-Session/Navigation) bleibt durch Gateway-STOP blockiert. DNS-Egress ist aber ein realer Vor-STOP-Nebeneffekt.
- **Minimaler Fix-Vorschlag (NICHT angewendet, 1 Datei):** in `src/index.ts` POST `/api/browser/sessions`: vor `validateBrowserUrl`/`createSession` `try { assertStopClear('browser.createSession'); } catch (err) { return replyForBrowserError(reply, err); }` prüfen und den gesamten Body in try/catch mit `replyForBrowserError` kapseln; alternativ URL-Validierung im Route-Pfad erst nach explizitem STOP-Check. (Berührt dirty `src/index.ts` — nur nach Owner-Entscheidung.)

### `src/publishing.ts`
- **Klassifikation:** `NO_WEAKENING_FOUND_STATIC`
- **Beleg (Diff):** `src/publishing.ts` Z. ~1338-1345: nach Job-Lookup, vor `gateForJob`/Side-Effect, explizite Fail-closed-Checks: `isKillSwitchActive(...) -> KILL_SWITCH_ACTIVE 409` und `stopGateActive() -> STOP_ACTIVE 409`. Bestehender STOP-Check bei Z. ~1487 bleibt (grep bestätigt). Keine Entfernung.
- **Risiko:** kein Bypass im Diff erkennbar. Reihenfolge (kill-switch dann STOP vor gate/dispatch) ist korrekt.

### `src/media-composition.ts`
- **Klassifikation:** `NO_WEAKENING_FOUND_STATIC`
- **Beleg (Diff):** Z. ~33/39 (thumbnail, zusätzlich vor ffmpeg), Z. ~51/58 (vtt, zusätzlich vor write), Z. ~80/90 (autoRank, zusätzlich vor detectScenes). `assertMediaStop` wirft 409 `STOP_ACTIVE`.
- **Kleiner Rest-TOCTOU (nicht Schwächung):** zwischen "before_ffmpeg/before_detect_scenes" und tatsächlichem Prozessstart gibt es weiterhin ein kleines Fenster; aber es gibt jetzt *mehr* Checks als vorher. Kein neuer Pfad ohne Guard.

### `src/media-release.ts`
- **Klassifikation:** `NO_WEAKENING_FOUND_STATIC`
- **Beleg (Diff):** Z. ~32 (`requestClipRelease`) und Z. ~69 (`assertClipReleased`) prüfen STOP am Einstieg. Zusätzlich Härtung: `rightsStatus` wird nicht mehr vom Caller übernommen, sondern `source.rightsStatus` aus `assertMediaRights` (Z. ~38-46). Das schließt einen Rechte-Bypass, keine STOP-Schwächung.
- **Hinweis:** `evaluateClip`/ffprobe laufen nach dem Einstieg-Check (TOCTOU-Fenster möglich, aber kein fehlender Guard; Einstieg ist vorhanden).

### `src/phase-g-pipeline.ts`
- **Klassifikation:** `NO_WEAKENING_FOUND_STATIC`
- **Beleg (Diff):** Z. ~71-75 `assertStop`; Checks vor probe (83), analysis (89), export (99), thumbnail (109), register (126), quality (131). `executePhaseGPipelineJob` hat zusätzlich bestehenden STOP-Skip bei Z. 170 (grep).
- **Hinweis:** `exportVideo` (src/video/clipping.ts, keine STOP-Prüfung intern, grep) wird nach `phase_g.before_export` aufgerufen; kleines TOCTOU-Fenster bleibt, aber Guard ist direkt davor vorhanden.

## 4) Test-Abdeckung (nur gelesen, NICHT ausgeführt)

| Test | Relevanz zum Diff | Plausible Abdeckung | Lücke |
|---|---|---|---|
| `tests/stop-gate-failclosed.test.ts` | direkt `stop-gate.ts` | **Ja.** Prüft `stopPathExists` wirft bei EACCES und `stopGateStatus/Active/assertStopClear` => active/`STOP_CHECK_FAILED` (Z. 22-29). Deckt die Kernhärtung des Diffs. | Deckt nicht den Legacy-STOP_FILE/isolated-Pfad-Kombinationstest (anderer Test kann das abdecken). |
| `tests/media-route-stop-guards.test.ts` | direkt `src/index.ts` Media-Routen | **Ja, plausibel.** Enthält genau die geänderten Routen: `/api/media/sources/:id/download`, `/api/media/thumbnail`, `/api/media/subtitles/vtt`, `/api/media/clip-candidates/auto`, `/api/media/releases/:id/export`, `/api/phase-g/pipeline`, `/api/media/jobs` (Z. 46-52). | Keine Ausführung hier; behauptet keinen PASS. |
| `tests/browser-gateway-stop-routes.test.ts` | `src/index.ts` Browser-Routen | **Teilweise plausibel.** Deckt navigate/read/MCP navigate/MCP open/control request/control approve/close (Z. 45-72). | Deckt route-level nicht ab: back/forward/reload/tabs/new_tab/close_tab/activate/click/type/screenshot/wait/download. Route-Mapping für diese Pfade ist aber generisch über `replyForBrowserError` + Gateway-Guards; Gateway-Test deckt Methoden ab. |
| `tests/browser-gateway-stop.test.ts` | `src/browser-gateway.ts` | **Ja, plausibel.** Prüft side-effect Methoden blockiert unter STOP (navigate/back/forward/.../wait etc., spies erwarten 0 Dispatch), control-handoff blockiert, containment (release/takeover/close) erlaubt, fail-closed bei EACCES, clear->allow (Z. 27-177). | Kein HTTP-Routen-Mapping; Runtime-Schnittstelle ist Mock. |
| `tests/stop-no-dispatch-publishing-media-browser.test.ts` (vom Prompt genannt) | — | **Datei existiert nicht unter exakt diesem Namen.** Vorhanden sind `tests/stop-no-dispatch-families.test.ts` und `tests/stop-no-dispatch-p0-matrix.test.ts`. | Naming-Mismatch im Prompt; reale Coverage über die zwei vorhandenen Dateien prüfen. |
| `tests/stop-no-dispatch-families.test.ts` | media-download/jobs/AI/provider | **Ja, plausibel.** Deckt media-download reject vor DNS/fetch bei STOP, AI provider/gateway, jobs.claimDueJobs/claimJobById (Z. 22-85). | Deckt nicht browser-gateway/index neue Routen direkt. |
| `tests/stop-no-dispatch-p0-matrix.test.ts` | publishing/phase-g/discovery/account-refresh | **Ja, plausibel.** Deckt phase-g execute skip vor probe, publishing STOP active fail vor Live-Adapter-Dispatch, kill-switch fail vor Dispatch (Z. 27-140). | Mock-basiert; kein realer ffmpeg/Netz-Dispatch. |
| `tests/owner-cockpit-stop-consistency.test.ts` | UI/Owner-Cockpit STOP-Konsistenz | **Nur indirekt relevant.** Betrifft Cockpit-Statusdarstellung, nicht die hier geänderten Backend-Dispatch-Pfade. | Nicht als Nachweis für Media/Browser/Publishing-Dispatch-Safety verwendbar. |

## 5) Gesamtklassifikation / Risiken

- **CONFIRMED_WEAKENING:** keine.
- **NO_WEAKENING_FOUND_STATIC:** `src/stop-gate.ts`, `src/browser-gateway.ts`, `src/publishing.ts`, `src/media-composition.ts`, `src/media-release.ts`, `src/phase-g-pipeline.ts`, sowie die geänderten STOP-Hunks in `src/index.ts`.
- **UNCLEAR_NEEDS_RUNTIME:** F-001 (`src/index.ts` POST `/api/browser/sessions`, Z. 4438-4450) — DNS-Validierung vor STOP-Check + fehlendes 409-Mapping für StopGateError auf diesem Route-Pfad; kein Dispatch-Bypass, aber Vor-STOP-Egress/Contract-Mangel. Ebenfalls allgemein: kleine TOCTOU-Fenster zwischen STOP-Check und tatsächlichem ffmpeg/export/download-Prozessstart (durch Doppelchecks teils reduziert); Laufzeitnachweis fehlt (keine Tests ausgeführt).

## 6) Repair-Empfehlung (nur Vorschlag, NICHT angewendet)

Nur F-001 ist ein konkreter, belegbarer Mangel in **einer Datei** (`src/index.ts`):
- **Datei:** `src/index.ts`
- **Hunk/Ort:** `app.post('/api/browser/sessions', ...)` Z. 4438-4450.
- **Minimaler Fix:** STOP vor `validateBrowserUrl` prüfen und StopGateError als 409 über bestehenden `replyForBrowserError` zurückgeben; Route-Body in try/catch wie andere Browser-Routen.
- **Risiko des Fixes:** sehr klein, aber betrifft dirty WIP-Datei; kann Verhalten für STOP-aktive Create-Requests von 500 auf 409 ändern (gewünscht).
- **Anwendung:** NICHT durchgeführt (Grenze: kein Fix, dirty `src/index.ts`).

## 7) Evidence / gelesene Kommandos

| Kommando | Zweck | Exit |
|---|---|---:|
| `git status --short --branch | head -40` | Kontext/WIP bestätigen | 0 |
| `git diff --unified=5 -- src/stop-gate.ts src/index.ts src/browser-gateway.ts src/publishing.ts src/media-composition.ts src/media-release.ts src/phase-g-pipeline.ts` | Hauptdiff prüfen | 0 |
| `git diff --name-only -- ...` | geänderte Zieldateien bestätigen | 0 |
| `git diff --unified=5 -- src/browser-gateway.ts` (tail) | Resthunks browser-gateway | 0 |
| `git diff --unified=5 -- src/stop-gate.ts` | stop-gate Hunk | 0 |
| `git diff --unified=5 -- src/index.ts` (+grep STOP-Marker) | index STOP-Hunks lokalisieren | 0 |
| `git diff --unified=5 -- src/publishing.ts src/media-composition.ts src/media-release.ts src/phase-g-pipeline.ts` | restliche Diffs | 0 |
| `grep -rn "assertStopClear|stopGateActive|stopBlocks|stopGateStatus|StopGateError" src/` | STOP-Caller-Inventar | 0 |
| `grep -n "app.post|..." src/index.ts` | Mutationsrouten-Inventar | 0 |
| `git diff ... | grep "^+/-app.(post|...)"` | neue/entfernte Routen im Diff | 0 |
| `grep -n "stopGateActive|..." src/jobs.ts src/orchestration.ts src/publishing.ts src/media-download.ts` | bestehende Guards | 0 |
| `sed/grep` auf src/stop-gate.ts, jobs.ts, index.ts, media-download.ts, video/clipping.ts | Kontextbelege | 0 |
| `ls tests/stop-* tests/*stop*` | reale Testdateien | 0 |
| `grep -n` in stop/browser/media/no-dispatch tests | Abdeckungs-Mapping | 0 |

**Keine Tests ausgeführt. Keine Dateien außer diesem Report geschrieben.**

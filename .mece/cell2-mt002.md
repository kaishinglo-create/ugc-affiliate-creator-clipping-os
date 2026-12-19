# MT-002 — FINAL-Deepening (Zelle A, P0): runSchedulerOnce unter STOP + STOP-Race/Retry

- **Task-ID:** MT-002
- **Status:** PASS (Cell-Scope vollständig; siehe „Verbleibende Gaps“ für die ehrlichen Restpunkte außerhalb der zwei benannten Lücken)
- **Neue Datei:** `tests/stop-race-retry-scheduler.test.ts` (4 Tests, neu)
- **Report:** `.mece/cell2-mt002.md`
- **Sonst keine Datei editiert.** `src/jobs.ts` unverändert; `src/stop-gate.ts` war bereits vor dieser Zelle dirty WIP (Initial-Status), nicht von dieser Zelle berührt.

## Neue Tests (Namen, alle auf echter DB-Fixture)

1. `runSchedulerOnce under STOP (explicit workspaceId): claimed == [] while expired-lease recovery still runs`
2. `parallel claimDueJobs under STOP: all workers get [], QUEUED row and lease stay untouched`
3. `failJob under STOP: transitions to RETRY_WAIT only, no dispatch even after runAt passes while STOP stays active`
4. `retryJob (requeue) under STOP: FAILED -> QUEUED state only, claimDueJobs under STOP still dispatches nothing`

STOP-Stubbing wie in `tests/stop-no-dispatch-families.test.ts`: `vi.stubEnv('UGC_STOP_FILE', …)` mit isolierter Datei unter `/tmp/opencode/`, Cleanup (`unstubAllEnvs` + `rmSync`) in `afterEach`. Für den Clear-Zustand wird ein isolierter *fehlender* Pfad gestubbt (Repo-Default `docs/completion/controller/STOP` existiert und wird dadurch umgangen).

## Exakte Kommandos, Exit-Codes, Testzahlen, Dauern

| Kommando | Ergebnis |
|---|---|
| `node node_modules/vitest/vitest.mjs run tests/stop-race-retry-scheduler.test.ts` (Erstlauf) | **EXIT=1** — Fixture-Assertion: Signup liefert **201**, nicht 200 (`beforeAll`); 3 Tests skipped, Duration 20.10s, real 25.4s. Behoben: Assertion auf `[200, 201]` (nur Fixture-Annahme, keine STOP-Assertion abgeschwächt). |
| `node node_modules/vitest/vitest.mjs run tests/stop-race-retry-scheduler.test.ts` (Lauf 2, 3 Tests) | **EXIT=0** — 1 File, **3 passed**, Duration 29.50s, real 35.262s |
| `node node_modules/vitest/vitest.mjs run tests/stop-race-retry-scheduler.test.ts` (Final-Lauf, 4 Tests nach Ergänzung des requeue-Tests) | **EXIT=0** — 1 File, **4 passed**, Duration 28.87s, real 31.434s |
| `node node_modules/eslint/bin/eslint.js tests/stop-race-retry-scheduler.test.ts` | **EXIT=0** (Erstlauf real 4.273s; Final-Lauf EXIT=0, keine Findings) |
| Regression: `node node_modules/vitest/vitest.mjs run tests/stop-no-dispatch-families.test.ts tests/stop-gate.test.ts tests/stop-gate-failclosed.test.ts` | **EXIT=0** — 3 Files, **15 passed**, Duration 14.66s, real 20.987s |
| Regression: `node node_modules/vitest/vitest.mjs run tests/jobs.test.ts` | **EXIT=0** — 1 File, **4 passed**, Duration 22.04s, real 28.271s |

Keine erfundenen Zahlen; alle Werte aus den obigen echten Läufen dieser Zelle.

## Geprüfte Pfade (Funktion + Datei:Zeile, selbst nachgelesen)

- `claimDueJobs` — `src/jobs.ts:247`; Entry-STOP-Guard `:250` (`if (stopGateActive()) return []`); Kill-Switch-TX `:255-259`; zweiter TX-Guard `:269` vor dem UPDATE.
- `runSchedulerOnce` — `src/jobs.ts:803`; **kein Entry-STOP-Check**; Workspace-Enumeration `:812-814` (mit expliziter `workspaceId` keine globale Enumeration); `recoverExpiredJobs` `:819`; Kill-Switch-TX `:820`; `claimDueJobs` `:825`. Empirisch belegt (Test 1): unter STOP Ergebnis `claimed == []`, **und** der Recovery-Pfad läuft trotzdem: abgelaufener RUNNING-Lease → `RETRY_WAIT`, Lease gelöscht, kein Dispatch; QUEUED-Job unverändert (`attempts` 0, Lease null).
- `recoverExpiredJobs` `src/jobs.ts:301` / `recoverWorkspaceExpiredJobs` `:310` — Recovery bleibt unter STOP verfügbar (Kommentar `:248-249`).
- `failJob` — `src/jobs.ts:425`; **kein eigener STOP-Guard**; Retry-Zweig `:494-520` setzt `RETRY_WAIT` + `runAt` (Backoff/`nextRunAt`). Empirisch (Test 3): unter STOP nur RETRY_WAIT-Transition; `claimDueJobs` mit `now > runAt` unter STOP weiterhin `[]`, DB-Status bleibt `RETRY_WAIT` (`attempts` 1).
- `requeueDeadLetterJob` `src/jobs.ts:691`, `requeueJob` `:732`, `retryJob` `:736-738` (Alias auf requeueDeadLetterJob); **kein eigener STOP-Guard**. Empirisch (Test 4): unter STOP FAILED→QUEUED als reine DB-Mutation (`attempts` 0, Lease null); danach `claimDueJobs` unter STOP `[]`, Status bleibt QUEUED ohne Lease. Vertrag also: Transitionen mutieren DB-Zustand, Dispatch wird erst am Claim/Scheduler-Guard blockiert — keine erfundene „Transitionen sind unter STOP eingefroren“-Behauptung.
- `claimJobById` `src/jobs.ts:967` (Guards `:976`, `:1000`) — nur Kontext, hier nicht erneut getestet (bereits in `stop-no-dispatch-families` abgedeckt).
- `stopGateStatus`/`stopGateActive`/`configuredStopFile` — `src/stop-gate.ts:49/62/25`; `UGC_STOP_FILE` isoliert den Check vom Repo-Flag; fehlender Pfad (ENOENT) = clear, FS-Fehler = fail-closed.
- `withWorkspaceTransaction` — `lib/db.ts:17` (ID-Regex `:5`, TX-Timeout 30s).

## Fixture-Entscheid: ECHT (kein Fake)

Begründung: Parent-Präferenz „echte Fixture“ war umsetzbar. Echte Workspace via Signup/`buildServer` (Muster wie `tests/jobs.test.ts`) **einmalig in `beforeAll`** erzeugt und über alle 4 Tests wiederverwendet; Jobs pro Test per `deleteMany` in `afterEach`/`afterAll` bereinigt (Workspace-User-Reste mit UUID-Suffix sind einmalig/lokal, keine Kollision). Explizite Timeouts (beforeAll 180s, Tests 120s), weil Signup hier real 1–13s (beobachtet u. a. 6.1s/8.8s/13.1s) plus Import/Serverstart dauert. Kein Fake-ID-Fallback nötig; `runSchedulerOnce` lief damit über die echte Recover→KillSwitch→Claim-Kette statt in den per-Workspace-`catch` (`src/jobs.ts:827-830`) zu fallen — das `[]`-Ergebnis ist also nicht bloß verschluckter Fehler.

## Verbleibende Gaps (ehrlich, nicht versteckt)

1. **Echter STOP-Flip mitten im Claim nicht deterministisch induziert:** Test 2 aktiviert STOP *vor* 5 parallelen `claimDueJobs` (alle `[]`, DB unverändert — deterministisch). Der Flip zwischen Entry-Guard (`:250`), Kill-TX (`:255`) und TX-Re-Check (`:269`) ist code-verifiziert (Re-Check vorhanden), aber ohne Src-Hook/Instrumentierung nicht flake-frei erzwingbar; Src-Änderung war in dieser Zelle verboten.
2. **`runSchedulerOnce` ohne `workspaceId`** (globale Enumeration `prisma.workspace.findMany`, `:814`) nicht ausgeführt — per Design isoliert mit expliziter `workspaceId`; der Per-Workspace-Körper ist identisch.
3. **Kill-Switch + STOP kombiniert** im Scheduler hier nicht assertiert (Kill-TX läuft, ist in der Fixture inaktiv). Kombination für alle Caller bleibt MT-001-Offenpunkt.
4. **Befund (kein Fix in dieser Zelle):** `failJob`/`retryJob`/`requeueDeadLetterJob` mutieren unter STOP DB-Zustand (RETRY_WAIT/QUEUED) — gewolltes Ist-Verhalten lt. MT-001-Matrix („dispatch prevented at scheduler/claim“). Ob Transitionen selbst unter STOP eingefroren sein sollen, ist eine Produkt-/Security-Entscheidung für Parent/Owner, keine Testfrage.
5. Lokale DB-Superuser-Abweichung lt. AGENTS.md: Assertions hier sind Status-/Lease-Zustände über `withWorkspaceTransaction`, **kein** RLS-Beweis (CI-Referenz bleibt maßgeblich).
6. Übrige MT-002-„NOT proven“-Punkte der Evidence-Datei (voller Publishing-Preflight-Vertrag unter STOP mit vereinfachter Mock-Form; Route-Level-Matrix aller Side-Effect-Endpoints) sind von dieser Zelle nicht angefasst und bleiben Parent-Bewertung.

## Empfehlung an Parent (VERIFIED_PASS aus MT-002-Evidence-Sicht)

Die zwei in der MT-002-Evidence offen dokumentierten Lücken — (1) `runSchedulerOnce` isoliert unter STOP, (2) STOP-Race/Retry ohne Dispatch — sind mit echten deterministischen Tests geschlossen (4/4 PASS, EXIT 0, ESLint EXIT 0, Regressionen 15/15 + 4/4 grün, keine Assertions abgeschwächt, kein Src-Fix nötig/erlaubt). **Aus Sicht dieser Zelle ist VERIFIED_PASS für MT-002 vertretbar, sofern Parent die unter Gap 6 genannten übrigen „NOT proven“-Punkte (Publishing-Preflight-Mocktiefe, volle Route-Matrix) als durch die bereits in der Evidence/Continuation dokumentierten Suiten abgedeckt bewertet bzw. bewusst als Restrisiko akzeptiert.** Ohne diese Parent-Bewertung wäre „MT-002 gesamt VERIFIED_PASS“ eine Überbehauptung — die zwei benannten P0-Lücken selbst sind jedoch empirisch geschlossen, inklusive des Belegs, dass Recovery unter STOP läuft, aber kein Dispatch erfolgt.

# MT-002 Report (Cell A) — STOP No-Dispatch Deepening (P0 / B01-SECURITY-GOV)

Task-ID: MT-002  
Phase: P0 / B01-SECURITY-GOV  
Ziel: STOP-no-dispatch für Queue/Scheduler-Pfade mit 1–2 echten, gezielten Tests (keine Abschwächung, keine Fake-PASS).  
Parent: build-agents  

## Status
PASS (gezielte STOP-no-dispatch Tests ergänzt; alle in Testdatei grün)

## Geänderte Dateien (exklusiver Scope)
- `tests/stop-no-dispatch-families.test.ts` (Tests ergänzt)
- `.mece/cell-mt002.md` (dieser Report, neu)

Nicht geändert (verboten/eingehalten): `src/**`, `public/**`, `UGC_OS_MASTER_EXECUTION_STATE.json`, `planner/.opencode/**`, keine Commits/Push/Deploy, keine Downloads/Installationen, keine externen Live-Aktionen.

## Eingefügte Testnamen
In `tests/stop-no-dispatch-families.test.ts`:
1. `jobs.claimDueJobs: returns no claims when STOP active (no dispatch)` (bereits vorhanden; weiterhin vorhanden)
2. `jobs.claimJobById: returns null when STOP active (no claim/dispatch)` (neu)

Weitere bestehende Tests in derselben Datei (unverändert): `media-download: rejects before DNS/fetch when STOP active`, `AI provider: does not send network request when STOP active`, `AI gateway reserveRequest: blocks before DB reservation when STOP active`, `stop gate is fail-closed on EACCES (unreadable STOP path parent)`, `stop gate treats ENOENT missing file as clear`.

## Exakte Kommandos + Exit Codes + Testergebnisse
1. `node node_modules/vitest/vitest.mjs run tests/stop-no-dispatch-families.test.ts`
- Exit Code: `0`
- Ergebnis: `Test Files 1 passed (1)`, `Tests 7 passed (7)`, `Start at 07:37:38`, `Duration 12.02s` (siehe Terminalausgabe im Lauf)

Zusätzliche Typprüfung nur bei Verdacht beabsichtigt: nicht ausgeführt (nicht erforderlich). Kein vollständiges `tsc --noEmit` durchgeführt (Parent-Aufgabe).

## Geprüfte STOP-Pfade (Funktionsname + Datei:Zeile)
- `claimDueJobs` — `src/jobs.ts:247` (guard `if (stopGateActive()) return [];`, Zeile ~250) und zweite Prüfung in TX `src/jobs.ts:269` (`if (stopGateActive()) return [];`). Test: bestehend, bestätigt grün in Suite.
- `claimJobById` — `src/jobs.ts:967` (def), früher STOP-Guard `src/jobs.ts:976` (`if (stopGateActive()) { trace…; return null; }`) sowie TX-Guard `src/jobs.ts:1000` (`if (stopGateActive()) return { count: 0 };`). Neuer Test belegt: bei aktivem STOP Rückgabe `null` (kein Claim/Dispatch-Pfad abgeschlossen).  
- Kontext (nur gelesen, nicht geändert): `runSchedulerOnce` (`src/jobs.ts:803`) ruft intern `claimDueJobs` auf; damit ist Scheduler-Dispatch über `claimDueJobs`-STOP-Gate abgedeckt. Kein separater Test für `runSchedulerOnce` ergänzt, da primär DB-/Workspace-Enumeration/Kill-Switch-Pfade vorliegen; Fokus lag auf direkten Claim/Dispatch-Pfaden mit klarem STOP-Early-Exit.

## Findings
- Keine Produktänderungen vorgenommen. Kein bestätigter neuer Bug durch die Tests ausgelöst.
- Beobachtung (informativ): `claimJobById` hat einen frühen STOP-Return bei `stopGateActive()` **vor** DB-Lesen/Recovery-KillSwitch-Logik (Zeile ~976), zusätzlich einen zweiten Guard in der TX (Zeile ~1000). Das ist defensiv; der neue Test trifft den frühen Pfad.
- EACCES/ENOENT-Verhalten des Stop-Gates bleibt durch bestehende Tests in derselben Datei abgedeckt (fail-closed bei EACCES, clear bei ENOENT).

## Restrisiken / Nicht abgedeckt (bewusst)
- Keine Laufzeit-Tests gegen echte PostgreSQL/RLS in diesem Schritt (nur deterministische Unit/Integration-Style Tests wie bestehend, mit gemockten/abstrakten Aufrufern wo passend).  
- `runSchedulerOnce` nicht explizit unter STOP isoliert getestet (könnte zusätzliche DB-Seiteneffekte vor `claimDueJobs` auslösen; bestehende `claimDueJobs`-Abdeckung bleibt maßgeblich).  
- Keine Prüfung von Retry/Recovery/Race-Konstellationen über STOP-Transitions hinaus (außer den bereits dokumentierten Matrix-Grenzen in Evidence).  
- Publish/Media/Discovery-Deep-Dives außerhalb dieses Tasks nicht verändert.

## Empfohlener nächster Schritt
MT-004 (media/clipping FE-BE contract+safety verification) gemäß Parent/Controller-NextAction fortführen; danach optional gezielt `runSchedulerOnce`-Verhalten unter STOP mit kontrolliertem DB-Mock prüfen (nur falls gefordert), ohne bestehende Tests abzuschwächen.
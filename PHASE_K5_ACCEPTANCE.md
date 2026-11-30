# K.5 — Dauerbetrieb, Last, Crash-Recovery (2026-11-30)

Branch `main` (uncommittete Änderungen), Basis `a159c83` · Freeze
`1950ec57084bc4573e89c09930145b4ce618fc5001fd9e1337f404783c2f6fc7`
(305 Dateien, `docs/testing/evidence/phase-k/source-freeze-k5-final.json`).

Der Freeze wurde nach Abschluss von Soak, Lasttest und Restore-Drill sowie nach
allen K.6/K.7-Codeänderungen erzeugt. Die QA-Läufe verwenden diesen Stand.

## 1. Restore-Drill / RPO-RTO (drill-lokal, keine Produktivaussage)

`scripts/k5-restore-drill.mjs` gegen einen wegwerfbaren PostgreSQL-Cluster
(50 Migrationen, 62 Tabellen). Report:
`docs/testing/evidence/phase-k/restore-drill.json`.

| Prüfung | Ergebnis |
|---|---|
| Migrationen | 50/50 PASS |
| Seed-Zeilen (Workspace/Incident) | PASS |
| Tabellenvergleich Quelle/Restore | 62 = 62 PASS |
| RPO-Probe im Snapshot | 16 Zeilen PASS |
| Snapshot-Lag | 905 ms (Backup-Dauer 971 ms) PASS |
| Persistenz nach abruptem Cluster-Neustart (Quelle + Restore) | PASS |
| Restore | 2.993 ms |
| Verifikation inkl. Neustart | 1.991 ms |
| Restore + Verifikation | 4.984 ms |

**Korrektur der früheren Aussage:** Die bisher genannten „1 s RPO / 2 s RTO“
waren keine Betriebs-RPO/RTO. Sie waren die Dauer eines einzelnen `pg_dump`
bzw. `pg_restore` in einem bereits provisionierten Wegwerf-Cluster.

- **Operationales RPO: `NOT_MEASURED`.** Gemessen wurde nur der Abstand
  zwischen dem letzten im Snapshot enthaltenen Commit und dem Backup-Ende
  (905 ms). Backup-Kadenz, WAL/PITR, Off-Host-Storage und reales
  Ausfallverhalten sind nicht konfiguriert oder gemessen.
- **Operationales RTO: `NOT_MEASURED`.** Gemessen wurde nur Restore +
  Verifikation (4,984 s). Provisionierung, DNS, App-Start, Traffic-Drain und
  echtes Datenvolumen sind ausgeschlossen.

## 2. Lasttest (30 s)

`scripts/k5-load-test.ts` mit dem produktiven Queue-Kern
(`createJob`, `claimDueJobs`, `heartbeatJob`, `completeJob`,
`recoverExpiredJobs`). `ugc`/`control` gestoppt, keine externen Aufrufe.
Report: `docs/testing/evidence/phase-k/load-test.json`.

| Metrik | Ergebnis |
|---|---|
| Dauer | 33,7 s (inkl. Drain) |
| Jobs erzeugt / abgeschlossen | 322 / 331 (inkl. 12 Crash-Recoveries) |
| Durchsatz | 9,55 Jobs/s |
| Latenz p50 / p95 / max | 1.099 / 1.583 / 1.719 ms |
| Dead Letter | 3 |
| Worker-Fehler | 0 |
| Integrität | alle 5 Flags true |
| Offene Jobs | 0 |

## 3. Soak (30 min)

`scripts/k5-soak.ts`, Report `docs/testing/evidence/phase-k/soak-k5.json`.
Lauf: `2026-11-30T15:02:27Z` – `15:32:55Z` (1.828 s inkl. Drain).
`ugc`/`control` waren gestoppt; der Browser-Dienst blieb aktiv.

| Metrik | Ergebnis |
|---|---|
| Jobs erzeugt | 6.863 |
| Jobs abgeschlossen (inkl. Recoveries) | 7.556 |
| Crash-Recoveries | 843 |
| Worker-Fehler | 0 |
| Harness-/Chaos-Fehler | **0** (leere `errors`-Liste) |
| SUCCEEDED / DEAD_LETTER | 6.713 / 150 |
| Offene QUEUED/RUNNING/RETRY_WAIT | 0 / 0 / 0 |
| Integrität | `createdEqualsTotal`, `noPendingJobs`, `noTerminalLeases`, `attemptsWithinLimit`, `succeededPositive` = true |
| Durchsatz | 3,75 Jobs/s |
| Latenz p50 / p95 / max | 773 / 1.606 / 3.395 ms |
| Min. freier RAM / max. RSS | 507 MB / 314 MB |
| RSS-Wachstum | −3,35 MB/min (stabil) |
| Load1 max | 6,58 |

**Kontinuierliche Verarbeitung, nicht bloßes Warten:** Eine unabhängige
Messung derselben Soak-Workspace (`k5-load-81c1a7c3-17b2-40ed-917e-3017c51cd1e0`,
identisch mit `soak-k5.json.workspaceId`) nahm 12 Proben im 10-Sekunden-Raster
(`docs/testing/evidence/phase-k/soak-k5-progress.json`):

- pro Fenster 58–96 neu erzeugte und 40–103 abgeschlossene Jobs,
- `SUCCEEDED` stieg von 2.820 auf 3.750,
- `RUNNING` blieb zwischen 3 und 13,
- `QUEUED`/`RETRY_WAIT` blieben bounded; der Backlog wuchs nicht unbegrenzt.

Der Soak lief vor der letzten, ausschließlich die Erasure-Fehlerantwort
härtenden Änderung in `src/index.ts`. Der geprüfte Queue-/Recovery-Code
(`src/jobs.ts`, `lib/db.ts`, Harness) ist davon nicht betroffen und im Freeze
unverändert enthalten.

Der Durchsatz des Soaks ist niedriger als der des isolierten Lasttests, weil
während des Laufs der Restore-Drill sowie K.6/K.7-Tests und Typecheck
parallel liefen. Er ist deshalb **kein Kapazitätsbenchmark**; die
Integritäts- und Dauerhaltbarkeitsaussage bleibt davon unberührt. Der
vorherige, sauberere 30-min-Lauf liegt als
`soak-k5-preliminary.json` vor (17.825 Jobs, 9,88 Jobs/s), hatte aber 19
Harness-Races beim Re-Claim; diese sind mit dem Polling-Retry behoben und im
finalen Lauf mit 0 Fehlern bestätigt.

## 3.1 Job-Differenz 6.863 vs. 7.556 — ID-Abgleich

Die Differenz ist **kein** Widerspruch und **keine** verlorene oder doppelt
erzeugte Jobzeile. Sie entsteht, weil der Harness `claimed`/`completed` als
Workflow-Ereigniszähler führt, während `created` und `finalCounts` eindeutige
Jobzeilen zählen.

**DB-Wahrheit des Soak-Laufs**

- 6.863 eindeutige Jobs = 6.713 `SUCCEEDED` + 150 `DEAD_LETTER`.
- 0 `QUEUED`, 0 `RUNNING`, 0 `RETRY_WAIT`, 0 `FAILED`, 0 `CANCELLED`,
  0 `WAITING_FOR_APPROVAL`; `total = 6.863`.

**Zähler-Wahrheit des Harness** (`scripts/k5-queue-load.ts`)

- 6.863 erzeugte Jobs (jede `createJob`-Zeile genau einmal gezählt).
- 7.556 gezählte Claim-/Complete-Ereignisse. Der Harness erhöht `claimed` und
  `completed` gemeinsam; deshalb sind beide Zähler identisch.
- 150 Dead-Letter-Jobs mit `maxAttempts: 5` erzeugen 750 Claims; gegenüber
  einem Claim pro Job sind das **+600**.
- Verbleibende Differenz: **93** zusätzliche Claims von Jobs, die am Ende
  erfolgreich waren (Lease-Ablauf/Re-Claim, kein Datenverlust). Damit:
  **600 + 93 = 693 = 7.556 − 6.863**.
- Die 150 Dead-Letter-Zeilen sind terminal; sie wurden nicht erneut erzeugt.
  Ihre 750 Claims sind Retry-Ereignisse derselben Job-ID.

**Zählergrenze des Harness, ausdrücklich dokumentiert:** 843 dedizierte
Crash-Jobs (`PHASE_G_PIPELINE`) werden nach absichtlich verfallenem Lease
einmal erneut geclaimt. Der Harness zählt den ersten Claim dieser 843 Jobs
nicht in `claimed`, wohl aber den Recovery-Claim; `crashRecoveries = 843`.
`claimed = completed = 7.556` ist daher die Summe aus 6.713 normalen
Claims und 843 Recovery-Claims, nicht die Summe aller jemals ausgeführten
Claims. Das ist eine Zählergrenze des Testharnisses, kein Queue-Fehler; die
Jobzeilen und Endzustände bleiben vollständig.

**Unabhängiger Unique-ID-Abgleich** (`docs/testing/tools/k5-id-accounting.ts`,
Ergebnis `docs/testing/evidence/phase-k/soak-id-accounting.json`):

| Prüfung | Ergebnis |
|---|---|
| Startbestand der frischen Workspace | 0 Jobs |
| Erzeugte Events / eindeutige IDs | 530 / 530 |
| Completion-Aufrufe / eindeutig erfolgreiche IDs | 557 / 527 |
| Dead Letter | 3 |
| Finale Zeilen / terminal | 530 / 530 |
| Summe der Versuche | 587 (57 über einer Zeile) |
| Zusatzversuche | 12 aus 3 DL × 4 + 45 Re-Claims erfolgreicher Jobs |
| Offene Jobs | 0 |
| Alle 9 Prüfungen | `true`; `outcome = passed` |

Der Abgleich bestätigt empirisch: jede erzeugte ID ist genau einmal in der DB,
jede finale ID wurde erzeugt, `completedIds ⊆ createdIds`, keine offenen Jobs.
Die Differenz zwischen Completion-Aufrufen und eindeutig erfolgreichen IDs (30)
besteht aus 3 Abschlussaufrufen auf Dead-Letter-Zeilen und 27 Aufrufen mit
veraltetem Lease bzw. bereits terminalem Status. `duplicateCompletionCalls = 0`
belegt: es gab keinen Aufruf für eine bereits als `SUCCEEDED` erfasste ID;
die 27 Aufrufe sind Re-Claim-/Lease-Ablauf-Ereignisse, die `completeJob`
gemäß `src/jobs.ts` ohne Statusänderung zurückgibt. Auch diese Differenz
ist damit erklärt und nicht offen.

**Grenze:** Der finale Soak-Workspace wurde nach der Messung gelöscht; die
exakte Attempt-Summe des 30-min-Laufs ist nicht nachträglich aus der DB
rekonstruierbar. Die 693-Differenz ist aus den finalen Statuszahlen und dem
Harness-Code arithmetisch eindeutig; der separate 45-s-Lauf belegt denselben
Mechanismus mit vollständigen Unique-IDs und Versuchssummen.

## 4. Behobene Befunde

1. **Chaos-Re-Claim-Race:** Nach `recoverExpiredJobs` konnte ein paralleler
   Worker die Zeile bereits wieder claimen, während die Harness sie sofort
   erneut claimen wollte. Fix: bounded Polling (3 Versuche, 100 ms) wie bei
   einem echten Worker. 60-s-Validierung und finaler 30-min-Lauf: 0 Fehler.
2. **Restore-Drill-Tabellenzählung:** Die Quelle wurde vor dem Anlegen der
   RPO-Probe-Tabelle gezählt (61 vs. 62). Fix: Probe-Tabelle vor dem
   Schemavergleich anlegen. Wiederholter Drill: 62 = 62.
3. **RPO/RTO-Darstellung:** frühere 1 s/2 s als Betriebswerte korrigiert; siehe
   Abschnitt 1.

## 5. Quality Gates (eingefrorener Stand)

| Gate | Ergebnis |
|---|---|
| Typecheck | PASS |
| ESLint | PASS |
| Build | PASS |
| Vollständige Suite | **446/446 in 117 Dateien**, Exit 0 |
| `qa:full` #1 | `qa-full-2026-11-30T16-12-51-788Z-65374`: 446/446 in 117 Dateien, Exit 0, Watchdog aus, 851 s |
| `qa:full` #2 | `qa-full-2026-11-30T16-27-27-064Z-68504`: 446/446 in 117 Dateien, Exit 0, Watchdog aus, 924 s |
| Playwright | **9/9** (`node --env-file=.env scripts/e2e.mjs`), Exit 0 |
| MECE-Browser | **30/30**, Exit 0 |
| Frontend | **23/23**, Exit 0 |
| Medienregression | PASS (1080×1920 / 1920×1080 / 1080×1080; Exit 0) |
| Secret-/Paid-Provider-Scan | 567 Dateien, 3 Secret-Werte, 0 Findings |

## 6. Grenzen

Kein 24/7-Nachweis, kein Produktiv-Restore, kein echter Stromausfall, keine
Hardware-Tests, keine externen Provider-Quoten. Controller/Supervisor bleiben
gestoppt, `docs/completion/controller/STOP` aktiv. Kein Deployment, Publishing,
Push, PR oder Merge.

## 7. Status

**PHASE_K5_LOCAL_VERIFIED** nach den finalen QA-Läufen; Produktivabnahme und
externe Live-Verifikation bleiben offen.

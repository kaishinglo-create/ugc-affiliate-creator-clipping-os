# Deduplizierte Master-Roadmap nach Phase K (L–T)

Datum: 2026-12-02 · Status: **L lokal abgenommen / L GitHub-Integration
vorbereitet, nicht ausgeführt · M Analyse abgeschlossen, nicht implementiert ·
N–T geplant**. Diese Datei ist die widerspruchsfreie Fortschreibung von
`MASTER_ROADMAP.md` und `PHASE_M_IMPLEMENTATION_PLAN.md`. Sie autorisiert
**keine** Implementierung, keinen Push/PR/Merge, keine Produktivfreigabe,
kein Deployment, kein Publishing und keine kostenpflichtigen Provider.

Grundlage: `POST_K_INVENTORY_AUDIT.md`,
`AGENT_RUNTIME_GUARDRAILS_AUDIT.md`, `INTEGRATION_CAPABILITY_MATRIX.md`,
`PRODUCT_READINESS_REPORT.md`, `PHASE_L_ACCEPTANCE.md`,
`PHASE_L_IMPLEMENTATION_PLAN.md`, `PHASE_M_IMPLEMENTATION_PLAN.md`,
Freeze `1950ec57…` (K) bzw. `373ff469…` (L).

## 0. Dedup-Regeln (für alle Phasen verbindlich)

1. **Ein Runtime:** `src/jobs.ts` ist die einzige Queue; `src/engine.ts` der
   einzige aktive In-Prozess-Consumer. Keine neue Queue, kein zweiter
   Scheduler, kein Cron-System, kein zweiter Worker-Prozess. Externe
   Controller-/Watchdog-Skripte bleiben gestoppt und werden in Q.5 reduziert.
2. **Ein Agentenmodell:** `AgentDefinition` + `orchestration.ts` +
   `ai/agent-runtime.ts` bleiben die einzige Hierarchie. `AGENT_KEYS`,
   `DEPARTMENT_KEYS` und seeding-Rows sind in L.0 zu einer Registry zu
   vereinheitlichen — keine zweite Engine, keine parallele CEO-/COO-Logik.
3. **Eine Datenbank:** PostgreSQL/Prisma/RLS bleibt einzige Bestands- und
   Auditquelle. Skills/Memory/Replay sind Prisma-Modelle im selben
   Workspace-/RLS-Modell (in Phase L bereits so umgesetzt). Kein Vektorstore,
   keine zweite App-DB.
4. **Ein Scheduler-Endpunkt:** `/api/engine/tick` wird kanonisch; Aliase in
   L.0 entfernen. Keine neuen Aliase.
5. **Ein Krypto-/Secret-Pfad:** `api-integration-center/crypto.ts` bleibt
   Primitive. `ApiCredential`/`PublishingAccountCredential` bleiben fachlich
   getrennt, teilen aber Rotation/Revocation/Audit; drei Resolver in L.0/M.0
   auf eine Schicht heben.
6. **Ein Browser-/MECE-Pfad:** `browser-gateway.ts` +
   `browser-runtime-host` + `.mece-control` bleiben Steuer-/Auditebenen.
   Kein zweiter Browserdienst.
7. **Ein STOP-Gate:** `recoveryStopped()`/`STOP` gilt für Engine,
   Orchestration, Recovery, K4, Improvement und controller-Seiteneffekte.
   Der DB-Kill-Switch bleibt ergänzend, nicht alternativ. Kein zweites
   Freigabesystem.
8. **Ein Budget:** `ai_request` und `ollama_request` werden in L.0 auf eine
   autoritative, transaktionale Tagesgrenze zusammengeführt. Kein
   stiller Paid-Fallback.
9. **Geschäftsbereiche fachlich, nicht technisch getrennt:** UGC Affiliate,
   Clipping, Creator Revenue, KDP teilen Jobs, RLS, Audit, Research und
   Finanzdienste. Keine eigene DB/Queue/Agentenarchitektur je Bereich.
10. **Bestehendes zuerst verifizieren, dann erweitern.** Keine
    „Parallelimplementierung für den Fall, dass…".
11. **Statuswahrheit:** `LOCAL_IMPLEMENTED`, `LOCAL_VERIFIED`,
    `EXTERNAL_LIVE_VERIFIED`, `EXTERNAL_BLOCKED`, `HARDWARE_BLOCKED`,
    `NOT_MEASURED`, `APPROVAL_PENDING`, `STOPPED` bleiben getrennt.
    Lokale Tests sind niemals Live-Nachweise.
12. **Free-only im Runtime-Pfad:** Der AI-Gateway darf keinen kostenpflichtigen
    Endpunkt verwenden. Bis L.0 umgesetzt ist, gilt `PARTIAL/EXTERNAL_BLOCKED`.
    Keine bezahlten Embeddings, TTS-, Video- oder BI-APIs.

## 1. Abhängigkeitsgraph (kompakt)

```text
K (GitHub-integriert) ──> L.0 Governance/Dedup ──> L.1–L.8 (DONE, lokal)
                                    │
                                    └──> L.9 Runtime-Wirkung ──┬──> M
                                         L.10 GitHub (Freigabe) ├──> N
                                                                ├──> O
                                                                ├──> R
                                                                └──> S
P (Hardware/Modelle) ──> N, R, T
Q (Mobile/Lifecycle/Approval-UI) ──> T
M, N, O, P ──> S ──> T
Externe Freigaben (OAuth, KDP, Hosting, Branch-Schutz) ──> T
```

L.9 ist die kritische Vorbedingung für echte Autonomie: ohne Laufzeitkonsumenten
bleiben Skills/Memory/Replay ein Audit-Ledger. L.10 ist unabhängig von der
Fachlogik, aber zwingend vor zentralen Gates auf `main`.

## 2. Phasen im Detail

### L — Agent Skill & Knowledge Ecosystem

Status: **L.0–L.8 DONE (lokal, 474/474, 2× `qa:full`, 61/0 RLS) · L.9/L.10
OFFEN**. Kein Push/PR/Merge; Branch `feature/phase-l`, HEAD `d89b853…`.

- **Ziel/Nutzen:** Wiederverwendbare, versionierte Fähigkeiten und
  kontrolliertes Unternehmenswissen; Entscheidungen reproduzierbar und
  übertragbar machen.
- **Vorhandene Bausteine:** `Skill`, `SkillVersion`, `SkillEvaluation`,
  `EnterpriseMemory`, `KnowledgeTransfer`, `DecisionReplay`
  (`src/skill-*.ts`, `src/enterprise-memory.ts`, `src/knowledge-transfer.ts`,
  `src/decision-replay.ts`, 6 neue Migrationen); truth-first Panel
  (`public/app.js:353-410`); bestehende `AgentDefinition`/`Insight`/
  `AuditEvent`/RLS-Infrastruktur.
- **Fehlend:** Runtime-Konsumenten und echte Wirksamkeit (siehe L.9);
  Governance-Vereinheitlichung (L.0); GitHub-Integration (L.10).
- **Abhängigkeiten:** L.9 vor M/N/O/R/S; L.10 vor zentralen Release-Gates;
  keine externe Freigabe für L.9 nötig.
- **Security:** Workspace-Scope/RLS; Hash + Dependencies; Bad-Version
  fail-closed; Replay ohne externe Effekte; Memory-ACL aus Identität;
  kein Patch-Auto-Apply; Audit aller Zugriffe.
- **Free-only:** Keine bezahlten Embeddings/Modelle; harte Tagesbudgets.
- **Abnahme (erreicht für L.1–L.8):** eindeutige Versionen; ungültiges
  Upgrade abgelehnt; Cross-Workspace-Negativtests; 0 externe Effekte im
  Replay; Transfer zwischen zwei Agenten im selben Workspace; Browser-Gates
  unverändert grün.
- **Tests (vorhanden):** `tests/skill-registry.test.ts` 4,
  `skill-versioning.test.ts` 5, `skill-evaluation.test.ts` 4,
  `enterprise-memory.test.ts` 5, `knowledge-transfer.test.ts` 4,
  `decision-replay.test.ts` 4, `frontend-controls.test.ts` (+2) = 28 neue.

#### L.0 — Governance- und Dedup-Konsolidierung (`OFFEN`)

- **Ziel/Nutzen:** Ein STOP-Gate, ein Budget, eine Registry, ein Scheduler,
  ein Secret-Resolver — ohne neue Runtime.
- **Vorhanden:** `recoveryStopped()` (`src/recovery-engine.ts:78-83`),
  `k4-governance.ts`, DB-Kill-Switch (`lib/security.ts:9-13`), Gateway-Budget,
  `ollama_request`-Budget, drei Agent-Registries, sieben Scheduler-Aliase.
- **Fehlend:** STOP-Check in `engine.ts`/`orchestration.ts`; K4-Gate in
  autonomen Pfaden; `requireApproval`/`budgetCap` nicht vom Aufrufer setzbar;
  atomares statt count-then-write Budget; Alias-Entfernung; Env nicht in
  `systemd-run`-argv; `src/ollama.ts` auf `AIProvider` heben.
- **Abhängigkeiten:** keine Fachphase davor; danach L.9 und alle weiteren.
- **Security:** Fail-closed bei STOP/Kill; keine Rechteausweitung durch
  Refactoring; keine Secrets in Prozesslisten; Audit-Pfad unverändert.
- **Free-only:** Ein Budget für alle KI-Aufrufe; Free-Allowlist im Gateway;
  kein Paid-Endpoint.
- **Abnahme:** STOP-Datei blockt Engine-Tick, Orchestration, Recovery und
  K4-Aktionen in je einem Test; Budget-Grenze auch bei parallelen Calls
  halten; 0 Scheduler-Aliase; 1 `AIProvider`; keine Regression in 474 Tests.
- **Tests:** `k4-governance.test.ts` (STOP/Budget/Freigabe negativ),
  `engine*.test.ts`, `orchestration*.test.ts`, `ai-gateway.test.ts`,
  `k7-free-only.test.ts`, `git grep` auf Aliase/Paid-Endpunkte.

#### L.9 — Wirksamkeit der Skills/Memory/Replays (`OFFEN`)

- **Ziel/Nutzen:** Phase-L-Artefakte werden von der Agent-Runtime tatsächlich
  genutzt — sonst sind sie ein Audit-Ledger ohne Autonomiegewinn.
- **Vorhanden:** Versionen/Hash/Evaluation, Memory mit Provenance, Transfer,
  Replay, `validateCeoSynthesis`, `knowledgePanel()`.
- **Fehlend:** `ACTIVE`-Version als einzige ausführbare Quelle; Evaluation
  gegen Verhalten statt JSON-Feldnamen; pro-Workspace statt globalem
  Activation Guard; `departmentKey` aus authentifizierter Identität statt
  `req.query`; ein Konsument für akzeptierte Transfers; `wouldRetry` plus
  echte Policy-/Budget-Simulation; `refreshImprovements()`-Field-Mismatch
  (`src/improvement-engine.ts:29` vs `src/self-improving.ts:42`).
- **Abhängigkeiten:** L.0; keine externen Zugänge.
- **Security:** Kein Skill darf externe Effekte direkt ausführen; Replay
  strikt simuliert; Memory-Zugriff über Workspace-/Rollen-Grenze negativ
  getestet; keine Self-Modify-Aktivierung ohne Freigabe.
- **Free-only:** Keine bezahlten Embeddings/Simulationsendpunkte; lokal
  deterministisch.
- **Abnahme:** `ACTIVE`-Skill wird von `runAgentTask` geladen; manipulierte
  Version wird blockiert; Abfrage mit fremdem `departmentKey` → 403/leer;
  Transfer ändert nachweislich eine Decision-Replay-Eingabe; Replay erzeugt
  0 Provider-/Fetch-/Publishing-Calls; `refreshImprovements()` erzeugt > 0
  Tasks aus realen Suggestions.
- **Tests:** `skill-*.test.ts` erweitert, `enterprise-memory.test.ts`
  (ACL negativ), `knowledge-transfer.test.ts`, `decision-replay.test.ts`
  (stubbed `fetch`), `phase-i*.test.ts`, neue `improvement-engine.test.ts`.

#### L.10 — GitHub-Integration Phase L (`APPROVAL_PENDING`)

- **Ziel/Nutzen:** Lokal abgenommener Stand nachvollziehbar in `main`
  überführen; kein Produktivbetrieb.
- **Vorhanden:** sauberer Tree, Fast-Forward möglich, trockener Plan in
  `GITHUB_INTEGRATION_PLAN_POST_K.md` §11.
- **Fehlend:** Freigabe; Klärung von PR #80; Push; PR; CI auf PR-Head;
  Branch-Schutz; Merge; Post-Merge-CI; Status-Flip.
- **Abhängigkeiten:** Owner-Freigabe; L.9 empfohlen (sonst zweiter Integrationslauf).
- **Security:** Kein Admin-Merge, kein direkter Push auf `main`, keine
  Secrets in PR/Logs; Branch-Schutz mit Status-Checks.
- **Free-only:** Keine kostenpflichtigen CI-Runner; vorhandene GitHub-Actions.
- **Abnahme:** Remote-SHA == HEAD; PR ohne Draft; alle Checks SUCCESS auf
  exaktem PR-Head; Post-Merge-CI SUCCESS; `main` == Merge-SHA; `STOP` aktiv.
- **Tests:** `ci.yml`-Gates, `qa:full` 2×, Playwright 9/9, MECE 30/30,
  Frontend 23/23, RLS 61/0, Paid-/Secret-Scan.

### M — Creator Revenue & Brand Management

Status: **M.0 DONE (Analyse), M.1–M.7 NICHT IMPLEMENTIERT**.
Plan: `PHASE_M_IMPLEMENTATION_PLAN.md`.

- **Ziel/Nutzen:** Channel- und Markenführung, Community/Sponsoring und
  cross-channel Wiederverwendung als eigener, aber geteilter Geschäftsbereich.
- **Vorhandene Bausteine:** `Creator`, `Brand`, `Campaign`, `ContentPost`,
  `/api/creators|brands|campaigns`, `PublishingAccount`, Affiliate-/Analytics-
  Routen, `Experiment`/`Insight`, Phase-L-Skills/Memory/Replay.
- **Fehlend:** stabile plattformgebundene Kanalidentität mit Quelle;
  kanalspezifische Strategie; Community-/Kommentar-Management;
  Sponsor-/Vertragsverwaltung; rights-aware Reuse; eigenes truth-first
  Revenue-Dashboard.
- **Abhängigkeiten:** L.9; O für Revenue-Zuordnung; externe Plattformzugänge
  für Live-Daten (EXT).
- **Security:** Öffentliche Antworten/Verträge nur nach Approval;
  Rechte-/Lizenznachweis für Reuse; Creator-Identität an echte Accounts
  binden; RLS; kein Four-Eyes-Ersatz durch Mobile UI.
- **Free-only:** Keine bezahlten Social-APIs; freie/lokale Modelle.
- **Abnahme:** echte Kanalidentität plus Quelle; kein Auto-Post ohne
  Freigabe; Reuse nur mit Rechte-Nachweis; Einnahmen aus realen Zeilen,
  Unbekanntes `null`/`—`; UI-Tests.
- **Tests:** `creator-intelligence.test.ts`, `business-hub.test.ts`,
  `growth.test.ts`, `campaign-*`, `api-integrations-*`, E2E-Kanal-Workflow.
- **Arbeitspakete:** M.1 Channels, M.2 Strategie, M.3 Community, M.4
  Sponsoring, M.5 Reuse, M.6 Dashboard, M.7 Abnahme.

### N — Advanced Creative Studio

- **Ziel/Nutzen:** Zentrale versionierte Medienbibliothek und professionelle
  mehrsprachige Produktion ohne zweite Pipeline.
- **Vorhandene Bausteine:** `MediaSource`, `AssetVersion`, `MediaJob`,
  `src/video/clipping.ts`, `subtitles.ts`, `media-composition.ts`,
  `content-production.ts`, `quality-gate.ts`, `media-release.ts`,
  `verify:media`, `verify:phase-g`.
- **Fehlend:** Bibliothek mit Suche/Provenance; Avatare/Brand Voices mit
  Consent; visueller Workflow-Editor; Übersetzung/Dubbing; perzeptuelle
  Duplikaterkennung; die beiden verifizierten Bugs unten.
- **Abhängigkeiten:** L.9, P (Ressourcen), M (Rechte), optional extern
  evaluierte Tools.
- **Security:** Rechte-/Quellennachweis vor Export; Avatar/Voice nur mit
  Einwilligung; `rightsStatus` nie UI-Hartcodierung.
- **Free-only:** FFmpeg/Whisper und freie lokale Modelle; kein Paid-TTS/-Video.
- **Abnahme:** versionierte Medien mit Hash/Provenance; Rechte-Negativtests;
  drei Seitenverhältnisse und echtes Artefakt; keine Pipeline-Duplikate;
  Studio-UI gegen echte Backend-Verträge grün.
- **Tests:** `media-*`, `video-pipeline.test.ts`, `clip-ranking.test.ts`,
  `quality-gate.test.ts`, `verify:media`, `verify:phase-g`, `phase-g-frontend.test.ts`.

#### N.8 — Clipping-Studio-Verträge reparieren (`OFFEN`, verifizierter Bug)

- **Ziel/Nutzen:** Upload, Job-Erzeugung und Ergebnisanzeige der Clipping-UI
  müssen mit dem echten Backend funktionieren.
- **Vorhanden:** Backend-Routen `/api/media/upload`, `/api/media/jobs`,
  `publicMediaJob()` (`src/media-workspace.ts:88-109`), UI in
  `public/app.js:798-825,923-948`.
- **Fehlend:** `{basename,file}` → `{name,contentBase64}` (`:811` vs
  `index.ts:3093-3110`); `{name,language}` → `clips[]`+`sourceName` (`:822`
  vs `index.ts:2830-2831`); `job.result` → `job.payload.result` (`:798-805`).
  `tests/frontend-controls.test.ts:341-389` mockt die falschen Verträge.
- **Abhängigkeiten:** keine; vor jeder UI-Erweiterung in N.
- **Security:** Pfade weiterhin über `workspaceMediaPath`; keine Base64-
  Größenumgehung; Redaction erhalten.
- **Free-only:** Keine externen Dienste; lokale FFmpeg/Whisper-Pipeline.
- **Abnahme:** E2E mit echtem Server: Upload 201, Job creation 201,
  Ergebnis sichtbar; 0 Vertrags-Fehler; Mocks korrigiert, nicht abgeschwächt.
- **Tests:** `tests/frontend-controls.test.ts` (Verträge statt Strings),
  `tests/e2e/media-workflow.spec.ts` (neu), `media-api.test.ts`.

#### N.9 — Quality-Gate-Containment (`OFFEN`, verifizierte Sicherheitslücke)

- **Ziel/Nutzen:** `/api/quality/evaluate` darf nur Dateien im Workspace-Media-Root prüfen.
- **Vorhanden:** `workspaceMediaPath()`/`assertWithinDirectory` in anderen
  Media-Routen; `src/quality-gate.ts::evaluateClip`.
- **Fehlend:** Pfadvalidierung in `src/index.ts:3233-3241` und
  `quality-gate.ts:46`; `clipPath` wird beliebig absolut akzeptiert und in
  `QualityReport` persistiert; kein Test.
- **Abhängigkeiten:** N.8 (gemeinsame Pfad-Helfer).
- **Security:** Basename/Realpath-Containment, Symlink-Prüfung, keine
  Absolute-Pfad-Ausgabe, Audit der Ablehnung.
- **Free-only:** Keine externen Dienste.
- **Abnahme:** `../`, absoluter Pfad und Symlink → 400/403; 0 Quer-Workspace-
  Metadaten; Regression mit echtem ffprobe-Artefakt.
- **Tests:** `tests/quality-gate.test.ts` (neu, negativ), `media-api.test.ts`.

#### N.10 — Rechtewahrheit in Phase-G-Pfaden (`OFFEN`)

- **Ziel/Nutzen:** `rightsStatus:"AUTHORIZED"` und `highlights: []` entfernen.
- **Vorhanden:** `src/media-release.ts::assertClipReleased`,
  `src/media-composition.ts::autoRankClips`, Rechtefelder `MediaSource`.
- **Fehlend:** UI-Härtung (`public/app.js:518,1272,1275,1277`); Quellenprüfung
  im Backend statt Operator-Assertion; echte Highlight-Eingaben.
- **Abhängigkeiten:** M.5 (Rechte), L.9.
- **Security:** Kein Export ohne nachgewiesenes Recht; Audit.
- **Free-only:** ja.
- **Abnahme:** 0 hartcodierte `AUTHORIZED`-Werte; Reuse-Negativtest;
  `autoRankClips` erhält reale Highlights.
- **Tests:** `phase-g-frontend.test.ts`, `media-release.test.ts`, `clip-ranking.test.ts`.

### O — Business & Financial Intelligence

- **Ziel/Nutzen:** Echte Wirtschaftlichkeit statt Performance-Metriken.
- **Vorhandene Bausteine:** `AffiliateClick/Conversion/Link`,
  `AnalyticsSnapshot`, `PerformanceSnapshot`, `ExperimentMeasurement`,
  `src/analytics-sources.ts` (truth-first), `src/k3-opportunity.ts`,
  `src/research-scoring.ts`, `/api/analytics/*`.
- **Fehlend:** Einnahmen-/Kosten-Ledger, operatives P&L, Profitabilität pro
  Kanal/Video/Buch, Prognosen mit Intervall, Kampagnen-Simulator,
  Offer-Monitoring, Financial Agent; verifizierter Attributionsbug unten;
  Dual-Pfad `/api/analytics/summary` vs `/sources`.
- **Abhängigkeiten:** L.9, M/N/R-Datenquellen, echte Plattform-/KDP-Reports.
- **Security:** Ist/Schätzung/`unknown` getrennt; keine fabrizierten Einnahmen;
  workspace-scoped; keine Steuer-/Bankdaten im Frontend.
- **Free-only:** Lokale Statistik, keine bezahlten BI-/Forecast-APIs.
- **Abnahme:** Ledger summiert nur echte Zeilen; Prognosen mit Methode und
  Intervall; `null` → `—`; keine Doppelzählung; P&L-Regression.
- **Tests:** `analytics.test.ts`, `affiliate.test.ts`, `k3-opportunity.test.ts`,
  `analytics-sources.test.ts`, neue `finance-ledger.test.ts`, `pnl.test.ts`,
  `forecast.test.ts`.

#### O.9 — `revenueFeedback`-Attribution reparieren (`OFFEN`, verifizierter Bug)

- **Ziel/Nutzen:** Provisionen korrekt dem Content zuordnen.
- **Vorhanden:** `src/affiliate.ts:359-442::summarizeAffiliateRevenue` als
  richtige Referenz; `src/k3-opportunity.ts:122-144`.
- **Fehlend:** `select` in `k3-opportunity.ts:126` enthält kein `id`, `:132`
  vergleicht `row.id === conversion.clickId` → alles `unattributed`;
  `k3-opportunity.test.ts` prüft nur `estimates === null`.
- **Abhängigkeiten:** keine; vor O.1–O.4.
- **Security:** Nur freigegebene/paid Provisionen; Workspace-Scope; `null`
  bleibt `null`.
- **Free-only:** ja, lokal.
- **Abnahme:** Mind. ein Test mit echtem Click/Conversion-Paar ergibt
  `byContent[contentId] > 0`, 0 `unattributed`; keine doppelte Implementierung
  (Aufruf von `summarizeAffiliateRevenue` statt Kopie).
- **Tests:** `tests/k3-opportunity.test.ts` erweitert, `affiliate.test.ts`.

### P — Hardware & Model Orchestration

- **Ziel/Nutzen:** Ressourcenbewusste freie Modellnutzung mit Messwerten.
- **Vorhanden:** `src/phase-j-capacity.ts`, `mcp-resource-limits.ts`,
  `mcp-cgroup-limits.ts`, `mcp-filesystem-sandbox.ts`, Health-/Incident-
  Monitor, `src/ai/gateway.ts`.
- **Fehlend:** Hardware-Erkennung, CPU/GPU/RAM/VRAM-Monitoring,
  Model-Benchmarks, Routing, verteilte Worker, Thermik-/Power-Loss-Tests;
  Env-Leak in argv.
- **Abhängigkeiten:** L.0 (ein Budget), N/O (Workloads), Hardware-Zugriff.
- **Security:** Konservative Limits; keine Rechteausweitung; kein Paid-
  Fallback; STOP respektiert; **keine Secrets in `systemd-run`-argv**
  (`mcp-cgroup-limits.ts:28-38`).
- **Free-only:** Nur freie/lokale Modelle, `input=0/output=0`-Benchmarks.
- **Abnahme:** Echte Messungen mit Datum; 0 Paid-Provider; Lasttest ohne
  OOM/Leak; Thermik/Power-Loss bei fehlender Hardware `HARDWARE_BLOCKED`.
- **Tests:** `phase-j-capacity.test.ts`, `mcp-*.test.ts`,
  `services-doctor.test.ts`, neue `hardware-detection.test.ts`,
  `model-benchmark.test.ts`.

### Q — Mobile Control Center & Lifecycle

- **Ziel/Nutzen:** Bedienbare, auditierte Freigaben und sichere Updates ohne
  Runtime-Duplikate.
- **Vorhanden:** SPA `public/app.js` (15 Views), `/api/approvals/*`,
  `/api/control/status`, Backup/Restore-Skripte, `RUNBOOK.md`,
  `workspace-erasure.ts`, Browser-Gateway.
- **Fehlend:** Responsive/PWA, mobile Alerts, geführter Onboarding,
  Update Management, Staging/Rollback; Approve/Reject-UI; Operator-Gate;
  Browser-Session-Persistenz; No-op-`/download`; Controller-Skript-Bereinigung.
- **Abhängigkeiten:** L.0 (Policy/STOP), O (Alerts), T (Release-Gates).
- **Security:** Mobile Freigabe ist echte auditierte Entscheidung; kein
  Four-Eyes-Ersatz; Update-Signaturen; keine Secrets am Client; Member darf
  nicht freigeben.
- **Free-only:** Keine kostenpflichtigen Push-/MDM-Dienste.
- **Abnahme:** Alle Freigaben vom Mobilgerät auditierbar; `/decide` nur
  Operator; Approve/Reject-Button vorhanden; Download liefert Bytes oder
  ehrlichen `NOT_SUPPORTED`; Update mit Preflight/Rollback in Wegwerfumgebung.
- **Tests:** `frontend-controls.test.ts`, `e2e/*`,
  `phase-j-recovery-rollback.test.ts`, neue `mobile-approval.test.ts`,
  `update-preflight.test.ts`, `browser-download.test.ts`.

#### Q.5 — Controller-/Scheduler-Bereinigung (`OFFEN`)

- **Ziel/Nutzen:** Ein Node-Controller, ein Scheduler-Endpunkt.
- **Vorhanden:** `scripts/controller-core.mjs`, `autonomous-controller.mjs`,
  `controller-watchdog.sh`, `*.sh`-Legacy, drei Route-Aliase.
- **Fehlend:** Entfernung der Legacy-Skripte/Aliase; STOP als zentrale
  Bedingung (L.0); Dokumentation alter Pfade.
- **Abhängigkeiten:** L.0, L.10 (Status-Flip).
- **Security:** Kein versehentlicher Neustart; STOP-Datei bleibt; kein
  Paid-Fallback im Watchdog.
- **Free-only:** ja.
- **Abnahme:** 1 Controller-Einstiegspunkt, 1 Scheduler-Route, 0
  `controller-*.sh`-Prozesse; CI grün; keine Aktion ohne Freigabe.
- **Tests:** `controller-core.test.ts`, `controller-watchdog*.test.ts`,
  `git grep` auf Aliase.

### R — Autonomous Amazon KDP Business Department

- **Ziel/Nutzen:** Vierter Geschäftsbereich mit regelkonformer Buchproduktion
  und abgerechneten Royalties — ohne Owner-Routinearbeit, aber mit Freigaben.
- **Vorhanden:** nur geteilte Infrastruktur: Research/Scoring
  (`src/research-scoring.ts`, `k3-opportunity.ts`), Kreativ-/Content-Module,
  Quality Gate, Approval, Publishing-Account/Credential (nicht KDP-spezifisch),
  Audit/RLS.
- **Fehlend:** komplett — KDP-Identität/Steuer/Bank/MFA, Machbarkeitsprüfung
  (R.0), Nischenforschung, Portfolio/Business-Case, Manuskript/Übersetzung,
  Cover/Satz/PDF/EPUB, Editorial Jury, Compliance/AI-Disclosure, erlaubter
  Upload/Reconciliation, Katalog/Preise/SEO, echte Royalty-Analyse.
- **Abhängigkeiten:** L.9, N, O, P; **R.0 vor jeder Implementierung**. Kein
  angenommener öffentlicher Publishing-API-Zugang, kein CAPTCHA/MFA-Bypass,
  keine Massen-Uploads.
- **Security:** Owner-only Identität/Bank; KDP-ToS und AI-Offenlegung; keine
  gefälschten Rezensionen/Verkäufe; jede Veröffentlichung human-approved.
- **Free-only:** Freie lokale Modelle und Open-Source-Tools; keine Paid-
  Schreib-/Bild-/Upload-Dienste ohne Freigabe.
- **Abnahme:** gültige PDF/EPUB mit Provenance; Jury-Ergebnis gespeichert;
  Compliance gegen dokumentierte Regeln; autorisierter Upload ohne Dubletten
  **oder** klar `EXTERNAL_BLOCKED`; echte Royalties abgeglichen.
- **Tests:** `kdp-compliance.test.ts`, `manuscript-qa.test.ts`,
  `book-export.test.ts`, `royalty-ingest.test.ts`, `kdp-idempotency.test.ts`,
  Sandbox/Testaccount-E2E.

### S — Cross-Business Autonomy & Synergies

- **Ziel/Nutzen:** Gemeinsame Strategie und Ressourcenverteilung über vier
  Geschäftsbereiche ohne Doppelzählung.
- **Vorhanden:** `OrchestrationRun`/`DelegationRecord`/`OperationalPolicy`,
  CEO/COO-Logik, K.3-Opportunity/Facts, Affiliate-Attribution, Kill-Switch,
  `k4-governance.ts`, Phase-L-Memory/Replay.
- **Fehlend:** Shared Portfolio Strategy, CEO/COO-Budgetverteilung,
  Cross-Business-Reuse, doppelfreie Finanzzuordnung, exception-only
  Dashboard; `refreshImprovements()`-No-op (siehe L.9).
- **Abhängigkeiten:** L.9, M, N, O, R und deren Freigaben.
- **Security:** Getrennte Buchhaltung je Bereich; Rechte/Workspace-Grenzen;
  ein STOP/Kill-Switch für alle; keine Quoten-Umgehung.
- **Free-only:** Geteiltes Budget, gemeinsame Free-Allowlist.
- **Abnahme:** Portfolio-Entscheidung mit Audit und Quellen; 0 Doppelzählung;
  STOP-Test über alle Bereiche; Reuse nur mit Rechtefreigabe.
- **Tests:** `company-agents.test.ts`, `k4-governance.test.ts`,
  `affiliate.test.ts`, `analytics.test.ts`, neue
  `cross-business-attribution.test.ts`, `portfolio-strategy.test.ts`,
  `improvement-engine.test.ts`.

### T — Finale Produktionsabnahme (10/10)

- **Ziel/Nutzen:** Produktreife messen, nicht behaupten.
- **Vorhanden:** Phase-K-Gates (446/446, 2× `qa:full`), Phase-L-Gates
  (474/474, 2× `qa:full`), RUNBOOK, Restore-Drill, Erasure-Verfahren,
  historisch grüne CI-Runs.
- **Fehlend:** alle T.1–T.10 in Produktivumgebung; Branch-Schutz;
  externes Live-Verifikationspaket; echtes RPO/RTO; 7-/30-Tage-Soak;
  Wirtschaftlichkeitsbeleg; Freigabe.
- **Abhängigkeiten:** L–S abgenommen; externe Zugänge; Hardware; Owner.
- **Security:** Keine Produktivschreibaktion ohne Freigabe; STOP bleibt bis
  ausdrücklicher Aufhebung; Branch-Schutz und Four-Eyes; kein Publishing
  ohne Autorisierung.
- **Free-only:** Keine kostenpflichtigen Provider im Regelbetrieb; Quoten
  gemessen und ausgewiesen.
- **Abnahme:** Inventar/MECE ohne Konflikte; E2E/Security/Privacy; echter
  Restore mit gemessenem RPO/RTO; 7-Tage-Soak 0 Datenverlust;
  30-Tage-Controlled-Trial mit autorisierten Daten; Wirtschaftlichkeit;
  RUNBOOK; Freigabe.
- **Tests:** alle Gates plus 2× `qa:full`, E2E, MECE, RLS/Secret-Scan,
  Last-/Soak-/Restore-Drills produktionsnah.

## 3. Globale Gates vor jeder Phase

1. Aktuellen lokalen/remote Code, Branches, PRs, Schema, Migrationen, Tests
   und Roadmaps inspizieren; Status nicht aus Dateinamen ableiten.
2. Jede Anforderung klassifizieren (IMPLEMENTED/PARTIAL/MISSING/
   EXTERNAL_BLOCKED/NOT_VERIFIED/HARDWARE_BLOCKED/STOPPED/APPROVAL_PENDING)
   mit Pfad, Symbol, Test belegen.
3. Bestehendes zuerst verifizieren, dann erweitern; keine Duplikate (§0).
4. Jedes Arbeitspaket enthält Ziel/Nutzen, Bausteine, Lücke, Abhängigkeiten,
   Security, Free-only, messbare Abnahme und Tests.
5. Gates: Typecheck, ESLint, Build, Vitest, Playwright, MECE, Frontend,
   2× isoliertes `qa:full`, RLS-Audit, Secret-/Paid-Provider-Scan; keine
   Tests abgeschwächt; Mocks müssen echte Verträge bilden (N.8).
6. STOP, Controller/Supervisor, Deployment, Publishing und Paid-Fallback
   bleiben bis ausdrückliche Freigabe unverändert.
7. Externe Blocker separat führen; lokale Verifikation ersetzt nie
   `EXTERNAL_LIVE_VERIFIED`.
8. Nach Codeänderungen: neuer Freeze und Wiederholung aller betroffenen Gates.

## 4. Offene Blocker (Stand 2026-12-02)

| Blocker | Klasse |
|---|---|
| Push/PR/CI/Merge von `feature/phase-l` (L.10) | APPROVAL_PENDING |
| Branch-Schutz `main` (REST 404) | APPROVAL_PENDING / EXTERNAL_BLOCKED |
| PR #80 `docs/roadmap-firecrawl-selfhosted` offen, `CONFLICTING` | APPROVAL_PENDING |
| Echte YouTube-/TikTok-/Instagram-OAuth-Zugänge, App-Freigaben | EXTERNAL_BLOCKED |
| Echter API-Anything-Server, Firecrawl/AutoClip/Awesome-Selfhosted-Evaluation | EXTERNAL_BLOCKED / MISSING |
| KDP-Regelwerk/API-Zugang, Testaccount | EXTERNAL_BLOCKED |
| Ollama-Cloud-Quoten und -Kosten; Paid-Endpoint im Runtime-Pfad (L.0) | NOT_MEASURED / PARTIAL |
| Deployment-/Hosting-Zugänge | EXTERNAL_BLOCKED |
| 24/7-Betrieb, Betriebs-RPO/RTO | NOT_MEASURED |
| Wake-on-LAN, Firmware-Power-Loss, garantierte Uptime, echte OS-Sandbox | HARDWARE_BLOCKED |
| Vier verifizierte Bugs: Clipping-Verträge, Quality-Pfad, Revenue-Attribution, Improvement-Refresh | CODE_BLOCKED |

Der "Code-Blocker" bedeutet: bekannt, lokalisiert, nicht behoben — nicht:
extern nicht machbar. Diese Roadmap endet bewusst ohne Termine, Gewinne oder
Release-Versprechen. Die nächste Handlung ist eine Freigabeentscheidung,
kein autonomer Weiterbau.

## Erweiterung 2026-12-07 — UGC Autonomous AI (Grok-Bot-inspiriert)

Status: **PLANNED / NOT VERIFIED**. Ziel ist ein integrierter persönlicher KI-Assistent und autonomes Agentensystem für alle vier Geschäftsbereiche, kein separater Bot und keine zweite Runtime. Bestehende TypeScript/Fastify/Prisma/PostgreSQL-, CEO/COO-, Queue-, MCP-, Audit- und Freigabe-Infrastruktur wiederverwenden. Vor Umsetzung Inventar mit Code-/Testnachweisen; vorhandene Funktionen verifizieren statt duplizieren.

| Arbeitspaket | Zuordnung | Umfang und Abnahme |
| --- | --- | --- |
| AAI.0 Governance | L.0 | Zentraler STOP, atomare Budgets, Free-only-Allowlist, Rollen und Freigaben; Negativtests für jeden Ausführungspfad. |
| AAI.1 Wissen | L.9 | Persistentes Memory mit Provenance, ACL, Löschung und versionierten Skills; Transfer und Replay ohne externe Effekte; Verbesserungsvorschläge evaluiert, keine automatische Codeänderung. |
| AAI.2 Agent Runtime | S, nach L.0/L.9 | Ziel → Plan → delegierte Jobs → Werkzeugaufruf → Prüfung → Ergebnis; persistenter Zustand, begrenzte Iterationen, Retry, Idempotenz, Abbruch und Wiederaufnahme; bestehende CEO/COO-Hierarchie und Queue nutzen. |
| AAI.3 Werkzeuge und Computer Use | P/Q, nach AAI.0 | Isolierte lokale oder virtuelle Arbeitsumgebungen, Browsersteuerung, Recherche, Dateien, MCP/APIs; kurzlebige Berechtigungen, Netzwerk-/Dateigrenzen, Schutz vor Prompt Injection, keine CAPTCHA/MFA-Umgehung; Sandbox-Ausbruch und Cross-Workspace-Zugriffe negativ testen. |
| AAI.4 Proaktive Arbeit | S/Q | Ereignisse, Zeitpläne und Monitoring über bestehenden Scheduler; 24/7 als Betriebsziel, Benachrichtigungen und Ausnahme-Eskalation; STOP, Quoten und Neustarttests. |
| AAI.5 Assistenten-Oberfläche | Q | Chat/PWA im bestehenden UGC, Ziele, Fortschritt, Quellen, Artefakte, Memory-Kontrolle, Freigaben und Abbruch; E2E mit echten Backend-Verträgen. |
| AAI.6 Geschäftsübergreifende Autonomie | M/N/O/R/S | Affiliate-Recherche, Creator-Strategie, Clipping und KDP-Produktion delegieren; Ergebnisse und tatsächliche Erlöse auswerten, kontrolliert lernen; Rechte, Attribution und menschliche Publishing-Freigabe erhalten. |
| AAI.7 Abnahme | T | Lokale E2E-, Security-, Recovery-, Ressourcen- und Free-only-Tests, 7-/30-Tage-Soak nach Freigabe; externe Live-Nachweise separat, fehlende Zugänge als BLOCKED. |

Technologiekandidaten (nicht installiert oder ausgewählt): OpenHands, browser-use, Playwright, Ollama, LiteLLM, Qdrant, Docker und Firecrawl. Vor Auswahl Lizenz, Sicherheit, Ressourcenbedarf, lokale Nutzbarkeit und Überschneidung mit bestehenden Komponenten prüfen. Keine bezahlten Provider oder Paid-Fallbacks; kostenlose Software garantiert keinen kostenlosen Betrieb. Bestehende Gateway-/PostgreSQL-Funktionen bevorzugen, keine zweite Registry, Queue oder Scheduler.

Reihenfolge: zuerst L.0/L.9 und dokumentierte Sicherheits-/Vertragsfehler, dann begrenzter Agenten-Prototyp, isolierte Werkzeuge, proaktive Arbeit, Fachintegration und Abnahme. Bestehende Phasen und Gates bleiben gültig; AAI-IDs sind Querschnittsarbeitspakete, keine konkurrierende Phasenfolge. Keine Implementierungs-, Installations-, Deployment-, Publishing- oder Produktionsfreigabe durch diesen Plan.

## Owner Cockpit – verbindliche Designvorgabe

Für sämtliche Frontend-Arbeiten gilt [Owner Cockpit Design](docs/design/OWNER_COCKPIT.md). Die vom Owner freigegebenen dunkel-violetten Referenzbilder sind das visuelle Ziel; sechs Hauptgruppen mit Detailansichten, Ausnahmepriorisierung, Truth Layer und permanente STOP-/Workspace-Anzeige bleiben verbindlich. OpenCode muss vor Änderungen den lokalen Stand prüfen, bestehende Funktionen erhalten und die visuellen sowie funktionalen Abnahmekriterien nachweisen. Die beiden PNG-Referenzen sind in der Designvorgabe verlinkt. Commit 045b7da vom Owner gemeldet, auf GitHub nicht verifiziert. Keine Produktionsfreigabe oder Änderung bestehender Phase-Gates.

## Erweiterung 2026-12-08 — Owner Cockpit und Unified Task & Action Layer

Status: PLANNED / NOT_VERIFIED; P0 lokal als implementiert gemeldet, Abnahme offen. Diese Querschnittspakete ergänzen L–T und AAI.0–AAI.7, ersetzen keine Gates und autorisieren keine Codeimplementierung.

| Paket | Phase | Umfang / Abnahme |
|---|---|---|
| P0.1–P0.5 | L/Q | Lokale Implementierung gemeldet; aktuelle main-Basis und vollständigen Diff prüfen, Designreferenzen erfüllen, alle bisherigen Views/Aktionen erhalten, API-Verträge und aktuelle QA/Security/E2E nachweisen; separater PR/CI/Merge nach Freigabe. |
| P1 | L/S, AAI.2 | Einheitliche zunächst read-only Task-/Action-Projektion über Task, AgentTask, Job, WorkflowRun und OrchestrationTask; Quellen-IDs, Status, Abhängigkeiten, Priorität, Verantwortliche, Evidenz, Freigaben; bestehende DAG-Planung und Queue erweitern statt duplizieren. Automatische Zerlegung als prüfbarer Plan, keine ungeprüfte Ausführung. |
| P2 | Q/S, M/N | Exception → Vorschlag → Freigabe (falls erforderlich) → bestehende Ausführung → Ergebnisprüfung/Audit. Versionierte Kampagnenvorlagen mit Aufgaben, DAG, Agenten, Artefakten, Rechten und Freigaben; Wiederverwendung ohne doppelte Jobs. |
| P3 | Q/S | Optionaler ClickUp-Adapter erst nach P1/P2 und gesonderter Entscheidung; OAuth/Scopes, Mapping, Idempotenz, Konfliktregeln, Audit, Disconnect; zunächst read-only, keine zweite autoritative Task-Engine; keine kostenpflichtigen Aufrufe. |

P0-Abnahme: vier KPI-Karten, feste aufklappbare Desktop-Sidebar, rechter einklappbarer Assistent, mobile Navigation gemäß Design, permanente STOP-/Workspace-Anzeige, Truth Layer, alle bisherigen Funktionen erreichbar. Alle API-Referenzen gegen reale Routen, Methoden, Schemas, Auth/RLS/Rollen/STOP/Freigaben prüfen. Lokaler Bericht nennt 27 Referenzen, 17 Renderer, 15+ Endpunkte und historische Phase-K-Tests; kein aktueller Laufzeitnachweis. Abweichung app.js 1657 vs. 2473 Zeilen durch Diff klären, nicht als bewiesenen Verlust behandeln. Fehlende DB/Session-Konfiguration als BLOCKED führen. Abschluss: OWNER_COCKPIT_FINAL_ACCEPTANCE.md mit SHA, Diff, Design-/API-Matrix, Screenshots, aktuellen Gates, Risiken und READY_FOR_PR_APPROVAL/BLOCKED/FAILED.

P1/P2-Abnahme: Quellenstatus korrekt, keine Cross-Workspace-Daten, keine doppelten Jobs bei Wiederholung, STOP/Budget/Rollen/Approval negativ getestet, Vorlagen versioniert und reproduzierbar, Ergebnisprüfung mit Evidenz. P3: Sandbox/Mock-Verträge, Konflikt- und Retry-Tests; Live-Zugang separat EXTERNAL_BLOCKED bis verifiziert. T prüft alle Pakete mit bestehenden Gates. Reihenfolge P0 → L.0/L.9/L.10 (nach Abhängigkeiten) → P1/P2 in zugeordneten Phasen → optional P3 → T. Keine zweite Queue, Scheduler, Agentenregistry, DB oder Freigabeinfrastruktur. STOP, Free-only und separate Freigaben bleiben unverändert.

## 2026-12-14 — Second Production (lokal)
Verbesserungen in N/P/L/S/T dokumentiert. Full-HD 1080x1920 portrait 30ssegmentiert lokal erfolgreich (Varianten-A); Audio weiterhin BLOCKED; keine Publishing- oder Produktionsfreigabe. PRODUCTION_QUALITY_VERIFIED bleibt false.

## Statusabgleich 2026-12-12 — Runtime und Fix-Triage

Main `9a8ba39138cd53b878672a7dbe22bbf956b49b46`, [CI 48600145932](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/actions/runs/48600145932): Migration, npm check, lint und isolierte Browser-Abnahme erfolgreich. Keine aktuelle Live-/lokale Runtime-Abnahme daraus ableiten. Historische JSON-Statusfelder bleiben als Evidenz erhalten; `currentVerification` trennt aktuelle Beobachtung davon.

Gemergt: #124–131 (Auth, STOP, AI readiness, Design-/Cloud-Plan, Agnes staging), #133–139 (ClipForge prerequisites, Archiv/Puffer, atomare Quota und Konkurrenztests). #132 geschlossen ohne Merge; #140 Audio-Roadmap separat im Draft. Keine produktive Provider-Aktivierung behaupten.

| Priorität | Prüf-/Fix-Paket | Abnahme |
| --- | --- | --- |
| P0 | Runtime-Health, STOP, Auth/RLS, tatsächliche Service-/DB-Verbindung read-only prüfen | SHA, Zeit, Health-Evidenz; fehlende Zugänge BLOCKED |
| P0 | N.9 Pfadcontainment, L.0 STOP/Memory/Free-only gegen aktuellen Code nachprüfen | reproduzierbarer Negativtest; Fix nur bei bestätigtem Defekt |
| P1 | N.8 Clipping-Verträge, N.10 Rechte, O.9 Attribution nachprüfen | reproduzierbarer Test und isolierter Fix-Branch |
| P1 | Owner Cockpit #132 Diff und L.10 Status abgleichen | aktuelle Browser-Evidenz und gesonderte Freigabe |
| P2 | ClipForge/Agnes/Audio/AAI nach bestehenden Gates | keine Aktivierung ohne Rechte, Ressourcen, STOP und Freigabe |

Vor Codefix: Befund, Reproduktion, Risiko, betroffene Dateien und Tests dokumentieren; Owner benachrichtigen; anschließend isolierten Fix beginnen. Kein Merge, Deployment, Publishing, Paid-Fallback oder Änderung produktiver Daten ohne gesonderte Freigabe. Keine zweite Runtime/Queue. Status aktuell: CI_VERIFIED / RUNTIME_NOT_VERIFIED.

## Erweiterung 2026-12-12 — UGC AI Audio Engine (music-cli Evaluation)

**Status: PLANNED / NOT_VERIFIED. Nur Architektur- und Roadmap-Vorschlag; keine Implementierung, Installation, Ausführung, Produktivfreigabe, kein Publishing und kein Merge.** Quelle: [luongnv89/music-cli](https://github.com/luongnv89/music-cli) (Python 3.12+, MIT für den Repository-Code; verwendete Modellgewichte, Musikoutputs, externe Dienste und Rechte separat prüfen). Hauptzuordnung: **Phase N — Advanced Creative Studio**; Querschnitt zu L.0/L.9, M.5, P, AAI/S und T. Die vorhandenen Phasen, Gates und Prioritäten bleiben unverändert.

### Produktziel und Grenzen

UGC-, Affiliate- und Clipping-Videos optional mit frei/lokal erstellter Hintergrundmusik, Jingles, Intros/Outros, Voiceovers und Soundeffekten versehen; Audiomix und Rechte-/Qualitätsprüfung in der **bestehenden** Medienpipeline durchführen. Creator Revenue nutzt wiederverwendbare Brand-Audio-Assets; KDP höchstens nach R.0-/Rechteprüfung für Buchtrailer bzw. Hörproben. Kein eigener Musikgeschäftsbereich, kein zusätzlicher Player/Daemon als Plattformservice, keine unkontrollierte YouTube-/Radio-Nutzung als Werbemusikquelle. Die music-cli-Studio-Beispiele verwenden zum Teil GMI Cloud/MiniMax samt API-Key; das ist **kein** freigegebener Free-only-Provider und wird nicht automatisch übernommen. Lokale AI-Extras benötigen große Downloads bzw. teilweise erhebliche GPU-/VRAM-Ressourcen; Hardware-Support bleibt bis Phase-P-Messung UNKNOWN/HARDWARE_BLOCKED.

### Architektur und Integrationsverträge (geplant, keine bereits implementierten Endpunkte)

- **Ein Workflow:** Cockpit/Clipping-Studio → bestehende Auth/Workspace/RLS, STOP, Budget und Approvals → **bestehende** `src/jobs.ts` → `src/engine.ts` → begrenzter Python-3.12-Audioadapter/FFmpeg → vorhandene `MediaSource`, `AssetVersion`, `MediaJob`, Qualitätssicherung und versionierte Artefakte. Keine zusätzliche Queue, kein Scheduler, kein weiterer Agent- oder Datenbank-Layer.
- **Prozessisolation:** Kein langlebiger globaler music-cli-Daemon pro Server. Python-CLI nur in sandboxed, ressourcenlimitierten, abbrechbaren, pro Workspace/Job isolierten Aufrufen; argv/Umgebungsvariablen ohne Secrets; kanonischer FFmpeg-Mix im bestehenden Produktionspfad. Adapter erst nach Signatur-/Dependency-/Supply-Chain-Prüfung auswählen. Im ersten Prototyp Audioartefakt erzeugen, nicht Playback in der CLI fernsteuern.
- **Eingabe/Ergebnis:** Versionierte, validierte AudioJob-Spezifikation mit Workspace, MediaJob/Asset-ID, Modus (music, voice, sfx, mix), Prompt, Zielsekunden, Sprache, Stil, Seed soweit unterstützt, Rechtequelle, Budget/Hardware-Grenzen, Idempotenzschlüssel; Ergebnis mit Hash, Provenance, Modell-/Lizenzversion, Laufzeitdaten, Fehlerstatus und Workspace-Media-Pfad. Keine ungeprüften Pfade oder frei gelieferten Shell-Kommandos.
- **UI:** Audio-Tab im bestehenden dunkellila Owner Cockpit/Creative Studio: Brief/Prompt, Genre/Mood, Länge, Stimme mit Consent, Lautstärke/Ducking, Preview, Fortschritt, Asset-Bibliothek, Rechtehinweis und Freigabe. UI zeigt nur von Backend belegte Zustände; kein Fake-Preview oder Fake-Job-Erfolg.
- **Geschäftsworkflow:** CEO/COO/Content-Agenten dürfen Vorschläge und Jobs gemäß bestehenden Skill-/Approval- und Runtime-Regeln vorbereiten; Publishing bleibt menschlich freigegeben. Performance-Vergleiche benutzen nur echte Analytics/Attribution, keine behauptete Audio-Wirkung.

### Vorgeschlagene N-Arbeitspakete (nach bestehenden N.8–N.10, nicht als abgeschlossen markieren)

| Paket | Umfang | Abnahme / Nachweis |
| --- | --- | --- |
| **N.11 Source & license audit** | music-cli-Code, Importpfade, lokale/Cloud-Features, transitive Dependencies, Modellgewichte, Output-Rechte und Sandbox prüfen; API-/CLI-Prototyp entscheiden. | Reproduzierbare Quellen-/Lizenzmatrix, Third-Party-BOM, Free-only-Entscheidung, dokumentierte Risiken; keine automatische Installation. |
| **N.12 Music generation** | Kurze, lokale Hintergrundmusik/Jingles/Loops über isolierten Adapter; vorhandene Artefaktverwaltung. | Echter generierter Test-Track mit Hash/Modellversion/Rechten; deterministische Fehler-/Quota-Zustände; kein Paid-Call. |
| **N.13 Voice & sound effects** | Lokale TTS/SFX-Eignung; Sprach- und Brand-Voice-Einwilligung; kein Stimmenklonen ohne Nachweis. | Positiv-/Negativtests für Consent und Lizenz; verständliches Audioartefakt; keine unautorisierte Stimme. |
| **N.14 Audio mix** | FFmpeg-Ducking, Loudness, Fade, Clip-Sync, optional Mehrspur-Export im vorhandenen Media-Pfad. | Reale MP4-Ausgabe, A/V-Synchronität, Lautheits- und Workspace-Pfadtests; keine Pipeline-Duplikate. |
| **N.15 Shared audio library** | Audio-Assets, Versionen, Brand-/Kampagnenzuordnung, Reuse-Rechte, Suche/Provenance. | RLS-Cross-Workspace-Negativtest, Rechteablauf/Revocation, Content-Hashes; Reuse nur autorisiert. |
| **N.16 Audio Studio UI** | Workflow in bestehenden Owner-Cockpit-Views und Clipping-Studio, responsive und truth-first. | E2E gegen echte Endpunkte, STOP/Approval/Fehler/Leerzustände, Dark-Purple-Design und mobile Prüfung. |
| **N.17 Autonomous audio skill** | Versionierter Skill für Musik-/Sprecher-/Mix-Vorschläge via bestehender Orchestrierung; keine zweite Agentenruntime. | Skill-Provenance, Audit/Replay ohne Seiteneffekte, Approval- und STOP-Negativtests. |
| **N.18 E2E, resource & security acceptance** | Gesamtdurchlauf Video → Audio → Mix → Quality Gate → Asset → Freigabe, P-Benchmarks, Free-only-, Lizenz- und Rechteprüfung. | Echter Clip in 9:16 inkl. Sound, keine Paid-Fallbacks, Ressourcen- und Abbruchtests; T-Gates unberührt. |

**Reihenfolge / Gates:** L.0 + L.9 (STOP, Budget, Skills), N.8–N.10 (bestehende Medienverträge/Pfad- und Rechtefehler) und M.5 (Rights) **vor** aktivierter Einbindung; N.11 zuerst als Read-only-Audit. P misst konkrete CPU/GPU/RAM/VRAM-Eignung vor N.12/N.13. Danach N.14–N.17, abschließend N.18 und T. Externes Publishing, Live-Accounts und Provider bleiben EXTERNAL_BLOCKED bis gesondert nachgewiesen/freigegeben. Kein PR oder Roadmaptext stellt eine Implementierungs- oder Merge-Freigabe dar.

# Deduplizierte Master-Roadmap nach Phase K (L–T)

Status: **PLANNED / NICHT IMPLEMENTIERT**. Diese Datei ist die
widerspruchsfreie, deduplizierte Fortschreibung von `MASTER_ROADMAP.md`
(Post-K-Abschnitt). Sie autorisiert keine Implementierung, keine
Produktivfreigabe, kein Deployment, kein Publishing und keine
kostenpflichtigen Provider.

Grundlage: `POST_K_INVENTORY_AUDIT.md`,
`AGENT_RUNTIME_GUARDRAILS_AUDIT.md`, `INTEGRATION_CAPABILITY_MATRIX.md`,
Freeze `1950ec57…`, Phase-K-Abnahmeberichte.

## 0. Dedup-Regeln (für alle Phasen verbindlich)

1. **Ein Runtime:** `src/jobs.ts` ist die einzige Queue; `src/engine.ts` der
   einzige aktive Consumer. Keine neue Queue, kein zweiter Scheduler,
   kein Cron-System, kein zweiter Worker-Prozess.
2. **Ein Agentenmodell:** `AgentDefinition` + `orchestration.ts` +
   `ai/agent-runtime.ts` bleiben die einzige Hierarchie. Keine zweite
   Agenten-Engine, keine parallele CEO-/COO-Implementierung.
3. **Eine Datenbank:** PostgreSQL/Prisma/RLS bleibt die einzige
   Bestands- und Auditquelle. Keine zweite App-DB, kein separates
   Memory- oder Skill-DB-System. Skills/Memory werden als neue Prisma-
   Modelle im selben Workspace-/RLS-Modell ergänzt.
4. **Ein Scheduler:** `/api/scheduler/run` und `/api/jobs/scheduler/run`
   werden in L.0 auf `/api/engine/tick` reduziert; alte
   `controller-*.sh`-Skripte werden in Q.5 entfernt. Neue Phasen fügen
   keine Aliase hinzu.
5. **Ein Krypto-/Secret-Pfad:** `api-integration-center/crypto.ts` bleibt
   die Primitive; `ApiCredential` und `PublishingAccountCredential`
   behalten ihre Getrenntheit, teilen aber Rotation/Revocation/Audit.
6. **Ein Browser-/MECE-Pfad:** `browser-gateway.ts` + `browser-runtime-host`
   + `.mece-control` bleiben Steuer-/Auditebenen. Kein zweiter Browserdienst.
7. **Geschäftsbereiche sind fachlich, nicht technisch getrennt:** UGC
   Affiliate, Clipping, Creator Revenue und Amazon KDP nutzen gemeinsame
   Jobs, RLS, Audit, Research, kreative und Finanzdienste. Keine eigene
   DB, Queue oder Agentenarchitektur je Bereich.
8. **Bestehendes wird verifiziert, nicht neu gebaut:** Jede Existenzprüfung
   ist erst Verifizierung, dann Erweiterung. Keine „Parallelimplementierung
   für den Fall, dass…".
9. **Statuswahrheit:** `LOCAL_IMPLEMENTED`, `LOCAL_VERIFIED`,
   `EXTERNAL_LIVE_VERIFIED`, `EXTERNAL_BLOCKED`, `HARDWARE_BLOCKED`,
   `NOT_MEASURED`, `APPROVAL_PENDING` bleiben getrennt. Lokale Tests sind
   niemals Live-Nachweise.

## 1. Abhängigkeitsgraph (kompakt)

```text
L (Skills/Memory/Replay) ──┬──> M (Creator/Brand)
                           ├──> N (Creative Studio)
                           ├──> O (Finance/BI)
                           ├──> R (KDP)
                           └──> S (Cross-Business)
P (Hardware/Modelle) ──> N, R, T
Q (Mobile/Lifecycle) ──> T
M, N, O, P ──> S ──> T
Externe Freigaben (OAuth, KDP, Hosting) ──> T
```

L ist die kritische Vorbedingung für echte Autonomie; P und Q sind
technisch unabhängig, aber beide nötig für T. R ist fachlich unabhängig,
aber abhängig von L, N, O und externer KDP-Rechtslage.

## 2. Phasen im Detail

### L — Agent Skill & Knowledge Ecosystem

- **Ziel/Nutzen:** Wiederverwendbare, versionierte Fähigkeiten und
  kontrolliertes Unternehmenswissen; Entscheidungen reproduzierbar und
  übertragbar machen.
- **Vorhandene Bausteine:** `AgentDefinition.capabilities`,
  `Department`/`OperationalPolicy`/`Insight`/`AuditEvent`,
  `src/self-improving.ts` (Patch-Review/Handoff), Zod-Output-Schemas,
  `withWorkspaceTransaction` + RLS.
- **Fehlend:** Skill-Registry, Versionen/Dependencies, Skill-Tests,
  Memory-Modell mit Provenance/Retention/ACL, Knowledge-Transfer,
  isoliertes Decision Replay, UI.
- **Abhängigkeiten:** L.0 vor allen; L.1–L.3 vor L.4–L.7; keine externe
  Freigabe nötig.
- **Security:** Workspace-Scope + RLS für alle Skill-/Memory-Rows;
  Bad-Version blockiert (Hash/Signatur), kein Patch-Auto-Apply, Replay
  darf keine Provider-/Publishing-/Zahlungs-Calls ausführen; Audit jedes
  Lese-/Schreibzugriffs auf Memory.
- **Free-only:** Keine bezahlten Embeddings/Modelle; nur lokaler oder
  freier Provider, harte Tagesbudgets.
- **Abnahme:** (1) jede Skill-Version eindeutig und geprüft, (2) ein
  ungültiges Upgrade wird abgelehnt, (3) Memory-Zugriff über
  Workspace-Grenze negativ getestet, (4) Replay erzeugt 0 externe
  Effekte, (5) ein Wissenstransfer zwischen zwei Agenten im selben
  Workspace nachweisbar, (6) 2× `qa:full` grün, Playwright/MECE/Frontend
  unverändert grün.
- **Tests:** `tests/skill-registry.test.ts`, `skill-versioning.test.ts`,
  `skill-evaluation.test.ts`, `enterprise-memory.test.ts`,
  `agent-replay.test.ts`, `knowledge-transfer.test.ts`,
  Cross-Workspace-Negativtests, `k4-governance.test.ts` erweitert.
- **Arbeitspakete:** L.0 Inventar/Dedup (Scheduler-Aliase entfernen);
  L.1 Registry; L.2 Version/Deps; L.3 Tests/Evaluation; L.4 Memory;
  L.5 Transfer; L.6 Replay/Simulation; L.7 UI; L.8 Abnahme.

### M — Creator Revenue & Brand Management

- **Ziel/Nutzen:** Channel- und Markenführung, Community/Sponsoring und
  cross-channel Wiederverwendung als eigener, aber geteilter
  Geschäftsbereich.
- **Vorhandene Bausteine:** `Creator`, `Brand`, `Campaign`, `ContentPost`,
  `/api/creators|brands|campaigns`, Affiliate-/Analytics-Routen,
  `Experiment`/`Insight`, Publishing-Accounts.
- **Fehlend:** Channel-Identitäten pro Plattform, Strategiegenerierung,
  Kommentar-/Community-Management, Sponsor-/Vertragsverwaltung,
  rights-aware Content-Reuse, eigenes Dashboard.
- **Abhängigkeiten:** L (Memory/Skills), O (Revenue-Zuordnung),
  externe Plattform-Zugänge für Live-Daten.
- **Security:** Öffentliche Antworten und Verträge nur nach Approval;
  Plattformregeln und Rechte (Lizenz/Quelle) nicht umgehen; Creator-
  Identität an echte Accounts binden; RLS.
- **Free-only:** Keine bezahlten Social-APIs; freie/lokale Modelle.
- **Abnahme:** (1) pro Kanal echte Identität plus Quelle,
  (2) kein Auto-Post ohne Freigabe, (3) Reuse nur mit Rechte-Nachweis,
  (4) Einnahmen aus realen Zeilen, Unbekanntes als `null`, (5) UI-Tests.
- **Tests:** `tests/creator-intelligence.test.ts` erweitert, `business-hub.test.ts`,
  `growth.test.ts`, `campaign-*`, `api-integrations-*`, E2E-Kanal-Workflow.
- **Arbeitspakete:** M.0 Inventar; M.1 Channels; M.2 Strategie;
  M.3 Community; M.4 Sponsoring; M.5 Reuse; M.6 Dashboard; M.7 Abnahme.

### N — Advanced Creative Studio

- **Ziel/Nutzen:** Zentrale, versionierte Medienbibliothek und
  professionelle, mehrsprachige Produktion ohne zweite Pipeline.
- **Vorhandene Bausteine:** `MediaSource`, `AssetVersion`, `MediaJob`,
  `src/video/clipping.ts` (FFmpeg/Scene-Detection/Export), `subtitles.ts`,
  `media-composition.ts` (Thumbnail/VTT/autoRankClips), `content-production.ts`,
  `quality-gate.ts`, `media-release.ts`, K.3-Videogenerator.
- **Fehlend:** zentrale versionierte Bibliothek mit Suche/Provenance,
  Avatare/Brand Voices mit Consent, visueller Workflow-Editor,
  Übersetzung/Dubbing/Mehrsprachigkeit, perzeptuelle Duplikaterkennung.
- **Abhängigkeiten:** L (Skills/Memory), P (Ressourcen), M (Rechte),
  extern geprüfte AutoClip-Kandidaten (optional).
- **Security:** Rechte-/Quellennachweis vor jedem Export; Avatar/Voice
  nur mit Einwilligung; `rightsStatus` darf nie UI-Hartcodierung sein;
  keine unautorisierte Livestream-Verarbeitung.
- **Free-only:** FFmpeg/Whisper und freie lokale Modelle; keine Paid-TTS/
  Paid-Video-APIs; Benchmark gegen Free-Baseline.
- **Abnahme:** (1) versionierte Medien mit Hash/Provenance, (2) Rechte-
  negativtests, (3) drei Seitenverhältnisse und echtes Artefakt,
  (4) Duplikat finding messbar, (5) keine Pipeline-Duplikate.
- **Tests:** `media-*`, `video-pipeline.test.ts`, `clip-ranking.test.ts`,
  `content-production.test.ts`, `quality-gate.test.ts`,
  `verify:media`, `verify:phase-g`, `phase-g-frontend.test.ts`.
- **Arbeitspakete:** N.0 Inventar; N.1 Bibliothek; N.2 Avatare/Voices;
  N.3 Editor; N.4 Sprachen; N.5 Duplikate; N.6 Rechte; N.7 Abnahme.

### O — Business & Financial Intelligence

- **Ziel/Nutzen:** Echte, nachvollziehbare Wirtschaftlichkeit statt
 Performance-Metriken und geschätzter Beträge.
- **Vorhandene Bausteine:** `AffiliateClick/Conversion/Link`,
  `AnalyticsSnapshot`, `PerformanceSnapshot`, `ExperimentMeasurement`,
  `src/affiliate.ts::summarizeAffiliateRevenue`, `src/k3-opportunity.ts`
  (`Fact` mit `NO_ROWS`), `/api/analytics/*`, `/api/affiliate/revenue`.
- **Fehlend:** Einnahmen-/Kosten-Ledger, operatives P&L, Profitabilität
  pro Kanal/Video/Buch, Prognosen mit Unsicherheit, Kampagnen-Simulator,
  Offer-Monitoring, Financial Agent.
- **Abhängigkeiten:** L (Memory), M/N/R (Datenquellen), Echte
  Plattform-/KDP-Reports für Ist-Werte.
- **Security:** Ist-Wert, Schätzwert und `unknown` getrennt speichern;
  keine fabrizierten Einnahmen; Lesezugriff workspace-scoped; Steuer-
  /Bankdaten nie in Frontend-Logs.
- **Free-only:** Keine bezahlten BI-/Forecast-APIs; lokale Statistik.
- **Abnahme:** (1) Ledger summiert nur echte Zeilen, (2) Prognosen tragen
  Intervall und Methode, (3) `null` bleibt sichtbar `—`, (4) keine
  Doppelzählung über Geschäftsbereiche, (5) P&L-Regressionstests.
- **Tests:** `tests/analytics.test.ts`, `affiliate.test.ts`,
  `k3-opportunity.test.ts`, `provider-analytics.test.ts`, neue
  `finance-ledger.test.ts`, `pnl.test.ts`, `forecast.test.ts`.
- **Arbeitspakete:** O.0 Inventar; O.1 Ledger; O.2 P&L; O.3 Profitabilität;
  O.4 Forecast; O.5 Simulator; O.6 Offer-Monitoring; O.7 Agent; O.8 Abnahme.

### P — Hardware & Model Orchestration

- **Ziel/Nutzen:** Ressourcenbewusste, freie Modellnutzung mit
  nachgewiesenen Benchmarks statt Annahmen.
- **Vorhandene Bausteine:** `src/phase-j-capacity.ts` (Disk/Quotas/
  Operations), `mcp-resource-limits.ts`, `mcp-cgroup-limits.ts` (PR #100),
  `mcp-filesystem-sandbox.ts`, Health-/Incident-Monitor,
  `src/ai/gateway.ts` (Budget/Modell-Allowlist).
- **Fehlend:** Hardware-Erkennung, CPU/GPU/RAM/VRAM-Monitoring,
  ressourcenbewusste Zuordnung, Model-Benchmarks, Qualitäts-/Speed-
  Vergleich, intelligentes Routing, verteilte Worker, Thermik-/Last-/
  Ausfalltests.
- **Abhängigkeiten:** L (Budget-/Skill-Sicht), N/O (Workload-Profile),
  Hardware-Zugriff; PR #100 Integration after approval.
- **Security:** cgroup-/Speicherlimits standardmäßig konservativ; keine
  Rechteausweitung durch Bench-Code; kein Paid-Fallback; STOP respektiert.
- **Free-only:** Ausschließlich freie/lokale Modelle, harte Tagessumme,
  Benchmarks mit `input=0/output=0`-Modellen.
- **Abnahme:** (1) echte Hardware-/Modellmessungen mit Datum, (2) kein
  bezahlter Provider im Pfad, (3) Lasttest ohne OOM/Leak, (4) Routing
  reproduzierbar, (5) Thermik/Power-Loss als `HARDWARE_BLOCKED` klar
  markiert, wenn nicht messbar.
- **Tests:** `phase-j-capacity.test.ts`, `mcp-resource-limits.test.ts`,
  `mcp-cgroup-limits.test.ts`, `services-doctor.test.ts`, neue
  `hardware-detection.test.ts`, `model-benchmark.test.ts`.
- **Arbeitspakete:** P.0 Inventar; P.1 Erkennung; P.2 Monitoring;
  P.3 Scheduling; P.4 Benchmarks; P.5 Vergleich; P.6 Routing;
  P.7 Worker; P.8 Last-/Thermiktests.

### Q — Mobile Control Center & Lifecycle

- **Ziel/Nutzen:** Bedienbare Freigaben/Alerts unterwegs und sichere
  Updates/Rollbacks ohne Runtime-Duplikate.
- **Vorhandene Bausteine:** SPA `public/app.js` (15 Views),
  `/api/approvals/*`, `/api/control/status`, `/api/system/*`,
  Backup-/Restore-Skripte, `docs/operations/RUNBOOK.md`,
  `workspace-erasure.ts`.
- **Fehlend:** responsive Control Center, PWA, mobile Alerts/Freigaben,
  geführter Onboarding, automatisches Update Management,
  Staging/Preflight/DB-kompatibler Rollback.
- **Abhängigkeiten:** L (Policy), O (Alerts), T (Release-Gates);
  keine neue Queue.
- **Security:** Mobile Freigabe ist eine echte, auditierte Entscheidung
  (kein Four-Eyes-Ersatz); Update-Signaturen, Rollback nur mit
  Kompatibilitätsprüfung; keine Secrets auf dem Client.
- **Free-only:** Keine kostenpflichtigen Push-/MDM-Dienste; lokale
  Benachrichtigungswege.
- **Abnahme:** (1) alle Freigaben vom Mobilgerät auditierbar, (2) Update
  mit Preflight und Rollback in Wegwerfumgebung bewiesen, (3) keine
  Runtime-/Scheduler-Duplikate, (4) Frontend-/Browser-Gates grün.
- **Tests:** `frontend-controls.test.ts`, `frontend-smoke.test.ts`,
  `e2e/*`, `phase-j-recovery-rollback.test.ts`, neue
  `mobile-approval.test.ts`, `update-preflight.test.ts`.
- **Arbeitspakete:** Q.0 Inventar; Q.1 Responsive; Q.2 PWA; Q.3 Alerts;
  Q.4 Onboarding; Q.5 Update Manager + Controller-Skript-Bereinigung;
  Q.6 Staging/Backup; Q.7 Rollback; Q.8 Abnahme.

### R — Autonomous Amazon KDP Business Department

- **Ziel/Nutzen:** Vierter Geschäftsbereich mit echter, regelkonformer
  Buchproduktion und abgerechneten Royalties — ohne Owner-Routinearbeit,
  aber mit zwingenden Freigaben.
- **Vorhandene Bausteine:** nur geteilte Infrastruktur: Research/
  Competitor-Scoring (`src/research-scoring.ts`, `k3-opportunity.ts`),
  Kreativ-/Video-/Content-Module, Quality Gate, Approval, Publishing-
  Account-/Credential-Modell (nicht KDP-spezifisch), Audit/RLS.
- **Fehlend:** komplett — KDP-Account/Credentials/Tax/Banking/MFA,
  Nischen-/Marktforschung, Portfolio-/Business-Case, Manuskript/
  Übersetzung, Illustrationen/Cover, Satz/PDF/EPUB, Editorial Jury,
  Compliance/AI-Disclosure, erlaubter Upload/Reconciliation,
  Bookshelf/Preise/SEO/A+, echte Royalty-Analyse, Self-Healing.
- **Abhängigkeiten:** L, N, O, P; **externe KDP-Regelwerk- und
  API-Zugangsprüfung (R.0) vor jeder Implementierung**. Kein
  angenommener öffentlicher Publishing-API-Zugang, keine Browser-
  Automatisierung gegen CAPTCHA/MFA, keine Massen-Uploads.
- **Security:** Owner-only für Identität/Steuer/Bank; KDP-ToS und
  AI-Offenlegung; keine gefälschten Rezensionen/Verkäufe; jede
  Veröffentlichung bleibt human-approved bis ausdrücklich und
  rechtskonform anders entschieden; RLS/Audit.
- **Free-only:** Freie lokale Modelle und Open-Source-Tools; keine
  kostenpflichtigen Schreib-/Bild-/Upload-Dienste ohne Freigabe.
- **Abnahme:** (1) gültige PDF/EPUB-Artefakte mit Provenance und
  Offenlegung, (2) Jury-Ergebnis gespeichert, (3) Compliance-Check
  gegen dokumentierte Regeln, (4) autorisierter Upload ohne Dubletten
  nachgewiesen (oder klar `EXTERNAL_BLOCKED`), (5) echte Royalties
  abgeglichen, (6) kein CAPTCHA/MFA-Bypass.
- **Tests:** R.0 machbarkeitsbericht; neue `kdp-compliance.test.ts`,
  `manuscript-qa.test.ts`, `book-export.test.ts`, `royalty-ingest.test.ts`,
  `kdp-idempotency.test.ts`, E2E mit Sandbox-/Testaccount.
- **Arbeitspakete:** R.0 Machbarkeit; R.1 Account; R.2–R.4 Forschung;
  R.5 Portfolio/Manuskript; R.6–R.8 Gestaltung/Export; R.9 Jury;
  R.10 Compliance; R.11 Publishing; R.12 Katalog; R.13 Marketing;
  R.14 Royalties; R.15 Self-Healing; R.16 Abnahme.

### S — Cross-Business Autonomy & Synergies

- **Ziel/Nutzen:** Gemeinsame Strategie und Ressourcenverteilung über
  vier Geschäftsbereiche, doppelte Zählung vermieden.
- **Vorhandene Bausteine:** `OrchestrationRun`/`DelegationRecord`/
  `OperationalPolicy`, CEO-/COO-Logik, K.3-Opportunity/Facts,
  Affiliate-Attribution, `KillSwitch`, `k4-governance.ts`.
- **Fehlend:** Shared Opportunity/Portfolio Strategy, CEO/COO-Budget-
  verteilung, Cross-Business-Reuse (Buchtrailer/Clips), doppelfreie
  Finanzzuordnung, exception-only Dashboard, cross-department
  Learning/Risk/Recovery-Tests.
- **Abhängigkeiten:** L, M, N, O, R; alle Freigaben der Teilphasen.
- **Security:** Getrennte Buchhaltung je Bereich, Rechte und
  Workspace-Grenzen bleiben erhalten; ein Kill-Switch gilt für alle;
  kein gegenseitiges Umgehen von Quoten/Freigaben.
- **Free-only:** Geteiltes Budget und gemeinsame freie Modell-Allowlist.
- **Abnahme:** (1) Portfolio-Entscheidung mit Audit und Quellen,
  (2) keine Doppelzählung von Revenue, (3) Kill-Switch-Test über alle
  vier Bereiche, (4) Reuse nur mit Rechtefreigabe, (5) negative
  Cross-Workspace-Tests.
- **Tests:** `company-agents.test.ts`, `k4-governance.test.ts`,
  `affiliate.test.ts`, `analytics.test.ts`, neue
  `cross-business-attribution.test.ts`, `portfolio-strategy.test.ts`.
- **Arbeitspakete:** S.0 Dedup; S.1 Strategie; S.2 Budget; S.3 Reuse;
  S.4 Finanzen; S.5 Dashboard; S.6 Recovery/Learning.

### T — Finale Produktionsabnahme (10/10)

- **Ziel/Nutzen:** Nachweisbare Produktreife — nicht behauptet, sondern
  gemessen und freigegeben.
- **Vorhandene Bausteine:** Phase-K-Gates (446/446, 2× `qa:full`,
  Playwright 9/9, MECE 30/30, Frontend 23/23, RLS 55/0, Secret-Scan 0),
  RUNBOOK, Restore-Drill, Backup-/Erasure-Verfahren.
- **Fehlend:** alle T.1–T.10 in Produktivumgebung; 7-Tage- und
  30-Tage-Controlled-Soak; echtes Betriebs-RPO/RTO; externe
  Live-Verifikation; Branch-Schutz; Freigabe.
- **Abhängigkeiten:** L–S abgeschlossen und abgenommen; externe
  Zugänge; Hardware; Freigabe durch Owner.
- **Security:** keine Produktivschreibaktion ohne Freigabe; STOP bleibt
  bis zur ausdrücklichen Aufhebung; Branch-Schutz und 4-Augen-Freigabe
  vor Merge/Release; kein Publishing ohne echte Autorisierung.
- **Free-only:** Keine kostenpflichtigen Provider im Regelbetrieb;
  Quoten werden gemessen und ausgewiesen.
- **Abnahme:** (1) vollständiges Inventar und MECE ohne offene Konflikte,
  (2) Frontend/API E2E, (3) Security/Privacy/Governance, (4) echter
  Restore mitgemessenem RPO/RTO, (5) 7-Tage-Soak mit 0 Datenverlust,
  (6) 30-Tage-Controlled-Trial mit echten, aber autorisierten Daten,
  (7) Wirtschaftlichkeitsbewertung, (8) RUNBOOK, (9) Freigabe.
- **Tests:** alle bisherigen Gates plus `qa:full` 2×, E2E, MECE,
  RLS/Secret-Scan, Last-/Soak-/Restore-Drills in Produktivnähe.
- **Arbeitspakete:** T.1 Inventar; T.2 MECE; T.3 E2E; T.4 Security;
  T.5 DR; T.6 7 Tage; T.7 30 Tage; T.8 Wirtschaftlichkeit;
  T.9 Handbuch; T.10 Freigabe.

## 3. Globale Gates vor jeder Phase

1. Aktuellen lokalen/remote Code, Branches, PRs, Schema, Migrationen,
   Tests und Roadmaps inspizieren; kein Status aus Dateinamen ableiten.
2. Jede Anforderung als IMPLEMENTED / PARTIAL / MISSING /
   EXTERNAL_BLOCKED / NOT_VERIFIED / HARDWARE_BLOCKED mit Pfad, Symbol
   und Test klassifizieren.
3. Bestehende Fähigkeiten zuerst verifizieren, dann erweitern; keine
   Duplikate anlegen (§0).
4. Jedes Arbeitspaket hat Ziel, Bausteine, Lücken, Abhängigkeiten,
   Security, Free-only, messbare Abnahme und Tests.
5. Gates: Typecheck, ESLint, Build, Vitest, Playwright, MECE,
   Frontend, 2× isoliertes `qa:full`, RLS-Audit, Secret-/Paid-Provider-
   Scan; keine Tests abgeschwächt.
6. STOP, Controller/Supervisor, Deployment, Publishing und Paid-Fallback
   bleiben bis zur ausdrücklichen Freigabe unverändert.
7. Externe Blockern werden separat geführt; lokale Verifikation ersetzt
   nie `EXTERNAL_LIVE_VERIFIED`.

## 4. Offene Blocker (unverändert)

| Blocker | Klasse |
|---|---|
| Echte YouTube-/TikTok-/Instagram-OAuth-Zugänge, App-Freigaben | EXTERNAL_BLOCKED |
| Echter API-Anything-Server, Firecrawl/AutoClip-Evaluation | EXTERNAL_BLOCKED / MISSING |
| KDP-Regelwerk/API-Zugang, Testaccount | EXTERNAL_BLOCKED |
| Ollama-Cloud-Quoten und -Kosten | NOT_MEASURED |
| Deployment-/Hosting-Zugänge, Branch-Schutz `main` | EXTERNAL_BLOCKED / APPROVAL_PENDING |
| PR #100 und alle Commit/Push/Merge-Aktionen | APPROVAL_PENDING |
| 24/7-Betrieb, Betriebs-RPO/RTO | NOT_MEASURED |
| Wake-on-LAN, Firmware-Power-Loss, garantierte Uptime | HARDWARE_BLOCKED |

Diese Roadmap endet bewusst ohne Versprechen von Terminen, Gewinnen oder
Release-Reife. Die nächste Handlung ist eine Freigabeentscheidung, nicht
eine Implementierung.

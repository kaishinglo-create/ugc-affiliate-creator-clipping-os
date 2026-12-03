# Phase M — Read-only Bestandsaufnahme, Deduplizierung und Implementierungsplan

Datum: 2026-12-01 · Status: **PHASE_M_ANALYSIS_COMPLETE / IMPLEMENTATION_NOT_STARTED**

Grundlage: `MASTER_ROADMAP_POST_K.md` §M (primärer Scope), `MASTER_ROADMAP.md/.json`,
`PROGRESS.json`, `docs/autonomous-build/STATE.md`, `PHASE_L_IMPLEMENTATION_PLAN.md`,
`PHASE_L_ACCEPTANCE.md`, `POST_K_INVENTORY_AUDIT.md`,
`AGENT_RUNTIME_GUARDRAILS_AUDIT.md`, `INTEGRATION_CAPABILITY_MATRIX.md`,
`PRODUCT_READINESS_REPORT.md` sowie direkter Code-/Schema-/Testbefund.

Phase M wird **nicht implementiert**. GitHub bleibt unverändert, STOP aktiv.

## 1. Scope aus der Roadmap (nicht neu erfunden)

Ziel: Channel- und Markenführung, Community/Sponsoring und cross-channel
Wiederverwendung als eigener, aber geteilter Geschäftsbereich (Creator Revenue
≠ UGC Affiliate ≠ Clipping ≠ KDP).

Arbeitspakete laut Roadmap: M.0 Inventar, M.1 Channels, M.2 Strategie,
M.3 Community, M.4 Sponsoring, M.5 Reuse, M.6 Dashboard, M.7 Abnahme.

Roadmap-Abnahme: (1) echte Kanalidentität plus Quelle, (2) kein Auto-Post ohne
Freigabe, (3) Reuse nur mit Rechte-Nachweis, (4) Einnahmen aus realen Zeilen,
Unbekanntes als `null`, (5) UI-Tests. Roadmap-Tests: `creator-intelligence`,
`business-hub`, `growth`, `campaign-*`, `api-integrations-*`, E2E-Kanal-Workflow.

## 2. Bestandsaufnahme

Status: IMPL = IMPLEMENTED, PART = PARTIAL, MISS = MISSING, DUP = DUPLICATE,
EXT = BLOCKED_EXTERNAL, HW = HARDWARE_BLOCKED, NV = NOT_VERIFIED.

| Bereich | Status | Vorhandene Implementierung (Beleg) | Lücke | Aktion |
|---|---|---|---|---|
| M.0 Inventar/Dedup | IMPL | dieses Dokument + Phase-L-Inventar/Acceptance | keine | erledigt |
| M.1 Channel-/Brand-Management | PART | `Creator` (name,email,niches,platforms), `Brand` (guidelines,tone), `Campaign`, `/api/creators|brands|campaigns`, `PublishingAccount(platform,accountKey)` | keine stabile, plattformgebundene Kanalidentität mit Quellen-/Verifikationsnachweis; keine Verknüpfung Brand↔Kanal↔Account | M.1 erweitert bestehende Modelle/Routen; keine neue Business-DB |
| M.2 automatisierte Kanalstrategie | PART | `strategy`-Department in `src/orchestration.ts`, `Insight`, `Experiment`, `src/k3-opportunity.ts`, L.1–L.4 Skills/Memory/Replay | keine kanalspezifische Strategiegenerierung aus echten Analytics-Zeilen, kein Perioden-/Budget-Zyklus | M.2 nutzt Agent Runtime + Skills + Memory, kein zweiter Planer |
| M.3 Community-/Kommentar-Management | MISS | kein Comment-/Community-Modell, keine Route, kein Test | vollständig fehlend | M.3 neu, workspace-scoped, RLS, Approval für öffentliche Antworten; EXT für Live-Kommentare |
| M.4 Sponsoring/Kooperationen | MISS | kein Sponsor-/Vertrags-/Deal-Modell | vollständig fehlend | M.4 neu, Verträge nur nach Freigabe; keine Finanzaktion ohne Approval |
| M.5 Cross-Channel Content-Reuse | PART | `ContentPost`, `MediaSource.rightsStatus`, `src/media-release.ts::assertClipReleased`, `src/phase-g-pipeline.ts`, Publishing-Adapters | kein geführter, rights-aware Reuse-Prozess pro Zielkanal | M.5 ergänzt Reuse-Entscheidung über bestehende Rechte-/Approval-Gates |
| M.6 Dashboard | PART | `public/app.js` Views `creators`, `campaigns`, `analytics`, L.7 Knowledge-Panel | kein dediziertes Creator-Revenue-/Channel-Dashboard mit truth-first Quellenlage | M.6 erweitert bestehende SPA, kein neuer Runtime-/MECE-Pfad |
| M.7 Abnahme | MISS | keine Phase-M-Abnahme | vollständig fehlend | am Ende mit eigenen Gates |
| Agent Runtime | IMPL | `src/ai/agent-runtime.ts`, `orchestration.ts`, `company-agents.ts` | keine | wiederverwenden, keine zweite Runtime |
| Queue/Scheduler | IMPL | `src/jobs.ts`, `src/engine.ts` | keine | wiederverwenden, kein zweiter Scheduler |
| Credentials/Accounts | IMPL | `ApiCredential`, `PublishingAccount`, `PublishingAccountCredential`, AES-GCM | echte Konten fehlen | wiederverwenden; EXT für Live-Verifikation |
| Audit/Approval/Kill-Switch | IMPL | `lib/audit.ts`, `Approval`, `k4-governance.ts`, `lib/security.ts` | keine | für öffentliche Antworten/Verträge/Reuse zwingend nutzen |
| RLS/Workspace | IMPL | `withWorkspaceTransaction`, 61 Workspace-Tabellen | neue M-Tabellen müssen RLS erhalten | Policy wie in Phase L |
| Skills/Memory/Replay (L) | IMPL | Skill-Registry/Versionierung/Evaluation, Enterprise Memory, KnowledgeTransfer, DecisionReplay | keine | M.2/M.5 darauf aufbauen, keine Duplikate |
| Research/Analytics | PART | `src/provider-analytics.ts`, `src/analytics-sources.ts`, `src/k3-opportunity.ts` | echte Plattformdaten fehlen | EXT; keine Fake-Umsätze |
| Browser/MECE | IMPL | `browser-gateway.ts`, `.mece-control`, 15 Tabs | keine | M.6 nutzt bestehende SPA, MECE bleibt Betrachter |
| Amazon KDP | MISS | kein Code (Phase R) | nicht in M | nicht vorziehen |

## 3. Deduplizierung — ausdrücklich nicht neu zu bauen

1. Keine zweite Agent-Runtime, kein zweiter Scheduler, keine zweite Queue.
2. Keine zweite Credential-Verwaltung: `PublishingAccountCredential` und
   `ApiCredential` bleiben die einzigen Secret-Pfade.
3. Keine zweite Browser-/MECE-Runtime; M.6 erweitert `public/app.js`.
4. Keine zweite Audit-/Approval-Engine; öffentliche Antworten, Verträge und
   Reuse gehen durch bestehende Approval-/Kill-Switch-Gates.
5. Kein zweites Memory-/Skill-/Replay-System: M.2 nutzt L.1–L.6.
6. Keine zweite Analytics-Schicht: M.6 liest bestehende Analytics-/Affiliate-
   Routen und zeigt `null`/`—` für Unbekanntes.
7. `Creator`/`Brand`/`Campaign` werden erweitert, nicht durch neue
   „Channel"-Modelle ersetzt, sofern die bestehenden Felder ausreichen.
8. Die vier Geschäftsbereiche bleiben fachlich getrennt; gemeinsam ist nur
   Plattform-Infrastruktur.

## 4. Atomare Arbeitspakete

Für jedes Paket: Ziel, vorhandene Implementierung, Lücke, wiederverwendete
Infrastruktur, Dateien, Datenmodell, API, UI, Agenten, Skills, Memory,
Security, Governance, Tests, Acceptance, Abhängigkeiten, externe Blocker,
Free-only.

### M.1 — Channel- und Brand-Management (`PLANNED`)

- **Ziel/Nutzen:** stabile, plattformgebundene Kanalidentität mit Quelle und
  Markenführung pro Kanal.
- **Vorhanden:** `Creator`, `Brand`, `Campaign`, `PublishingAccount`,
  `/api/creators|brands|campaigns`.
- **Lücke:** Kanalidentität + Verifikationsnachweis + Brand↔Kanal-Bindung.
- **Wiederverwendung:** PublishingAccount-Identity-Binding
  (`youtube-account-identity.ts`, `social-account-binding.ts`), RLS, Audit,
  Rollen. Keine neue Krypto.
- **Dateien/Modell:** Erweiterung `src/index.ts`, Prisma-Migration
  `ChannelProfile` (workspaceId, creatorId, publishingAccountId, platform,
  externalId, identityVerified, source, provenance Json, status), RLS.
- **API:** `GET/POST /api/channels`, `PATCH /api/channels/:id`,
  `POST /api/channels/:id/verify` (nur mit echtem Provider-Response).
- **UI:** Erweiterung `creators`-View; Status
  `not verified`/`external verification required`, nie `connected` ohne Probe.
- **Agenten/Skills/Memory:** Kanalprofil als Memory-Quelle mit Provenance;
  kein eigener Agent.
- **Security/Governance:** Workspace+RLS, Operator-Rolle, Audit, Kill-Switch,
  Approval für Änderungen an Identität, keine Secrets im UI.
- **Tests:** CRUD, Duplicate, Cross-Workspace, Rollen, Identity-Fail-Closed,
  Audit, UI-Status.
- **Acceptance:** jede Kanalidentität hat Plattform, externe ID und Quelle;
  ohne echte Verifikation bleibt `not verified`.
- **Abhängigkeiten:** M.0; L.4 (Memory); externe OAuth-Accounts für Live.
- **Externe Blocker:** `EXTERNAL_BLOCKED` für echte Konten/OAuth.
- **Free-only:** keine Paid-Social-APIs; lokale Datenhaltung.

### M.2 — Automatisierte Kanalstrategie (`PLANNED`)

- **Ziel/Nutzen:** nachvollziehbare Strategie je Kanal aus echten,
  gespeicherten Signalen, ohne Owner-Prompt im Regelbetrieb.
- **Vorhanden:** Strategy-Department, `Insight`, `Experiment`, K.3-Opportunity,
  L.1–L.6 Skills/Memory/Replay.
- **Lücke:** kanalspezifische Strategieerzeugung, Perioden-/Budgetregeln,
  Speicherung und Evaluation.
- **Wiederverwendung:** Agent Runtime, `runAgentTask`, Skills (versioniert/
  evaluiert), Memory, Replay zur Simulation; kein zweiter Planer.
- **Dateien/Modell:** `src/channel-strategy.ts`, `ChannelStrategy`-Tabelle
  (workspaceId, channelId, skillVersionId, horizon, inputDigest, plan Json,
  status, provenance, RLS).
- **API:** `POST /api/channels/:id/strategy`, `GET /api/channels/:id/strategy`.
- **UI:** Strategiepanel im `creators`-View mit Quellen und `not verified`.
- **Agenten/Skills/Memory:** ein bestehender `strategy`-Agent, eine
  versionierte/evaluierte Skill, Memory als Faktenquelle, Replay für Simulation.
- **Security/Governance:** RLS, Operator, Budget/Tageslimit aus AI Gateway,
  Kill-Switch, Audit, keine externen Effekte ohne Approval.
- **Tests:** Strategie deterministisch bei gleichem Input, Skill-Gate,
  Cross-Workspace, Budget, Audit, Replay ohne externe Calls.
- **Acceptance:** Plan verweist auf gespeicherte Fakten; unbekannte Werte
  bleiben `null`; keine Fake-Metriken.
- **Abhängigkeiten:** M.1, L.1–L.6, O (spätere Revenue-Zuordnung).
- **Externe Blocker:** echte Analytics-Daten `EXTERNAL_BLOCKED`.
- **Free-only:** freier/lokaler Provider, harte Quoten.

### M.3 — Community-/Kommentar-Management (`PLANNED`)

- **Ziel/Nutzen:** Kommentare und Community-Signale workspace-scoped
  verwalten, öffentliche Antworten nur freigegeben.
- **Vorhanden:** keine Domain; vorhanden sind Approval, Audit, Browser, RLS.
- **Lücke:** Comment-/Thread-Modell, Status, Antwortentwurf, Freigabe.
- **Wiederverwendung:** Approval-/Kill-Switch-/Audit-Infrastruktur,
  Browser-Gateway (nur mit Freigabe), Publishing-Adapters.
- **Dateien/Modell:** `CommunityComment` (workspaceId, channelId,
  externalId, author, body, sentiment Json?, status, replyDraft,
  approvalId, provenance, timestamps), RLS.
- **API:** `GET/POST /api/community/comments`,
  `POST /api/community/comments/:id/reply/request`,
  `POST /api/community/comments/:id/reply/decide`.
- **UI:** Panel im `creators`-View; `blocked`/`not verified` ohne Live-Zugang.
- **Agenten/Skills/Memory:** Entwurf durch bestehenden `growth`-Agent, Skill
  versioniert, Memory nur als Kontext, kein Auto-Post.
- **Security/Governance:** Approval zwingend für öffentliche Antworten,
  Plattformregeln, RLS, Audit, Rollen, keine Secrets.
- **Tests:** CRUD, Rollen, Cross-Workspace, Approval-Negativtest, Audit,
  kein direkter Plattform-Call ohne Freigabe.
- **Acceptance:** ohne Approval keine Antwort gesendet; echte Live-Antwort
  nur mit `EXTERNAL_LIVE_VERIFIED`.
- **Abhängigkeiten:** M.1; externe Plattform-Zugänge.
- **Externe Blocker:** `EXTERNAL_BLOCKED` für echte Kommentare/Antworten.
- **Free-only:** keine Paid-Moderation-APIs.

### M.4 — Sponsoring/Kooperationen (`PLANNED`)

- **Ziel/Nutzen:** Deals, Verträge, Konditionen und Status nachvollziehbar
  führen; keine Finanzaktion ohne Freigabe.
- **Vorhanden:** `Approval`, Audit, Rollen; keine Deal-Domain.
- **Lücke:** Sponsor-/Kooperationsmodell, Vertragsstatus, Beträge als Ist/Schätzung.
- **Wiederverwendung:** Approval, Audit, RLS, Rollen, bestehende
  cents-/null-Darstellung aus Affiliate-Modulen.
- **Dateien/Modell:** `SponsorshipDeal` (workspaceId, creatorId, channelId?,
  partner, status, terms Json, amountCents|null, currency|null, provenance,
  approvalId, timestamps), RLS.
- **API:** `GET/POST /api/sponsorships`, `PATCH /api/sponsorships/:id`,
  `POST /api/sponsorships/:id/approve`.
- **UI:** `creators`-View; Beträge `—` wenn unbekannt.
- **Agenten/Skills/Memory:** Vorschläge durch `growth`-Agent, Fakten aus Memory.
- **Security/Governance:** Verträge und Zahlungen nur nach Owner-Freigabe;
  keine externen Effekte; RLS/Audit; keine Secrets.
- **Tests:** Rollen, Approval, Cross-Workspace, `null`-Beträge, Audit.
- **Acceptance:** kein Status `paid` ohne echten Nachweis; keine Automatisierung
  von Zahlungen.
- **Abhängigkeiten:** M.1, Approval-Infrastruktur; O für Buchhaltung später.
- **Externe Blocker:** echte Verträge/Zahlungen `EXTERNAL_BLOCKED`.
- **Free-only:** keine Paid-Vertrags-APIs.

### M.5 — Rights-aware Cross-Channel-Reuse (`PLANNED`)

- **Ziel/Nutzen:** vorhandene Inhalte nur mit nachgewiesenen Rechten auf
  weitere Kanäle übertragen.
- **Vorhanden:** `ContentPost`, `MediaSource.rightsStatus`, `AssetVersion`,
  `src/media-release.ts::assertClipReleased`, Publishing-Adapters, Approval.
- **Lücke:** geführter Reuse-Entscheid, Zielkanalwahl, Rechte-/Quellenbindung
  pro Wiederverwendung.
- **Wiederverwendung:** Medien-Release-Gate, Checkliste/Nachweis, Approval;
  keine zweite Medienpipeline.
- **Dateien/Modell:** `ContentReuse` (workspaceId, sourceAssetId, targetChannelId,
  rightsEvidenceId, approvalId, status, provenance), RLS.
- **API:** `POST /api/content-reuse/request`, `GET /api/content-reuse`,
  `POST /api/content-reuse/:id/approve`.
- **UI:** `content`/`calendar`-Views mit `blocked`, `not verified`,
  `rights required`.
- **Agenten/Skills/Memory:** Vorschlag durch `creative`-Agent, Skill
  `rights_check` versioniert/evaluiert, Memory liefert Provenance.
- **Security/Governance:** Reuse ohne Nachweis blockiert; Approval vor
  Publishing; RLS/Audit; kein hartes `AUTHORIZED`.
- **Tests:** Rechte-Negativtest, Cross-Workspace, Approval, Audit, UI-Status.
- **Acceptance:** kein Reuse ohne Rechte-Nachweis; kein Auto-Post.
- **Abhängigkeiten:** M.1, L.1–L.4, bestehende Medien-/Publishing-Gates.
- **Externe Blocker:** echte Plattform-Rechte `EXTERNAL_BLOCKED`.
- **Free-only:** lokale Prüfung, keine Paid-Lizenzdienste.

### M.6 — Creator-Revenue-Dashboard (`PLANNED`)

- **Ziel/Nutzen:** einen wahrheitsgemäßen Blick auf Kanäle, Marken, Deals,
  Reuse und Einnahmen — ohne Fake-Werte.
- **Vorhanden:** SPA Views `creators`, `campaigns`, `analytics`, Phase-H/
  Phase-L Panels, `/api/affiliate/revenue`, `/api/analytics/summary`.
- **Lücke:** konsolidiertes Creator-Revenue-Panel mit pro Quelle Status.
- **Wiederverwendung:** `public/app.js`, bestehende Lade-/Fehlerpfade, L.7
  Truth-first-Muster (kein neuer Tab, keine Fehler→leere-Liste).
- **Dateien/Modell:** `public/app.js` (Erweiterung `creators`), keine neue DB;
  ggf. `GET /api/creator-revenue/summary` als read-only Aggregation.
- **UI:** explizite Zustände `connected`, `no data`, `error`, `blocked`,
  `not verified`, `external verification required`.
- **Security/Governance:** nur gelesene, workspace-scoped Daten; keine Secrets;
  Beträge `null` → `—`.
- **Tests:** `creator-intelligence.test.ts`, `business-hub.test.ts`,
  `frontend-controls`, E2E-Kanal-Workflow.
- **Acceptance:** keine Fake-Umsätze; keine von Phase M erfundenen Live-States.
- **Abhängigkeiten:** M.1–M.5; echte Revenue-Daten bleiben blockiert.
- **Externe Blocker:** echte Plattform-/Affiliate-Daten `EXTERNAL_BLOCKED`.
- **Free-only:** lokal, keine Paid-Dashboard-SaaS.

### M.7 — Phase-M-Abnahme (`PLANNED`)

- **Ziel/Nutzen:** lokale, evidenzbasierte Abnahme vor jeder GitHub-Integration.
- **Gates:** Typecheck, ESLint, Build, vollständige Vitest-Suite, neue M-Tests,
  Playwright/MECE/Frontend unverändert grün, RLS-Audit, Security-/Paid-Scan,
  Cross-Workspace-/Rollen-/Approval-Negativtests, 2× `qa:full`, Source-Freeze.
- **Abhängigkeiten:** M.1–M.6.
- **Externe Blocker:** keine für lokale Abnahme; Live-Verifikation separat.

## 5. Reihenfolge und Status

`M.0 DONE` → `M.1` → `M.2` → `M.3`/`M.4` → `M.5` → `M.6` → `M.7`.

Keine Implementierung in diesem Schritt. Kein Push/PR/Merge. Keine
Produktivfreigabe. STOP bleibt aktiv; separate Freigabe erforderlich, bevor
Phase M Code erhält.

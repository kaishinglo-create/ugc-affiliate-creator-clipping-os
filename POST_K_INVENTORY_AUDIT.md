# Post-K Inventory Audit — vollständiger Read-only-Bestand des UGC OS

Datum: 2026-12-02 · Branch `feature/phase-l`, HEAD
`d89b85329653571f467b974704531e661fa24970` · `main` = `origin/main` =
`20866bc02aff3fe94847d7472bfd106a65033e08`.

Freeze Phase K: `1950ec57084bc4573e89c09930145b4ce618fc5001fd9e1337f404783c2f6fc7`
(305 Dateien, `docs/testing/evidence/phase-k/source-freeze-k5-final.json`).
Freeze Phase L: `373ff469c8a92ea585be7dbbf97397f5d3daa5ea3a8897a20c3f1037a1c30772`
(323 Dateien, `docs/testing/evidence/phase-l/source-freeze-l-acceptance.json`).

**Read-only:** kein Push, PR, Merge, Commit-Code-Änderung, Deployment,
Publishing, Paid-Provider, externer Live-Call und kein Controller-Start.
`docs/completion/controller/STOP` ist aktiv; Controller/Supervisor und
`ugc`/`control` sind gestoppt (`bash scripts/services.sh status` → `pid=none`).
Die in diesem Auftrag erstellten Dateien sind Dokumentation
(`docs/**`, Root-`*.md`); sie liegen außerhalb der Freeze-Roots
`lib, prisma, public, scripts, src, tests, package.json, tsconfig.json`.

## 0. Methodik und Klassifikation

- `IMPLEMENTED`: echter Codepfad mit persistierter Wirkung, lokaler Testnachweis.
- `PARTIAL`: realer Kern vorhanden, aber Abdeckung/Ausführung/Automatisierung
  oder Live-Betrieb unvollständig.
- `MISSING`: kein Code, kein Schema, keine Route, kein Test (nur Roadmap-Text).
- `EXTERNAL_BLOCKED`: Code vorhanden, aber ohne echte Zugangsdaten/Freigabe
  nicht funktionsfähig nachweisbar.
- `NOT_VERIFIED`: vorhanden, aber in diesem Audit nicht belastbar prüfbar.
- `HARDWARE_BLOCKED`: setzt nicht vorhandene Hardware/Firmware voraus.
- `STOPPED`: vorhanden, aber durch STOP/Controller-Status bewusst nicht aktiv.

Testdateien allein sind kein Beweis. Die genannten Zahlen sind überwiegend
**dokumentierte lokale Gates** aus eingefrorenen Reports; dieser Audit hat die
Suite nicht erneut ausgeführt. Wo ein Mangel im Code selbst nachgeprüft wurde,
ist er als `verifiziert` markiert.

## 1. Phase-K-Finalisierung und „41 uncommittete Änderungen"

### 1.1 Working Tree und die 41 Pfade

`git status --porcelain` = **0 Zeilen**, `git diff --check` = Exit 0. Es gibt
zum Auditzeitpunkt **keine** uncommitteten Änderungen.

Die „41 Änderungen" sind historisch und belegbar:
`POST_K_INVENTORY_AUDIT.md:33-36` (Fassung vom 2026-11-30) nennt
„41 uncommittete Pfade (9 modifiziert, 32 untracked)" auf `a159c83`; mit dem
neuen Diagnosetool `docs/testing/tools/k5-id-accounting.ts` waren es 42 Pfade.
Diese Pfade wurden über PR #103 (Merge `84728dd`) und PR #104 (`20866bc`)
vollständig in `main` integriert. Die heutigen „32 Dateien" sind ein anderer
Datensatz: 11 lokale Commits auf `feature/phase-l` (7 Prisma, 7 `src`, 7
Tests, 1 `public`, 3 `docs`, 7 Root-Doku/JSON; +5.244/−4 Zeilen). Die Zahl 32
darf nicht mit den 32 untracked Pfaden von 2026-11-30 gleichgesetzt werden.

### 1.2 Freeze-Verifikation

| Freeze | Head | Dateien | Hash | Nachweis |
|---|---|---|---|---|
| Phase K final | `a159c83` | 305 | `1950ec57…` | `docs/testing/evidence/phase-k/source-freeze-k5-final.json` |
| Phase L Abnahme | `f8f9263` | 323 | `373ff469…` | `docs/testing/evidence/phase-l/source-freeze-l-acceptance.json` |

305 + 18 (6 Migrationen, 6 `src`-Module, 6 Testdateien) = 323 — intern
konsistent. Seit dem L-Freeze-Head `f8f9263` existieren nur die beiden
Dokumentations-Commits `e1ca8a6` und `d89b853`;
`git diff --stat f8f9263..HEAD -- lib prisma public scripts src tests
package.json tsconfig.json` ist leer. Der Freeze bleibt für den Code gültig;
jede spätere Codeänderung erfordert einen neuen Freeze und die betroffenen
Gates erneut.

### 1.3 Abnahmeberichte

| Bericht | Behauptung | Audit-Befund |
|---|---|---|
| `PHASE_K1_ACCEPTANCE.md` | RLS 55/0, Frontend 23/23, MECE 30/30, Playwright 9/9 | Dokumentiert; `rls-audit.json` vorhanden. Lokal, nicht produktiv. |
| `PHASE_K2_ACCEPTANCE.md` | PRs #81–102, 34/34, 430/430 | Mit GitHub-Verlauf konsistent; PR #100 heute geschlossen, nicht gemergt. |
| `PHASE_K3_ACCEPTANCE.md` | 433/433, echtes 1080×1920-Artefakt | `src/k3-opportunity.ts`, `src/k3-ab.ts`, `verify-k3-video.ts` vorhanden; **kein Live-Provider**. |
| `PHASE_K4_ACCEPTANCE.md` | Zentraler Governance-Gate, 437/437 | `src/k4-governance.ts::assertAutonomousAction` + 4 negative Tests vorhanden; Gate ist **nur** API-Check, nicht in autonomen Pfaden verdrahtet. |
| `PHASE_K5_ACCEPTANCE.md` | 446/446, Soak/Last/Restore | Evidenz vollständig; RPO/RTO korrekt `NOT_MEASURED`; Job-Differenz in §3.1. |
| `PHASE_K6_ACCEPTANCE.md` | Owner-only Erasure, 4/4 | `src/workspace-erasure.ts`, `tests/k6-workspace-erasure.test.ts` vorhanden. |
| `PHASE_K7_ACCEPTANCE.md` | Free-only, 5/5 | Ein `AIProvider`, keine Paid-SDKs; **Ollama Cloud ist aber ein Paid-Endpoint** — siehe §3.7 und Proxy-Report. |
| `PHASE_K8_ACCEPTANCE.md` | Gesamtabnahme, RUNBOOK | Konsistent; Produktivfreigabe offen. |
| `PHASE_L_ACCEPTANCE.md` | 474/474, 2× `qa:full`, 61/0 RLS | Konsistent mit `STATE.md`, `PROGRESS.json` und Freeze-JSON; keine Behauptung von Produktivfreigabe. |

Alle Berichten gemeinsam: **keine** Produktivfreigabe, kein 24/7-Betrieb,
keine externe Live-Verifikation. Widerspruchsfrei mit Ausnahme überholter
historischer Zwischenstände (`STATE.md` Phase-L-Zwischenstand „L.5–L.8 offen",
`PROGRESS.json` Top-Level-Status `phase_k_local_acceptance_complete_external_blocked`
trotz `GITHUB_INTEGRATED = true`) — diese sind als Historie gekennzeichnet.

### 1.4 Job-Differenz 6.863 / 7.556

Ergebnis: **keine fehlende und keine doppelte eindeutige Jobzeile**.

- `docs/testing/evidence/phase-k/soak-k5.json`: `created 6.863`,
  `claimed/completed 7.556`, `crashRecoveries 843`, `workerErrors 0`;
  Endzustand 6.713 `SUCCEEDED` + 150 `DEAD_LETTER`, 0 offene Jobs.
- Zählersemantik: `created` = eindeutige `createJob`-Zeilen;
  `claimed`/`completed` = Workflow-Ereignisse im Harness
  (`scripts/k5-queue-load.ts:109-112,170,183,233-242,281-289`).
- 150 Dead-Letter-Jobs mit `maxAttempts: 5` → 750 statt 150 Claims = **+600**.
  93 weitere Re-Claims betreffen später erfolgreiche Jobs
  (`recoverExpiredJobs`, `src/jobs.ts:294-337`). **600 + 93 = 693 =
  7.556 − 6.863**. Die 843 initialen Crash-Claims zählt der Harness nicht.
- Unabhängige ID-Buchhaltung: `docs/testing/evidence/phase-k/soak-id-accounting.json`
  (`docs/testing/tools/k5-id-accounting.ts`): Startbestand 0, 530 erzeugte =
  530 finale Zeilen, 527 eindeutig erfolgreich, 3 Dead Letter, 557
  Completion-Calls, 587 Versuche, 0 offene Jobs, 9/9 Prüfungen `true`,
  `outcome=passed`. Die 30 Completion-Differenz sind `completeJob`-Aufrufe auf
  bereits terminale Zeilen; die Attempt-Summe des Originallaufs ist nach
  Löschung des Wegwerf-Workspaces nicht rekonstruierbar (`NOT_MEASURED`).

### 1.5 PR #100, Branch, CI, GitHub

| Prüfung | Befund (GitHub live, read-only, 2026-12-02) |
|---|---|
| PR #100 `feature/k2-mcp-cgroup-limits` | **CLOSED**, Draft, `mergeable=CONFLICTING`, `mergeStateStatus=DIRTY`, 3 Dateien +25/−2, geschlossen `2026-11-30T22:56:58Z` als `superseded`; Checks `check`/`monitoring` SUCCESS. Nicht gemergt. |
| PR #103 | MERGED `2026-11-30T22:51:01Z`; PR-CI `46530264283`/`46530264235` SUCCESS; Post-Merge `46531114625` SUCCESS. |
| PR #104 | MERGED `2026-11-30T23:06:43Z`; finaler `main` `20866bc`. |
| Offener PR #80 | `docs/roadmap-firecrawl-selfhosted`, OPEN, `CONFLICTING`, unverändert seit 2026-11-29 — veralteter Roadmap-PR, vor neuen PRs klären. |
| Branch-Schutz `main` | **nicht konfiguriert** (REST API 404). |
| Merge-Konflikte `feature/phase-l` | **keine**: `git merge-base --is-ancestor main feature/phase-l` = true (Fast-Forward). Remote-Branch existiert nicht. |
| CI `feature/phase-l` | kein PR, kein Lauf; `ci.yml` triggert nicht auf diesen Branch-Namen, wohl aber `pull_request → main`. |
| CI finaler `main` | Run `46533571939` SUCCESS (`check`); in der Doku nicht als ID vermerkt. |

Vollständige, trocken geplante Integrationsvorbereitung:
`GITHUB_INTEGRATION_PLAN_POST_K.md` §11 (9 Schritte plus Abnahmekriterien).
Kein Schritt davon wurde ausgeführt.

### 1.6 Verifikation der Gesamtgates

`PHASE_L_ACCEPTANCE.md` §5 dokumentiert: Typecheck/ESLint/Build Exit 0;
Vitest **474/474 in 123 Dateien** (0 failed/skipped), 28 neue L-Tests;
Playwright **9/9**, MECE **30/30**, Frontend **23/23** (weiterhin 15 Tabs),
Medienregression PASS, RLS **61 Tabellen/0 Issues** mit `ugc_os_app`
(`superuser=false`, `bypassrls=false`), Security-Scan **594 Dateien/3 Werte/
0 Findings**, zwei isolierte `qa:full`-Läufe je 474/474, Exit 0, Watchdog aus.
Statisch bestätigt: 123 `tests/*.test.ts`, ~475 deklarierte Testfälle,
66 Prisma-Modelle (59 mit `workspaceId`), 56 Migrationsverzeichnisse + Lock
(= 57 „Migrationen"), 271 Routenregistrierungen in `src/index.ts`
(4.488 Zeilen), 73 Top-Level-`src/*.ts`.

## 2. Inventarmatrix

Kurzformen: IMPL = IMPLEMENTED, PART = PARTIAL, MISS = MISSING, EXT =
EXTERNAL_BLOCKED, NV = NOT_VERIFIED, HW = HARDWARE_BLOCKED, STOP = STOPPED.

| # | Funktion | Klasse | Code-/Schema-Beleg | Tests | Grenze / Befund |
|---|---|---|---|---|---|
| 1 | Auth, Workspace, RLS | IMPL | `lib/auth.ts`, `lib/db.ts:17-31` (`set_config('app.current_workspace_id')`), Migrations-Policies (`current_workspace_id()` 79×), 59 workspace-scoped Modelle | `workspace-isolation.test.ts` 5, `k2-rls-exceptions.test.ts` 4, `jobs-workspace-scope.test.ts` 6 | 61 Tabellen/0 Issues mit `ugc_os_app`; lokaler Superuser `u0_a304` umgeht FORCE RLS (AGENTS.md). |
| 2 | Durable Queue, Leases, Recovery, DLQ | IMPL | `src/jobs.ts:145,211,246,294,339,375,418,521,559,744,987` | `jobs.test.ts`, `jobs-hardening.test.ts`, `jobs-approval-regression.test.ts`, K.5-Harness | 30-min-Soak lokal; kein 24/7-Nachweis. |
| 3 | Engine/Scheduler | IMPL / PART (Dedup) | `src/engine.ts::runEngineTick/startEngine`; drei Alias-Routen `src/index.ts:2476,2483,2498`; `runSchedulerOnce` mit 7 Aliasen `src/jobs.ts:829-855` | `engine*.test.ts` | Kein zweiter aktiver Scheduler, aber unnötige Angriffsfläche; Engine prüft DB-Kill-Switch, **nicht** STOP-Datei. |
| 4 | Agent Runtime + AI Gateway | IMPL | `src/ai/agent-runtime.ts:6-107`, `src/ai/gateway.ts:44-207` (Advisory-Lock, Audit-Reservierung), Zod-Schemas | `ai-gateway.test.ts` 19, `deterministic-agent-output.test.ts` 1 | Gelabelte Fallbacks; `required` fail-closed. Deterministic Planner liefert nur Pläne. |
| 5 | CEO/COO/Department-Hierarchie | PART | `src/orchestration.ts:34,116-162,304-373`, `src/company-agents.ts:47-147`, `prisma/schema.prisma:722-940` | `company-agents.test.ts` 2, `orchestration*.test.ts`, `phase-i-deep.test.ts` 7 | Reale DB-Rows, aber code-fester 12-Task-DAG; CEO ist Success-Validator, keine Strategiebildung. |
| 6 | Agent-Skillbibliothek + Versionierung | PART (seit Phase L) | `src/skill-registry.ts`, `src/skill-versioning.ts`, `src/skill-evaluation.ts`, 6 neue Tabellen/Migrationen; `AgentDefinition.capabilities` unverändert | `skill-registry.test.ts` 4, `skill-versioning.test.ts` 5, `skill-evaluation.test.ts` 4 | Registry/Hash/Deps/Evaluation echt, aber **kein Laufzeitkonsument** von `ACTIVE`; Evaluation prüft JSON-Feldnamen, kein Verhalten; global mutierbarer Activation Guard. |
| 7 | Unternehmensgedächtnis | PART (seit Phase L) | `src/enterprise-memory.ts:19-229`, `EnterpriseMemory` mit Provenance/Retention/Visibility | `enterprise-memory.test.ts` 5 | `departmentKey` comes from Query-Input `src/index.ts:1485-1487,1515-1517`, nicht aus authentifizierter Agentenidentität; Purge nur manuell. |
| 8 | Agent Replay/Wissenstransfer | PART | `src/knowledge-transfer.ts`, `src/decision-replay.ts` (nutzt `validateCeoSynthesis`) | `knowledge-transfer.test.ts` 4, `decision-replay.test.ts` 4 | Transfer ist Audit-Intent-Ledger ohne Konsument; „Simulation" = CEO-Validator + `wouldRetry`, keine Policy-/Budget-Simulation. |
| 9 | Self-Healing | PART→IMPL (Proposal) | `src/self-healing.ts:638-1085`, `src/recovery-engine.ts`, `src/incident-monitor.ts` | `self-healing.test.ts` 14, `self-healing-api.test.ts` 1, `phase-j-recovery-rollback.test.ts` 2 | `applyHealing()` und `dispatchRecoveryWindow()` haben keinen Produktionsaufrufer; STOP blockt Recovery. |
| 10 | Self-Improving | PART | `src/self-improving.ts:94-312`, `src/improvement-engine.ts:19-68`, `improvement-review.ts` | `self-improving.test.ts` 6, `phase-i*.test.ts` | **Bug verifiziert:** `improvement-engine.ts:29` liest `title`/`summary`, Produzent liefert `reason` → 0 Tasks. Kein geschlossener Evaluationszyklus. |
| 11 | Browser-Integration + MECE | IMPL (lokal) | `src/browser-gateway.ts:51-716`, `browser-runtime-host/`, `.mece-control/server.mjs:204-226,1077-1357` | `browser-gateway.test.ts` 5, `browser-ssrf-hardening.test.ts` 3, `mece-runtime.test.ts` 2, `e2e/mece.spec.ts` 9, Browsercheck 30/30 | Sessions nur im Speicher (`browser-gateway.ts:371`); `/download` in beiden Hosts no-op; Chromium live `EXT`. |
| 12 | Google-/YouTube-OAuth | IMPL (lokal) / EXT | `api-integration-center/service.ts:41-107,676-813`, `catalog.ts:79-150`, `adapters.ts:307-350` | `api-integrations-oauth.test.ts` 8, `youtube-account-identity.test.ts` 2 | State/Cookie/PKCE geprüft; Cookie-HMAC teilt `SESSION_JWT_SECRET`; Decrypt-Fehler wird als `OAUTH_CLIENT_ID_REQUIRED` maskiert; keine App-Freigabe. |
| 13 | TikTok-/Instagram-Anbindung | IMPL (Code) / EXT | `catalog.ts:151-222`, `social-account-binding.ts:8-44`, `publishing-adapters.ts:693-846` | `social-account-identity.test.ts` 2, `publishing-adapters.test.ts` 11 (Injected Fetch) | Offizielle Adapter, keine Developer-Accounts; `PUBLISHING_LIVE_ADAPTERS=1` nicht belegt. |
| 14 | Multi-Account-Onboarding | IMPL (Struktur) / EXT | `prisma/schema.prisma:453-470,1168-1185`, `src/publishing.ts:858-932`, `src/index.ts:2044-2103` | `publishing-account-credentials.test.ts` 1, `publishing-adapters.test.ts` 11 | Kein geführter Wizard, keine echten Konten; `identityVerified` hart `false` in `accountCredentialStatus()`. |
| 15 | Credential Store + Token-Refresh | IMPL (lokal) | `api-integration-center/crypto.ts:12-118` (AES-GCM+AAD), `rotation.ts`, `service.ts:611-641,845-900`, `account-refresh-scheduler.ts` | `api-integrations-redaction.test.ts` 4, `credential-rotation-db.test.ts` 1, `account-refresh-*.test.ts` 4 | Refresh nur mit `ACCOUNT_REFRESH_ENABLED=1` + externem Cron; Rotation manuell per CLI; unkeyed Fingerprint. |
| 16 | MCP-Connector + API Anything | PART / EXT | `src/mcp-registry.ts` (1 Connector), `mcp-client.ts:53-205`, `src/discovery.ts:88-406`, `pilots/api-anything/server.mjs` (Cursor-No-op) | `mcp-*.test.ts` (8 Dateien), `discovery-*.test.ts` 9 | `DISCOVERY_MCP_SERVER` fehlt → `UNVERIFIED`; nur stdio; Tier-1-Scrape, kein Live-Nachweis. |
| 17 | Kontogebundenes Publishing | IMPL (lokal) / EXT | `src/publishing.ts:132-193,641-816,962-1742`, `publishing-adapters.ts`, `/api/approvals/*` | `publishing.test.ts` 7, `phase-h-*.test.ts` | Kein automatischer Background-Publisher (manuell `/process`); unbekannte Uploads nicht auto-retried; **`/api/approvals/:id/decide` erlaubt jeden Member** (`src/index.ts:1138-1145`), keine UI-Freigabetaste. |
| 18 | UGC Affiliate | IMPL (lokal) / PART | `prisma/schema.prisma:171-223,375-447`, `src/affiliate.ts:13-442`, `/api/affiliate/*` | `affiliate.test.ts` 4, `analytics-sources.test.ts` 5 | Ledger/HMAC/Webhook echt; keine Netzwerk-API-Adapter (`catalog.ts:311-329`), kein echter Payout. |
| 19 | Clipping | IMPL (Backend) / PART (UI) | `src/video/clipping.ts:342-690`, `clip-ranking.ts`, `media-composition.ts`, `phase-g-pipeline.ts` | `video-pipeline.test.ts` 14 (Test-Doubles), `media-api.test.ts` 4 | **Verifiziert:** `public/app.js:811,822,798-805` passt nicht zum Backend-Vertrag (`{basename,file}` vs `{name,contentBase64}`; `{name,language}` vs `clips[]`+`sourceName`; `result` vs `payload.result`); Tests mocken die falschen Verträge. |
| 20 | Creator Revenue | PART | `prisma/schema.prisma:503-584`, `/api/creators|brands|campaigns`, `src/affiliate.ts:359-442` (`byCreator`) | `creator-intelligence.test.ts` 2, `business-hub.test.ts` 1 | Kein `/api/creator-revenue/summary`, kein Kanal-/Payout-Modell; Community/Sponsoring MISSING. |
| 21 | Medienproduktion/-bibliothek | PART | `src/media-ingest.ts`, `media-download.ts` (IP-Pinning), `media-composition.ts`, `media-release.ts`, `media-workspace.ts` | `media-*.test.ts` (9 Dateien) | Keine zentrale versionierte Bibliothek; Scratch-Files ohne TTL; **`/api/quality/evaluate` akzeptiert beliebigen absoluten Pfad** (`src/index.ts:3233-3241`, `quality-gate.ts:46`). |
| 22 | AutoClip / Firecrawl / Awesome-Selfhosted | MISS | Nur `MASTER_ROADMAP.md:253-255`, `MASTER_ROADMAP.json`, `PHASE_K_PREPARATION.md`; null Treffer in `src/lib/prisma/public/tests` | — | Kein Adapter/Installer/Benchmark; `autoRankClips` ist eigene Heuristik, nicht AutoClip. PR #80 (Roadmap) offen/konfliktierend. |
| 23 | Amazon-KDP-Automatisierung | MISS | Kein `kdp|kindle|amazon`-Symbol in Code/Schema/UI/Tests; nur Roadmap R.0–R.16 | — | Keine ToS-/API-Machbarkeitsprüfung. |
| 24 | Business Intelligence | PART | `src/analytics-sources.ts:27-316` (truth-first), `/api/analytics/*`, `src/k3-opportunity.ts`, `src/research-scoring.ts` | `analytics-sources.test.ts` 5, `analytics.test.ts` 2, `k3-opportunity.test.ts` 3 | Kein Ledger/P&L/Forecast; **Bug verifiziert:** `k3-opportunity.ts:126` select ohne `id` → `byContent` immer `unattributed`; Dual-Pfad `/api/analytics/summary` vs `/sources`. |
| 25 | Hardware-/Ressourcenmanagement | PART / HW | `src/phase-j-capacity.ts`, `mcp-resource-limits.ts`, `mcp-cgroup-limits.ts:13-40` | `phase-j-capacity.test.ts`, `mcp-*.test.ts` | Alles opt-in; `systemd-run` argv enthält volle Env (`mcp-cgroup-limits.ts:28-38`) → Prozesslist-Leak; keine GPU/Thermik/Wake-on-LAN. |
| 26 | Free-only-Kompatibilität | PART / EXT | Keine Paid-SDKs in `package.json`; `src/ai/provider.ts:37,46-56` → `https://ollama.com/api/chat`; `src/ollama.ts`; `scripts/free-models.json` (nur Controller/Katalog, nicht Gateway); catalog: „Ollama Cloud is a paid service" | `k7-free-only.test.ts` 8, `ollama-security.test.ts` | Kein stiller Wechsel, 402 ehrlich, aber **Runtime-Pfad nutzt Paid-Endpoint**; 7 `.opencode/agents/*.md` pinnen `ollama-cloud/beam`; externe Quoten `NOT_MEASURED`. |
| 27 | Frontend (15 Views) | PART | `public/index.html`, `public/app.js` (2.700+ Zeilen), L.7-Wahrheitspanel `app.js:353-410` | `frontend-controls.test.ts` 12, `phase-g-frontend.test.ts` 4, `e2e/*`, Akzeptanz 23/23 | Hartes `rightsStatus:"AUTHORIZED"` (`app.js:1275,1277`), `highlights: []` (`:1272`), Fallback-Nullen statt `—`, toter `add-workflow`-Handler (`:1395`), OAuth-Redirect ohne Host-Allowlist (`:1326`). |
| 28 | Privacy, Erasure, Governance | IMPL / PART | `src/data-governance.ts`, `workspace-erasure.ts`, `k4-governance.ts`, `lib/security.ts`, `lib/audit.ts` | `k6-workspace-erasure.test.ts` 4, `k4-governance.test.ts` 4 | Owner-only Erasure; kein Four-Eyes; K4-Check akzeptiert `requireApproval:false` und freies `budgetCap` (`index.ts:3586-3587`), Budget count-then-write (TOCTOU). |
| 29 | Docs, RUNBOOK, CI-Evidenz | IMPL / NV | `docs/operations/RUNBOOK.md`, `docs/security/*`, K/L-Reports, `.github/workflows/ci.yml` | 3 Workflows; CI-IDs historisch grün | Kein CI für `feature/phase-l`; Branch-Schutz fehlt; Doku-Status teilweise überholt. |

## 3. Mockdaten, Platzhalter, funktionslose UI, Sicherheitslücken, Duplikate

1. **Clipping Studio gegen echte API funktionslos** (verifiziert, §2 Nr. 19):
   drei Verdrahtungsfehler in `public/app.js:798-805,811,822`; die Tests
   `tests/frontend-controls.test.ts:341-389` mocken die falschen Verträge und
   verdecken den Fehler. Höchste Priorität für Phase N.
2. **`/api/quality/evaluate` Pfad-Escaping** (verifiziert): beliebiger absoluter
   `clipPath` → `ffprobe` + persistierter `QualityReport`; kein
   `workspaceMediaPath`-Containment. Kein Test. Priorität N/P.
3. **`revenueFeedback()` Attribution kaputt** (verifiziert):
   `src/k3-opportunity.ts:126` ohne `id`, `:132` vergleicht `row.id` → alle
   Provisionen `unattributed`; `k3-opportunity.test.ts` prüft nur
   `estimates === null`. Priorität O.
4. **`refreshImprovements()` No-op** (verifiziert): `improvement-engine.ts:29`
   erwartet `title`/`summary`, `self-improving.ts` liefert `reason`; keine
   Improvement-Tasks aus echten Vorschlägen. Priorität L/S.
5. **STOP kein globaler Runtime-Stopp**: `src/engine.ts:303` und
   `src/orchestration.ts` prüfen nur den DB-Kill-Switch; STOP-Datei wirkt nur in
   `recovery-engine.ts:78-83`, `k4-governance.ts:37`. Priorität L.0.
6. **Phase L storage-first**: `SkillVersion.status=ACTIVE`,
   `EnterpriseMemory`, akzeptierte `KnowledgeTransfer` haben keine
   Laufzeitkonsumenten; Evaluation prüft Feldnamen, nicht Verhalten; globaler
   `setActivationGuard/resetActivationGuard`. Priorität L.9.
7. **Memory-ACL**: `departmentKey` aus Query-Param, nicht aus Agentenidentität
   (`src/index.ts:1485-1487,1515-1517`). Priorität L.9.
8. **K4-Gate**: Aufrufer darf `requireApproval:false` und `budgetCap` setzen;
   TOCTOU in `k4-governance.ts:62-70`. Priorität L.0.
9. **Approval-Schwächen**: `/api/approvals/:id/decide` nur Membership, keine
   Operator-Rolle; Frontend bietet nur „Revoke", kein Approve/Reject.
   Priorität Q; kein Four-Eyes.
10. **Browser no-op**: `/download` in beiden Hosts liefert `size:0`, keine
    Bytes; Sessions in-memory. Priorität Q/N.
11. **UI-Ehrlichkeit**: hartes `rightsStatus:"AUTHORIZED"`, `highlights: []`,
    Fallback-Nullen statt `—`, absolute Aussage „Frontend connected to backend
    API" (`public/app.js:457`), Legacy-Text widerspricht `liveAdapter:true`
    (`:763-764`). Priorität L.7/N.6/M.6.
12. **Sicherheitsreste**: unkeyed Credential-Fingerprint; OAuth-Cookie teilt
    `SESSION_JWT_SECRET`; Decrypt-Fehler maskiert; MECE `process.kill(-pid)`
    widerspricht eigenem Kommentar; Frontend-OAuth-Redirect ohne
    Host-Allowlist; mcp-cgroup Env-in-argv; keine echte OS-Sandbox;
    Audit-Rows nicht manipulationssicher; `engine.ts:220-231` verschluckt
    Audit-Fehler. DNS-Rebinding/Symlink-Realpath nicht vollständig gehärtet.
13. **Duplikate**: Drei Scheduler-Alias-Routen + sieben `runSchedulerOnce`-Aliase
    + externe Controller-Skripte; zwei AI-HTTP-Pfade mit zwei Tagesbudgets
    (`ai_request`/`ollama_request`); `AgentTask` vs `OrchestrationTask`; drei
    Agent-Registries; zwei Queue-Konzepte (DB-Job vs Controller-Journal); drei
    Credential-Resolver; zwei Browser-Hosts; `/api/analytics/summary` vs
    `/sources`; `revenueFeedback` vs `summarizeAffiliateRevenue`;
    Legacy-`/api/integrations` vs API Integration Center; drei Discovery-Pfade.
    **Kein zweites aktives Runtime-System**, aber erhebliche
    Konsolidierungsschuld.
14. **Externe Blockaden** (keine App-Bugs): keine OAuth-App-Freigaben, keine
    Plattformkonten/Tokens, kein MCP-Server, kein öffentlicher Host, keine
    Deployment-Credentials, keine echten Quoten, keine Hardware-Funktionen.
15. **Branch-Schutz fehlt**, PR #80 offen/konfliktierend, Phase L nicht gepusht.

## 4. Ergebnis

Phase K ist **abgeschlossen und GitHub-integriert**; die 41 historischen
uncommitteten Pfade sind restlos in `main` übernommen, die Job-Differenz ist
vollständig erklärt, Freeze und Abnahmen sind konsistent. Phase L ist lokal
abgenommen, aber **nicht** nach GitHub integriert; Phase M ist Analyse ohne
Implementierung. Der Bestand ist lokal technisch breit umgesetzt und
umfangreich getestet, aber **nicht produktionsreif**: Skills/Memory/Replay sind
noch ohne Laufzeitwirkung, vier echte Bugs und mehrere Sicherheitslücken sind
offen, externe Live-Nachweise fehlen vollständig. Bewertung:
`PRODUCT_READINESS_REPORT.md`; deduplizierte Fortschreibung:
`MASTER_ROADMAP_POST_K.md`.

## 5. Post-L-Reparaturpaket (2026-12-03, uncommitted) — Befund-Update

Status: **POST_L_REMEDIATION_LOCAL_ACCEPTANCE_COMPLETE**, Branch
`feature/phase-l`, HEAD `1b50efa…`, `origin/main` = `68de13a…`; 35 modified +
3 untracked, absichtlich uncommitted (kein Commit/Push/PR/Merge). STOP aktiv.
Verifikation: `tsc`/`eslint`/Build je 0, **519/519 Tests in 129 Dateien**,
**2× qa:full PASSED** (`qa-full-2026-12-03T01-03-56-833Z-11053`,
`qa-full-2026-12-03T02-13-49-532Z-20226`); ein Zwischenlauf scheiterte nur am
Claim-Race des neuen Media-STOP-Tests und wurde behoben.

Aktualisierung der §3-Findings:

| §3 | Befund | Stand 2026-12-03 |
|---|---|---|
| 1 | Clipping Studio gegen echte API funktionslos | **behoben** — `public/app.js` an echte Verträge (Upload `{name,contentBase64}`, Job `sourceName+clips[]`, Result `payload.result.items/transcription`, durationMs→s); Test-Verträge korrigiert; statischer FE/BE-Vertragstest `tests/fe-be-contract.test.ts` (102 Calls/269 Routen, 0 Fehler). |
| 2 | `/api/quality/evaluate` Pfad-Escaping | **behoben** — `assertWorkspaceMediaPath` mit `realpath` für Basename und absolute Pfade (Symlink-Flucht → 400), Report speichert Basenamen; `tests/quality-route.test.ts` (5/5: `/etc/passwd`, `../`, Basename-Symlink, absoluter Symlink, leerer Pfad). |
| 3 | `revenueFeedback()` Attribution kaputt | **behoben** — `clickId`-Attribution, `unattributed`-Bucket, Provision nur `approved`/`paid`; `tests/k3-opportunity.test.ts` (+1, 530 Cent). |
| 4 | `refreshImprovements()` No-op | **behoben auf Branch-HEAD** (L9-Commit `1b50efa`); Regression `tests/phase-i.test.ts` (+1: Persistenz + Idempotenz). |
| 5 | STOP kein globaler Runtime-Stopp | **behoben** — `stopGateActive()`/STOP-Checks jetzt in `discovery`, `media-download`, `publishing`, `claimJobById`, Phase-G-Preflight, `recoveryStopped()` ohne Fenster, `refreshStopped()`, Media-Prozess; Engine/Orchestration auf HEAD. Nachweise: `tests/stop-gate.test.ts` (7/7), `tests/media-jobs.test.ts` (STOP mid-run → `cancelled`). |
| 6 | Phase L storage-first / keine Laufzeitkonsumenten | **auf Branch-HEAD beantwortet** (L9: Runtime-Konsum von Skills/Memory/Transfers/Replay; `skill-*`, `knowledge-transfer`, `decision-replay` grün in qa:full). |
| 7 | Memory-ACL aus Query | **behoben** — Sichtbarkeit aus authentifizierter Rolle; `supersedeMemory` erzwingt dieselbe Regel (Scope-Negativfall → `null`), `tests/enterprise-memory.test.ts` (+1). |
| 8 | K4-Gate aufrufersteuerbar / TOCTOU | **behoben** — Kill-Switch-Recheck vor dem Reservierungs-Write, Approval-Workspace-Binding, Cap-Race → genau 1 Gewinner, `tests/k4-governance.test.ts` (+2). |
| 9 | Approval-Schwächen (keine Operator-Rolle) | **serverseitig behoben** — `requireOperatorRole` auf Memory POST/supersede/purge, Approvals decide, Orchestration-Approve, Browser-Control-Approve; `tests/member-role-403.test.ts` (6/6). Frontend-Approve/Reject-UI und Four-Eyes bleiben offen. |
| 10 | Browser no-op / Sessions in-memory | **offen** (nicht Teil des Pakets). |
| 11 | UI-Ehrlichkeit | **teilweise** — Rechte kommen jetzt als gespeicherte Fakt statt Assertion in die Pfade (`mediaRightsStatus`/`assertMediaRights`/`registerDerivedMedia`, Release + Quality-Gate); übrige UI-Texte/Fallback-Nullen offen. |
| 12 | Sicherheitsreste | **offen** — ergänzt um behobene Teile: Symlink-Realpath vollständig gehärtet (B2), K4-TOCTOU behoben; Audit-Hashkette, Env-in-argv, Four-Eyes, OAuth-Host-Allowlist u. a. bleiben offen. |
| 13 | Duplikate/Konsolidierungsschuld | **offen** — aber AI-Budget-Pfade vereinheitlicht (`reserveRequest`/`ai_request` für Chat + Agent); Scheduler-Aliase/`src/ollama.ts`-Dublette unverändert. |
| 14/15 | Externe Blockaden, Branch-Schutz/PR #80 | **unverändert offen** (kein Push/PR in diesem Auftrag). |

Zusätzlich behoben: TikTok Desktop-OAuth als striktes Opt-in
(`TIKTOK_OAUTH_MODE`, fail-closed, hex-S256-PKCE, Loopback-Redirect,
`.env.example` dokumentiert) — bestehende Web-Verbindungen unberührt.

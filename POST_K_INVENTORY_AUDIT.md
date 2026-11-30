# Post-K Inventory Audit — vollständiger Read-only-Bestand des UGC OS

Datum: 2026-11-30 · Branch `main` · HEAD/`origin/main` `a159c83bf8d772ce391ffeb4bf2185f6807fd859`
Freeze: `1950ec57084bc4573e89c09930145b4ce618fc5001fd9e1337f404783c2f6fc7` (305 Dateien,
`docs/testing/evidence/phase-k/source-freeze-k5-final.json`).

Dieses Dokument ist eine **Bestandsaufnahme**, keine Freigabe. Es wurden keine
 externen Live-Calls, keine Veröffentlichung, kein Deployment, kein Push, kein
Merge und kein kostenpflichtiger Provider ausgeführt. Controller und
Supervisor sind nicht laufend; `docs/completion/controller/STOP` ist aktiv.
Der Browser-Dienst auf Port 3200 blieb unverändert (keine Authentifizierung
vorgenommen).

## 0. Methodik und Klassifikation

- `IMPLEMENTED`: echter Codepfad mit persistierter Wirkung, lokaler Testnachweis.
- `PARTIAL`: realer Kern vorhanden, aber Abdeckung/Automatisierung/Live-Betrieb
  unvollständig.
- `MISSING`: kein Code, keine Route, kein Schema, kein Test im Repository
  (nur Roadmap-Text).
- `EXTERNAL_BLOCKED`: Code vorhanden, aber ohne echte Zugangsdaten/Freigabe
  nicht funktionsfähig nachweisbar.
- `NOT_VERIFIED`: vorhanden, aber in diesem Audit nicht belastbar prüfbar
  (keine Messung, kein Live-Zugang, kein Produktivbetrieb).
- `HARDWARE_BLOCKED`: setzt Hardware/Firmware voraus, die nicht vorhanden ist.

Testdateien allein sind kein Beweis; wo Tests zitiert werden, sind sie dem
jeweiligen Modul zugeordnet, aber in diesem Audit **nicht erneut gelaufen**
(Ausnahme: der neue ID-Abgleich, Abschnitt 3). Gate-Zahlen stammen aus den
eingefrorenen Abnahmeberichten und sind als *dokumentierte lokale Gates*
gekennzeichnet.

## 1. Prüfung der 41 uncommitteten Änderungen und des Freeze

Ausgangslage beim Audit-Beginn: 41 uncommittete Pfade (9 modifiziert, 32
untracked). Durch den neuen, bewusst außerhalb der Freeze-Roots liegenden
Diagnose-`docs/testing/tools/k5-id-accounting.ts` sind es jetzt 42 Pfade
(33 untracked). `git diff --check` = 0, `HEAD == origin/main`.

| Gruppe | Pfade | Befund |
|---|---|---|
| Roadmap/Status | `MASTER_ROADMAP.md/.json`, `PROGRESS.json`, `docs/autonomous-build/STATE.md` | Nur Dokumentation; keine Runtime-Wirkung. |
| K.1–K.4-Doku | `PHASE_K1_ACCEPTANCE.md`, `K2`, `K3`, `K4`, `PHASE_K1_CLOSEOUT.md` | Abnahmeberichte, keine Codeänderung. |
| K.5–K.8-Doku | `PHASE_K5..K8_ACCEPTANCE.md`, `docs/operations/RUNBOOK.md`, `docs/security/*`, `docs/testing/evidence/phase-k/*` | Evidenz und Betriebshandbuch; keine Runtime-Wirkung. |
| Security-/Freeze-Skripte | `scripts/k1-rls-audit.mjs`, `source-freeze.mjs`, `security-evidence.mjs`, `k5-restore-drill.mjs` | Read-only-Auditwerkzeuge; keine Produktivschreibaktion. |
| K.5-Harness | `scripts/k5-soak.ts`, `k5-queue-load.ts`, `k5-load-test.ts` | Erzeugen Wegwerf-Workspaces `k5-load-*`; keine fremden Workspaces berührt. |
| Neue Produktionsmodule | `src/k3-ab.ts`, `k3-opportunity.ts`, `k4-governance.ts`, `src/workspace-erasure.ts`, `src/mcp-cgroup-limits.ts`, `src/discovery.ts`, `src/index.ts`, `src/recovery-engine.ts` | Im Freeze enthalten; Each hat eigene Testsuite. |
| Neue Tests | `tests/k2-rls-exceptions.*`, `k3-opportunity.*`, `k4-governance.*`, `k6-workspace-erasure.*`, `k7-free-only.*`, `mcp-cgroup-limits.*` | 6 neue Testdateien. |
| Geänderter Bestand | `docs/testing/evidence/phase-i/db-verification.json` | Reine Evidenzdatei, keine Codeänderung. |

Secret-Scan der Änderungen: kein echter Secret-Wert hinzugefügt (einzige Treffer
sind die Literale `"secretScanFindings": 0`). Generierte Dateien unter
`src/generated/prisma` wurden nicht bearbeitet.

Freeze-Verifikation: erneuter Lauf von `scripts/source-freeze.mjs` ergibt
305 Dateien und denselben Hash `1950ec57…`. `docs/**` ist nicht Teil der
Freeze-Roots; alle hier neu erstellten Dokumente und das Diagnosetool ändern
den Abnahmestand nicht.

## 2. Verifikation der Abnahmeberichte

| Bericht | Behauptung | Audit-Befund |
|---|---|---|
| `PHASE_K1_ACCEPTANCE.md` | RLS 55 Tabellen/0 Issues, Frontend 23/23, MECE 30/30, Playwright 9/9, E2E 24/24 | Dokumentiert; RLS-Audit-Datei `rls-audit.json` vorhanden. Lokal, nicht produktiv. |
| `PHASE_K2_ACCEPTANCE.md` | PRs #81–102, 34/34 Suiten, 430/430, #100 offen | Mit `gh pr view 100` konsistent (OPEN/Draft/CLEAN). |
| `PHASE_K3_ACCEPTANCE.md` | 433/433, echtes 1080×1920-Artefakt | Modul `src/k3-opportunity.ts`, `src/k3-ab.ts`, Test `k3-opportunity.test.ts` vorhanden. Kein Live-Provider. |
| `PHASE_K4_ACCEPTANCE.md` | Zentraler Governance-Gate, 437/437 | `src/k4-governance.ts::assertAutonomousAction` + `tests/k4-governance.test.ts` vorhanden. |
| `PHASE_K5_ACCEPTANCE.md` | 446/446, Soak/Last/Restore | Reports vorhanden; RPO/RTO korrekt als `NOT_MEASURED` korrigiert. Job-Differenz jetzt in §3.1 dokumentiert. |
| `PHASE_K6_ACCEPTANCE.md` | Owner-only Erasure, 4/4 Tests | `src/workspace-erasure.ts`, `tests/k6-workspace-erasure.test.ts` vorhanden. |
| `PHASE_K7_ACCEPTANCE.md` | Free-only, 5/5 Tests | Ein Provider (`OllamaCloudProvider`), `tests/k7-free-only.test.ts`, `scripts/free-models.json`. |
| `PHASE_K8_ACCEPTANCE.md` | Gesamtabnahme, RUNBOOK | Konsistent mit `STATE.md`/`PROGRESS.json`; Produktivfreigabe weiterhin offen. |

Widerspruchsfrei: alle Berichte behaupten ausdrücklich **keine**
Produktivfreigabe. Einzige historische Korrektur: die früheren „1 s RPO /
2 s RTO" wurden in K.5 als drill-lokal korrigiert.

## 3. Job-Differenz 6.863 / 7.556 (abgeschlossen)

Ergebnis: **keine fehlende und keine doppelte eindeutige Jobzeile**.

- DB-Endzustand des Soaks: 6.863 Zeilen = 6.713 `SUCCEEDED` + 150
  `DEAD_LETTER`; 0 offene Jobs (`soak-k5.json.finalCounts`).
- `created` zählt eindeutige `createJob`-Zeilen; `claimed`/`completed` zählen
  Workflow-Ereignisse im Harness (`scripts/k5-queue-load.ts:109-112,170,183,
  233-242,281-289`). `claimed == completed` ist dort konstruktiv bedingt.
- 150 Dead-Letter-Jobs mit `maxAttempts: 5` => 750 Claims statt 150
  (= +600). Weitere 93 Re-Claims betreffen Jobs, die am Ende erfolgreich
  waren (`recoverExpiredJobs`, `src/jobs.ts:294-337`). 600 + 93 = 693 =
  7.556 − 6.863.
- Zählergrenze: die 843 initialen Claims der dedizierten Crash-Jobs werden
  im Harness nicht gezählt; die 843 Recovery-Claims werden gezählt. Die
  Ereignissumme ist daher nicht die Summe aller jemals ausgeführten Claims.
- Unabhängiger ID-Abgleich (`docs/testing/tools/k5-id-accounting.ts`,
  `docs/testing/evidence/phase-k/soak-id-accounting.json`): Startbestand 0,
  530 erzeugte = 530 finale Zeilen, 527 eindeutig erfolgreich, 3 Dead
  Letter, 557 Completion-Aufrufe, 587 Versuche, 0 offene Jobs, alle 9
  Prüfungen `true`, `outcome=passed`.

Details inkl. Grenzen (Originallauf gelöscht, Attempt-Summe nicht
nachträglich rekonstruierbar): `PHASE_K5_ACCEPTANCE.md` §3.1.

## 4. PR #100, Branch, CI, GitHub-Integration

- `HEAD == origin/main == a159c83`; lokale Änderungen uncommittet.
- PR #100 `feature/k2-mcp-cgroup-limits` → `main`: **OPEN**, **Draft**,
  `MERGEABLE`/`CLEAN`, 3 Dateien, +25/−2, Checks `check` und `monitoring`
  beide SUCCESS. Keine lokalen Merge-Konflikte, keine `U`-Dateien.
- CI für `a159c83`: `46315169349` SUCCESS (K.8). Für den lokalen,
  eingefrorenen Stand existiert **kein** CI-Lauf.
- Branch-Schutz für `main` ist nicht konfiguriert (API 404); daher vor
  jeder Integration explizite Freigabe und vorzugsweise Branch-Schutz
  erforderlich.
- Vorbereitung ohne Ausführung: `GITHUB_INTEGRATION_PLAN_POST_K.md`
  (Dateigruppen, Commit-Reihenfolge, Gates, PR-#100-Behandlung). Kein
  Push, Merge, Commit oder Release wurde durchgeführt.

## 5. Inventarmatrix

Kurzformen: IMPL = IMPLEMENTED, PART = PARTIAL, MISS = MISSING, EXT =
EXTERNAL_BLOCKED, NV = NOT_VERIFIED, HW = HARDWARE_BLOCKED.

| # | Funktion | Klasse | Code-/Schema-Beleg | Tests | Grenze / Befund |
|---|---|---|---|---|---|
| 1 | Auth, Workspace, RLS | IMPL | `lib/auth.ts`, `lib/db.ts::withWorkspaceTransaction`, `prisma/migrations/*_rls`, 55 Tabellen-Audit | `auth.test.ts`, `workspace-isolation.test.ts`, `k2-rls-exceptions.test.ts` | 4 dokumentierte Control-Plane-Ausnahmen; lokale Rolle `ugc_os_app` (nicht Superuser). |
| 2 | Durable Job Queue, Leases, Recovery, DLQ | IMPL | `src/jobs.ts::createJob/claimDueJobs/heartbeatJob/completeJob/failJob/recoverExpiredJobs` | `jobs*.test.ts`, `k5-*` Harness | 30-min-Soak lokal; kein 24/7-Nachweis. |
| 3 | Engine/Scheduler | IMPL (mit Duplikat-Risiko) | `src/engine.ts::runEngineTick/startEngine`; Routen `/api/jobs/scheduler/run`, `/api/scheduler/run`, `/api/engine/tick` (alle identischer Handler) | `engine*.test.ts`, `controller-watchdog-schedule.test.ts` | Drei aliase Routes + alte Controller-Skripte; nur ein echter Scheduler aktiv, aber unnötige Aliase. Kein zweiter Scheduler im Betrieb. |
| 4 | Agent Runtime + AI Gateway | IMPL | `src/ai/agent-runtime.ts::runAgentTask`, `src/ai/gateway.ts`, `src/ai/provider.ts` | `ai-gateway.test.ts`, `deterministic-agent-output.test.ts`, `k7-free-only.test.ts` | Ein Provider, Budget, Zod-Validierung, gelabelte Fallbacks; `AGENT_AI_MODE=required` fail-closed. |
| 5 | CEO/COO/Department-Hierarchie | IMPL | `src/orchestration.ts::DEPARTMENT_KEYS/ensureDepartments/ensureCompanyAgents`, `src/company-agents.ts::validateCeoSynthesis/recordCooDecision` | `company-agents.test.ts`, `multi-agent.test.ts`, `orchestration*.test.ts` | Reale DB-Rows und Audit; keine autonome Zielwahl ohne Owner-Goal. |
| 6 | Agent-Skillbibliothek + Versionierung | MISS | Kein Skill-Registry/Version/Dependency-Symbol; `AgentDefinition.capabilities` ist nur ein Array | — | Wort „skill" erscheint nur als Domainbeschreibung; Roadmap L.1–L.3 geplant. |
| 7 | Unternehmensgedächtnis | MISS | Kein Memory-Modell in `prisma/schema.prisma`; nur `Insight`, `AuditEvent`, `OperationalPolicy` | — | Keine Provenance-/Retention-/Access-Control-Schicht für langfristiges Wissen. |
| 8 | Agent Replay/Wissenstransfer | PART | `src/orchestration.ts:282` Idempotency-Replay-Audit; `src/self-improving.ts:58` deterministische Uhr für Tests | `orchestration*.test.ts`, `phase-i*.test.ts` | Kein Entscheidungs-Replay, keine Simulation, kein über Agenten hinweg geteilter Wissenstransfer. |
| 9 | Self-Healing | IMPL | `src/self-healing.ts::proposeHealing/applyHealing/rollbackHealingMutations`, `src/recovery-engine.ts`, `src/incident-monitor.ts` | `self-healing*.test.ts`, `phase-j-recovery-rollback.test.ts`, `recovery-engine` über `phase-i-deep` | Nur sichere Aktionen, Quality Gates, Approval; echte Incidents aus Phase H/I. |
| 10 | Self-Improving | PART | `src/self-improving.ts::deriveSuggestions`, `src/improvement-engine.ts`, `src/improvement-review.ts` | `self-improving.test.ts`, `phase-i*.test.ts` | Vorschläge + Review + Patch-Handoff, kein automatisch angewendeter, evaluierter geschlossener Zyklus. |
| 11 | Browser-Integration + MECE | IMPL (lokal) | `src/browser-gateway.ts` (Owner, Control/Takeover, Audit, SSRF-Schutz), `browser-runtime-host/`, `.mece-control/server.mjs` | `browser-gateway.test.ts`, `browser-ssrf-hardening.test.ts`, `mece-runtime.test.ts`, `phase-g-mece-browsercheck.mjs` (30/30) | MECE ist Audit-/Steuerungsebene über dieselben Dienste, kein zweites Runtime-System. Live-Plattformzugriffe EXT. |
| 12 | Google-/YouTube-OAuth | PART / EXT | `src/api-integration-center/service.ts::startOAuth/completeOAuth`, `catalog.ts` (`youtube_google`, `youtube_analytics`), `src/youtube-account-identity.ts` | `api-integrations-oauth.test.ts`, `youtube-account-identity.test.ts`, `youtube.test.ts` | State/CSRF/PKCE/Hash/Cookie geprüft; keine App-Freigabe, kein echter Token-Live-Test. |
| 13 | TikTok-/Instagram-Anbindung | PART / EXT | `catalog.ts` (`tiktok`, `instagram_meta`), `src/social-account-binding.ts::verifySocialIdentity/bindSocialAccountToken`, `src/publishing-adapters.ts` | `social-account-identity.test.ts`, `publishing-adapters.test.ts`, `cross-platform.test.ts` | Echte Endpoint-Verträge im Code, keine Developer-Accounts; Identity-Check ist echte API-Logik, aber ungetestet gegen Live. |
| 14 | Multi-Account-Onboarding | PART / EXT | `PublishingAccount` + `PublishingAccountCredential` (`unique([workspaceId,platform,accountKey])`), `/api/publishing/accounts/*` | `account-publishing-credentials.test.ts`, `publishing-account-credentials.test.ts`, `publishing-token-strategy.test.ts` | Pro Account getUser-Schlüssel; keine echten Konten, kein UI-Wizard. |
| 15 | Credential Store + Token-Refresh | IMPL (lokal) | `src/api-integration-center/crypto.ts` (AES-256-GCM, AAD), `rotation.ts`, `service.ts::refreshConnection/refreshPublishingAccount`, `src/account-refresh-scheduler.ts`, `account-refresh-backoff.ts` | `credential-rotation-db.test.ts`, `credential-key-transition.test.ts`, `account-refresh-*.test.ts` | Refresh-Leases, Backoff, Fail-closed; Offline-Guessing-Risiko des Fingerprints aus K.1 dokumentiert. |
| 16 | MCP-Connector + API Anything | PART / EXT | `src/mcp-registry.ts` (genau 1 Connector, `youtube_search`), `mcp-client.ts`, `mcp-management.ts`, `mcp-agent-policy.ts`, `mcp-*-sandbox/resource/cgroup` | `mcp-*.test.ts` (8 Dateien) | Opt-in, read-only, Connectivity `UNVERIFIED`; kein Live-MCP-Server. |
| 17 | Kontogebundenes Publishing | IMPL (Lokal) / EXT | `src/publishing.ts`, `publishing-adapters.ts::executeLivePublishing`, Approval/Checksum/Target-Bindung, `PUBLISHING_LIVE_ADAPTERS` | `publishing*.test.ts`, `phase-h-*.test.ts` | Keine Fake-Uploads; unbekannte Upload-Ergebnisse nicht automatisch retried; Live nie verifiziert. |
| 18 | UGC Affiliate | PART | `src/affiliate.ts`, `affiliate-webhook.ts`, Routen `/api/affiliate/*`, `AffiliateClick/Conversion/Link` | `affiliate.test.ts`, `analytics.test.ts` | Lokales Ledger mit echter Signaturprüfung; keine Netzwerk-API, keine Auszahlung. |
| 19 | Clipping | IMPL (lokal) | `src/video/clipping.ts`, `clip-ranking.ts`, `media-composition.ts`, `phase-g-pipeline.ts` | `video-pipeline.test.ts`, `clip-ranking.test.ts`, `media-*.test.ts` | Echtes FFmpeg/Whisper-Artefakt belegt; UI-Pfad `phaseg-auto-clips` sendet `highlights: []`. |
| 20 | Creator Revenue | PART | `src/provider-analytics.ts`, `src/analytics-sources.ts`, `/api/analytics/*`, `/api/creators` | `analytics*.test.ts`, `creator-intelligence.test.ts` | Performance-Metriken ≠ Einnahmen; fehlende Werte `null`/`—`. |
| 21 | Medienproduktion/-bibliothek | PART | `src/media-ingest.ts`, `media-download.ts` (IP-Pinning), `media-composition.ts`, `media-release.ts`, `media-workspace.ts` | `media-*.test.ts` (9 Dateien) | Keine zentrale versionierte Medienbibliothek, keine Avatare/Brand Voices/Dubbing. |
| 22 | AutoClip / Firecrawl / Awesome-Selfhosted | MISS | Kein Code, keine Config, kein Test; nur `MASTER_ROADMAP.md` „External tool candidates" | — | Nicht installiert, nicht evaluiert, keine Lizenz-/Ressourcenprüfung. |
| 23 | Amazon-KDP-Automatisierung | MISS | Kein `kdp`/`amazon`/`kindle`-Symbol in `src`, `lib`, `prisma`, `public`, `tests` | — | Nur Roadmap R.0–R.16 geplant; keine API-/Regelwerk-Prüfung. |
| 24 | Business Intelligence | PART | `/api/analytics/*`, `src/provider-analytics.ts`, `src/k3-opportunity.ts` (Fakten mit `source: stored_rows|NO_ROWS`) | `analytics.test.ts`, `k3-opportunity.test.ts` | Kein Ledger, keine P&L, keine Prognose, keine Profitabilität pro Video/Buch. |
| 25 | Hardware-/Ressourcenmanagement | PART / HW | `src/phase-j-capacity.ts` (Disk/Quotas/Operations), `src/mcp-resource-limits.ts`, `mcp-cgroup-limits.ts` | `phase-j-capacity.test.ts`, `mcp-resource-limits.test.ts`, `mcp-cgroup-limits.test.ts` | Kein GPU/VRAM/Thermal, kein Wake-on-LAN, kein Power-Loss-Schutz. |
| 26 | Free-only-Kompatibilität | IMPL (lokal) / NV (Quoten) | `src/ai/gateway.ts::dailyRequestLimit`, `src/ai/provider.ts`, `scripts/free-models.json`, keine Paid-SDKs in `package.json` | `k7-free-only.test.ts`, `ollama-security.test.ts` | Keine stillen Provider-Wechsel; externe Quoten `NOT_MEASURED`. |
| 27 | Frontend (15 Views) | PART | `public/app.js::views` (overview…agent-browser), 246 registrierte Routen in `src/index.ts` (inkl. statischer/Catch-all) | `frontend-smoke.test.ts`, `frontend-controls.test.ts`, `phase-g-frontend.test.ts`, `e2e/*` | Harte `rightsStatus:"AUTHORIZED"` und `highlights: []` in Phase-G-Pfaden; gemeldete Fetch-Fehler werden in mehreren Ladern zu leeren Listen. |
| 28 | Privacy, Erasure, Governance | IMPL | `src/data-governance.ts`, `src/workspace-erasure.ts`, `src/k4-governance.ts`, `lib/security.ts` | `k6-workspace-erasure.test.ts`, `k4-governance.test.ts`, `security-failclosed.test.ts` | Owner-only, pfadfreier Audit-Receipt; keine 4-Augen-Freigabe. |
| 29 | Docs, RUNBOOK, CI-Evidenz | IMPL | `docs/operations/RUNBOOK.md`, `docs/security/*`, `PHASE_K*`, `GITHUB_INTEGRATION_REPORT.md` | Gate-Reports unter `docs/testing/evidence/phase-k/` | Lokale Gates dokumentiert; kein CI-Lauf für den lokalen Freeze. |

## 6. Mockdaten, Platzhalter, funktionslose UI, Sicherheitslücken, Doppelimplementierungen

1. **Harte Rechtebehauptung:** `public/app.js` Phase-G-Aktionen senden
   `rightsStatus:"AUTHORIZED"` ohne echte Rechteprüfung im UI. Backend
   `src/phase-g-pipeline.ts` akzeptiert nur `AUTHORIZED`; die operatorische
   Behauptung wird nicht gegen die Medienquelle verifiziert. Risiko:
   Freigabe ohne Nachweis. Behebung in N.6.
2. **Leere Highlights:** `phaseg-auto-clips`/`phaseg-pipeline` übergeben
   `highlights: []`. `src/media-composition.ts::autoRankClips` existiert,
   wird in diesem UI-Pfad aber nicht mit echten Eingaben gespeist. Nicht als
   „automatische Clip-Auswahl" bewerten.
3. **Fehlertransparenz:** mehrere Lade Pfade in `public/app.js` setzen bei
   fehlgeschlagenen Requests leere Listen/null statt eines pro Datenquelle
   sichtbaren Fehlers. „Leer" und „unbekannt" sind nicht unterscheidbar.
4. **Doppelte Scheduler-Schnittstellen:** `/api/jobs/scheduler/run`,
   `/api/scheduler/run`, `/api/engine/tick` rufen denselben
   `engineTickHandler`. Kein zweiter Hintergrundscheduler; die Aliase sind
   unnötige Angriffsfläche und sollten in L.0 konsolidiert werden.
5. **Alte Controller-Skripte:** `scripts/autonomous-controller.sh`,
   `controller-supervisor.sh`, `controller-watchdog*.sh` neben
   `controller-core.mjs`. Derzeit gestoppt; keine parallele Laufzeit, aber
   Doppelimplementierung mit klarer Entfernungsliste in Q.5.
6. **Zwei Credential-Speicher:** `ApiCredential` (Integrationen) und
   `PublishingAccountCredential` (Accounts) sind bewusst getrennt, aber
   überlappen in Zweck/Refresh. Beide AES-256-GCM; Einheitliche
   Key-Rotation/Revocation ist in L.0/M.0 zu vereinheitlichen, ohne die
   Trennung aufzuheben.
7. **Offene Sicherheitsrisiken aus K.1/K.2:** DNS-Rebinding/IP-Pinning nicht
   vollständig gehärtet, Symlink-Realpath-Containment offen, kein
   Four-Eyes-Approval, kein echtes Netzwerk-Webhook-Signaturschema,
   unkeyed SHA-256-Fingerprint des Credential-Payloads. Keine Live-Exploits
   durchgeführt; als Residualrisiken geführt.
8. **Keine Branch-Schutzregel** für `main`; PR #100 bleibt Draft und offen.
9. **Externe Abhängigkeiten nicht belegt:** OAuth-App-Freigaben, echte
   Plattform-Konten, echter API-Anything-Server, Ollama-Quoten,
   Hosting-Zugänge, Hardware-Funktionen — alle `EXTERNAL_BLOCKED`,
   `NOT_MEASURED` bzw. `HARDWARE_BLOCKED`.

## 7. Ergebnis

Der Bestand ist **lokal technisch breit implementiert und umfangreich
getestet**, aber **nicht produktionsreif**: vier Kernfunktionen der
Zielarchitektur (Skill-/Wissenssystem, KDP, echte Business-Intelligence,
externe Live-Integrationen) fehlen oder sind blockiert; Autonomie ist auf
deterministische Planer, human-approved Gates und einen einzigen lokalen
Provider begrenzt. Detaillierte Bewertung: `PRODUCT_READINESS_REPORT.md`;
deduplizierte weitere Roadmap: `MASTER_ROADMAP_POST_K.md`.

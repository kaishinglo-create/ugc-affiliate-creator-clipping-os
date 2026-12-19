# Master Roadmap

## Phases A–F (complete)

- A–F.4: local implementation, consolidation, CI repair and final merge completed.
- PR #28 merged into `main` as `3ce5004748ca1d6759a377276179f966af4cacc9`.
- Main integration final status: **MAIN_INTEGRATION_COMPLETE**.

## Phase F.1 – Repository consolidation

- Local Phase F committed as `061c391`; integration branch `sync/remote-into-local` created.
- Remote commits processed: `ddcaf72` integrated, `63ab78b` skipped (already present), `4da26dd` replaced by local implementation, `c229333` CDP fallback integrated, `3f77552` excluded (duplicate scheduler), `d32c378` documentation consolidated.

## Phase F.2 – QA

- QA reports created; 284 tests baseline; two isolated `qa:full` runs passed.

## Phase F.3 / F.3.1 / F.3.2 – GitHub synchronization and CI repair

- PR #28 published; CI reproducibility fixed; merge conflicts resolved.
- Final PR state before merge: MERGEABLE/CLEAN; CI green.

## Phase F.4 – Final main integration

- PR #28 merged into `main`; local and remote main SHA identical.
- Final report: `PHASE_F4_FINAL_INTEGRATION_REPORT.md`.

## Phase G – Live Discovery, AI Analysis & Video Clipping

- G.0 Baseline audit: complete (`PHASE_G_BASELINE_AUDIT.md`).
- G.1 Live discovery: code complete (`src/youtube.ts`, schedules, browser/API pilot wiring).
- G.2 Research scoring: complete (`src/research-scoring.ts`, `src/research-reports.ts`).
- G.3 Media ingestion: complete (`src/media-ingest.ts`, `src/media-download.ts`, rights/checksum/SSRF/RLS).
- G.4 Intelligent clipping: complete (`src/video/clipping.ts`, `src/clip-ranking.ts`, `src/media-composition.ts`).
- G.5 Content production: complete (`src/content-production.ts`, VTT, thumbnails, profiles).
- G.6 Quality/approval: complete (`src/quality-gate.ts`, `src/media-release.ts`).
- G.7 Frontend/agents: complete (`public/app.js`, `src/phase-g-pipeline.ts`, engine integration).
- G.8 Local E2E: complete — real FFmpeg/Whisper verification, three aspect profiles, two isolated `qa:full` runs (81 files / 327 tests each, watchdog not triggered), Playwright **9/9**, reproducible MECE browser check **27/27**, frontend tab acceptance **19/19**, CDP smoke.
- Final acceptance report: `PHASE_G_FINAL_ACCEPTANCE_REPORT.md`; GitHub report: `GITHUB_INTEGRATION_REPORT.md`.
- PR #32 merged regularly into `main` as `45cacf5502783cfbd8f634f2d8dc7c52c8a84375` (2026-11-27T05:35:54Z); local `main` fast-forwarded and identical to `origin/main`. Post-merge CI `45946760934` green; isolated regression on `main` 327/327 tests, 81/81 files. Report: `PHASE_G_MAIN_INTEGRATION_REPORT.md`.
- Final status: **PHASE_G_MAIN_INTEGRATION_COMPLETE** (locally implemented, locally verified, integrated in `main`); **PHASE_G_LIVE_VERIFICATION_PENDING** for external live verification (credentials still blocked).

## Phase H – Live Publishing and Affiliate Tracking

- Final status: **READY_FOR_COMMIT** — H.0–H.8 complete, 353/353 tests in 87
  files, two isolated `qa:full` runs on frozen source, Playwright 9/9,
  MECE 30/30, frontend 23/23, real media pipeline PASS, secret scan 0 matches.
  Report: `PHASE_H_FINAL_ACCEPTANCE_REPORT.md`.
- Official Phase-H development approval received 2026-11-27. Branch
  `feature/phase-h-live-publishing-2026-11-27`, baseline `main`
  `55d28c4e210fcbe9b9877fda090cf796ade8c280`; all changes remain **uncommitted**.
  Work packages H.0–H.8 are tracked in `PHASE_H_TASKS.json`; master prompt in
  `docs/autonomous-build/PHASE_H_MASTERPROMPT.md`. Recovery audit:
  `PHASE_H_RECOVERY_AUDIT.md`; MECE matrix: `PHASE_H_FEATURE_MATRIX.md`.
- H.0 complete: four full audits before implementation; no duplicate queue —
  `Job(category=PUBLISHING)` remains the durable queue.
- H.1 implemented: `PublishingAccount`/`PublishingSchedule` models with RLS,
  IANA-timezone plans, idempotency, retry/backoff, DLQ, crash recovery,
  circuit-breaker reads, daily attempt cap, kill-switch preflight and audit.
- H.2 implemented: official YouTube/TikTok/Instagram adapters behind encrypted
  workspace credentials and `PUBLISHING_LIVE_ADAPTERS`; Shorts/Reels formats,
  progress checkpoints, token-refresh persistence, no fake uploads and no
  `CONNECTED` without a real probe. Without credentials: `NOT_CONFIGURED`.
- H.3 implemented: SHA-256 checksum → approval request → explicit human decision
  → versioned v2 binding (clip/checksum/account/parameters) → queue → authorized
  upload → confirmation → audit. Changes invalidate the approval; expiry and
  revocation are re-checked before upload/retry. Unknown upload outcomes are
  non-retryable and require manual reconciliation.
- H.4 implemented: affiliate links with UTM/disclosure, signed server-side
  webhooks, click/conversion dedup, real `commissionCents` only, payout
  persistence and truth-first revenue per clip/creator/platform/campaign/UTM.
  Missing commissions stay `null`/`—`.
- H.5 implemented as read panels plus write actions (accounts, approvals,
  schedules, links, retry, revoke, disable) in the existing `calendar`,
  `agents`, `analytics` and `campaigns` views; no new tab. All `h5-*` panels also
  render with explicit missing markers in a fresh workspace. `LOCAL_IMPLEMENTED`,
  `LOCAL_VERIFIED` and `EXTERNAL_LIVE_VERIFIED: NONE` are shown separately.
- H.6: typecheck, ESLint, build, 327 baseline tests plus 26 new Phase-H tests
  (353 total in 87 files) are green. Two isolated `qa:full` runs on the
  identical frozen stand each passed 353/353; Playwright 9/9, frontend
  acceptance 23/23, MECE browser check 30/30, `verify:phase-g` passed, DB
  verification 7/7 and secret scan (4 values, 520 files, 0 matches) are
  documented in `PHASE_H_FINAL_ACCEPTANCE_REPORT.md`.
- External live verification remains blocked (`EXTERNAL_LIVE_VERIFIED: none`):
  no platform credentials/OAuth app approvals, no `YOUTUBE_API_KEY`, no
  `OLLAMA_API_KEY`, no public host, no deployment credentials and no real
  affiliate-network signature scheme. Controller/Supervisor remain `stopped`.
- No commit, push, PR, merge, deployment, controller restart or real upload has
  been performed. Final status: `PHASE_H_READY_FOR_COMMIT` (awaiting explicit
  commit approval).

## Phase H – Main-Integration (2026-11-28)

- PR #33 gemergt als Merge-Commit `5c4104595d0e23e1fefbd3bc352f532e855d712f`;
  lokales und entferntes `main` identisch. Post-Merge-CI `46086634835` SUCCESS.
- 354/354 Tests in 87 Dateien, 43+ Migrationen; vollständig vorbereitete
  Phase-I-Dokumentation. Nachweis: `PHASE_H_MAIN_INTEGRATION_REPORT.md`.
- Status: **PHASE_H_MAIN_INTEGRATION_COMPLETE**,
  **PHASE_H_EXTERNAL_LIVE_VERIFICATION_PENDING**.

## Phase I – Self-Healing and Self-Improving

- Implementierung abgeschlossen: 362/362 Tests in 88 Dateien, zwei isolierte
  `qa:full`-Läufe grün, Browser-Gates 9/9/30/30/23/23, Secret-Scan 0 Treffer.
  Status: **PHASE_I_READY_FOR_COMMIT**; Abschlussbericht
  `PHASE_I_FINAL_ACCEPTANCE_REPORT.md`.
- Gemergt als PR #34 (Merge-Commit `ebc621d`), Post-Merge-CI `46106460791`
  SUCCESS. Nachweis: `PHASE_I_MAIN_INTEGRATION_REPORT.md`.
- **PHASE_I_MAIN_INTEGRATION_COMPLETE**,
  **PHASE_I_EXTERNAL_LIVE_VERIFICATION_PENDING**. Reale Phase-G/H-Zwischenfälle
  INC-PH-01..06 wurden als Self-Healing-Startfälle übernommen.

## Phase J – Autonomous 24/7 operation

- Technische Repository-Abnahme abgeschlossen: PR #35–47, Referenz-Merge
  `dccdbe853e95a4de7c71f1304ee01b90032736f4`; finale CI `46238308923` und
  Monitoring-CI `46238308901` SUCCESS, isolierter Restore-CI `46234596516`
  SUCCESS. Nachweise: `PHASE_J_ACCEPTANCE_REPORT.md`,
  `PHASE_J_OPERATIONS_REPORT.md`, `STATE.md`.
- Status: **PHASE_J_TECHNICAL_ACCEPTANCE_COMPLETE**,
  **PHASE_J_OPERATIONAL_VERIFICATION_PENDING**. Kein produktiver 24/7-
  Dauerbetriebsnachweis, kein echter Betriebsdaten-Restore, keine automatische
  Alert-Zustellung; lokale Betriebsprüfung offen.
- Controller/Supervisor weiterhin gestoppt, STOP-Flag unverändert, kein
  Deployment/Publishing. Keine Produktionsfreigabe.

## Phase K – Production acceptance

- K.1–K.8 lokal abgeschlossen; Produktivfreigabe offen. Plan:
  `PHASE_K_PREPARATION.md`.
- **K.1** technisch abgeschlossen: statisches Inventar (`PHASE_K1_CLOSEOUT.md`,
  `PHASE_K_INVENTORY.md`) plus nachgereichte RLS-, Browser- und E2E-Nachweise
  (`PHASE_K1_ACCEPTANCE.md`): RLS-Audit 55 Tabellen passed (4 dokumentierte
  Control-Plane-Ausnahmen), Frontend 23/23, MECE 30/30, Playwright 9/9,
  E2E-Datenfluss 24/24. Produktivfreigabe weiterhin offen.
- **K.2** umfangreich integriert: PR #81–102 (OAuth-/Token-Refresh, Social-
  Account-Binding/Revocation, Publishing-Credential-Fail-closed, MCP-Registry,
  Protokollvalidierung, Management-Isolation, Dashboard, Agent-Fence,
  Child-Isolation, Ressourcenlimits, Filesystem-/Netzwerk-Policy,
  Post-Handshake-Fence). PR #100 (cgroup-Ressourcenprofil) wurde nach der
  Integration als `superseded` geschlossen; sein Inhalt ist vollständig im
  gemergten Integrationsstand enthalten (zusätzlich Re-Fence-Prüfung).
- **K.2 technisch abgeschlossen**: 34/34 K.2-Funktionssuiten, 430/430 Tests,
  zwei isolierte `qa:full`-Läufe (430/430), Playwright/MECE/Frontend, Secret-
  Scan 0 Treffer, aktive negative Cross-Workspace-Tests für die vier
  Control-Plane-Ausnahmen, Incident-Resolver-Bypass behoben. Nachweis:
  `PHASE_K2_ACCEPTANCE.md`. Externe Live-Verifikation bleibt ausdrücklich offen.
- K.3–K.8 ohne abgeschlossene Produktionsabnahme. Externe Konten, echte
  Provider-Quoten, Deployment und Veröffentlichung bleiben blockiert.
- **K.3 lokal implementiert**: UGC-Video-Generator mit echtem 1080×1920-
  Artefakt und Provenienz, Research-/Competitor-Auswertung aus persistierten
  Daten, konfigurierbares Opportunity-Scoring, Affiliate-Opportunities,
  freigabepflichtige Creative-A/B-Tests und Revenue-Feedback. Nachweis:
  `PHASE_K3_ACCEPTANCE.md`. Typecheck/ESLint/Build PASS, 433/433 Tests.
- Status: **PHASE_K2_TECHNICAL_ACCEPTANCE_COMPLETE**,
  **PHASE_K3_TECHNICAL_ACCEPTANCE_COMPLETE** (2× qa:full 433/433, Playwright
  9/9, MECE 30/30, Frontend 23/23, Medienregression PASS).
- **K.4 technisch abgeschlossen**: zentraler Governance-Gate (Kill-Switch,
  STOP, Freigabe, Budget, Sandbox, Audit), negative Bypass-Tests und 437/437
  Tests; Nachweis `PHASE_K4_ACCEPTANCE.md`.
  **EXTERNAL_BLOCKED** für Produktivzugänge; kein Produktivbetrieb,
  STOP bleibt in Kraft.
- **K.5 lokal verifiziert**: 30-min-Soak (6.863 Jobs, 7.556 Abschlüsse inkl.
  843 Crash-Recoveries, 0 Fehler, alle Integritätsflags true, keine offenen
  Jobs) mit unabhängigem Fortschrittsnachweis derselben Workspace, 30-s-Lasttest
  (9,55 Jobs/s, 0 Fehler), gehärteter Restore-Drill (50 Migrationen, 62/62
  Tabellen, Snapshot-Lag 905 ms, Restore+Verify 4.984 ms). Operationales
  RPO/RTO ausdrücklich `NOT_MEASURED`; Nachweis `PHASE_K5_ACCEPTANCE.md`.
- **K.6 lokal verifiziert**: Owner-only Workspace-Löschung inkl.
  nicht-kaskadierender Tabellen, Medienverzeichnis und pfadfreiem Audit-Receipt
  (4/4 negative/positive Tests), RLS-Audit 55 Tabellen/0 Issues mit
  nicht-privilegierter Rolle, Secret-/Paid-Provider-Scan 0 Findings,
  Bedrohungsmodell `docs/security/THREAT_MODEL.md`. Nachweis
  `PHASE_K6_ACCEPTANCE.md`.
- **K.7 lokal verifiziert**: genau ein freier KI-Provider, keine Paid-SDKs oder
  -Endpunkte, hartes Tagesbudget, markierte Fallbacks ohne stillen
  Provider-Wechsel, datierte Free-Model-Allowlist (5/5 Tests). Externe Quoten
  bleiben `NOT_MEASURED`/`EXTERNAL_BLOCKED`; Nachweis
  `PHASE_K7_ACCEPTANCE.md`.
- **K.8 lokal abgeschlossen**: Freeze `1950ec57…` (305 Dateien), 446/446 Tests
  in 117 Dateien, zwei isolierte `qa:full`-Läufe 446/446 (Exit 0, Watchdog
  aus), Playwright 9/9, MECE 30/30, Frontend 23/23, Medienregression PASS,
  RLS 55/0, Secret-Scan 0 Findings, Betriebshandbuch
  `docs/operations/RUNBOOK.md`. Nachweis `PHASE_K8_ACCEPTANCE.md`.
- Integrations-PR **#103** regulär gemergt (`84728dd…`); Post-Merge-CI
  `46531114625` SUCCESS. PR #100 als `superseded` geschlossen.
- Status: **PHASE_K_GITHUB_INTEGRATION_COMPLETE / GITHUB_INTEGRATED = true**.
  Produktivfreigabe, externe Live-Verifikation, reales Betriebs-RPO/RTO und
  24/7-Betrieb weiterhin offen; STOP aktiv, kein Deployment/Publishing,
  keine Paid-Provider.

## Phase L — Agent Skill & Knowledge Ecosystem (2026-12-01)

- L.0–L.8 lokal abgeschlossen: Skill-Registry, Versionierung/Dependencies,
  lokale Evaluation/Aktivierungsgate, Enterprise Memory, Wissenstransfer,
  Decision Replay/Simulation, truth-first UI und Gesamtabnahme.
- 6 neue Migrationen/RLS-Tabellen, 28 neue Tests; vollständige Suite
  **474/474 in 123 Dateien**, 2× `qa:full` 474/474, RLS 61/0,
  Security-Scan 0 Findings, Source-Freeze `373ff469…` (323 Dateien).
- Nachweise: `PHASE_L_INVENTORY.md`, `PHASE_L_IMPLEMENTATION_PLAN.md`,
  `PHASE_L_ACCEPTANCE.md`, `docs/testing/evidence/phase-l/`.
- Status: **PHASE_L_LOCAL_ACCEPTANCE_COMPLETE**. Kein Push/PR/Merge, keine
  Produktivfreigabe, STOP aktiv, kein Deployment/Publishing/Paid-Provider.

## Post-K master roadmap L–T (2026-11-29)

Status: PLANNED, not implemented. Start only after evidenced K acceptance and separate implementation approval. Existing A–K scope and gates remain unchanged; see PHASE_K_PREPARATION.md and PHASE_K1_CLOSEOUT.md for detailed K status. Four independent business areas: UGC Affiliate, Clipping, Creator Revenue, Amazon KDP. Shared CEO/COO, runtime, queues, scheduler, credentials, RLS, audit, browser, MCP/API Anything, research, creative and finance infrastructure.

### L — Agent Skill & Knowledge Ecosystem
- L.0 inventory/dedup; L.1 central skill registry; L.2 versioning/dependencies; L.3 automated skill tests/evaluation; L.4 long-term enterprise memory with provenance, retention and access controls; L.5 cross-agent knowledge transfer; L.6 agent replay and isolated decision simulation; L.7 UI; L.8 acceptance.
- Gate: permissions enforced, bad versions blocked, replay cannot cause external side effects.

### M — Creator Revenue & Brand Management
- M.0 inventory; M.1 per-channel brand management; M.2 automated channel strategy; M.3 community/comment management; M.4 sponsorship/cooperation management; M.5 cross-channel content reuse; M.6 dashboard; M.7 acceptance.
- Gate: channel identity and rights preserved; public replies and contracts respect approval and platform rules.

### N — Advanced Creative Studio
- N.0 inventory; N.1 central versioned media library; N.2 reusable AI avatars and brand voices with consent/licenses; N.3 visual workflow editor on existing engine; N.4 multilingual video, translation, dubbing and subtitles; N.5 perceptual similarity/duplicate detection; N.6 rights/provenance; N.7 acceptance.
- Reuse K.3 generation, ComfyUI candidates, FFmpeg and research; no duplicate pipelines.

### O — Business & Financial Intelligence
- O.0 inventory; O.1 income/cost ledger; O.2 operational P&L; O.3 profitability by channel/product/video/book; O.4 revenue forecasts with uncertainty; O.5 campaign simulator; O.6 affiliate link/offer monitoring; O.7 financial agent; O.8 acceptance.
- Gate: actual vs estimated vs unknown values separated, no fabricated revenue.

### P — Hardware & Model Orchestration
- P.0 inventory; P.1 hardware detection; P.2 CPU/GPU/RAM/VRAM monitoring; P.3 resource-aware scheduling; P.4 automated model benchmarks; P.5 quality/speed/cost comparisons; P.6 intelligent model routing; P.7 local/distributed workers; P.8 thermal/load/failure tests.
- Gate: free-only, no paid fallback, bounded resource usage, measured benchmarks.

### Q — Mobile Control Center & Lifecycle
- Q.0 inventory; Q.1 responsive control center; Q.2 PWA; Q.3 mobile approvals/alerts; Q.4 guided onboarding; Q.5 automatic update manager; Q.6 staging/preflight/backup; Q.7 rollback including DB compatibility; Q.8 acceptance.

### R — Autonomous Amazon KDP Business Department
- R.0 inventory and current Amazon terms/API/access feasibility audit; R.1 account center, secure credentials and owner-only identity/tax/banking/MFA; R.2 continuous niche discovery; R.3 market/competitor research; R.4 audience intelligence, demand and opportunity scoring with sourced data; R.5 autonomous portfolio selection, business case, book planning, manuscript and translation; R.6 illustrations, consistent characters, cover design; R.7 automated typesetting; R.8 validated print PDF and EPUB exports; R.9 independent editorial jury, factual accuracy, originality and rights checks; R.10 KDP compliance, AI-generated text/image/translation disclosure and policy monitoring; R.11 permitted publishing/upload workflow, idempotency, reconciliation and approval gates; R.12 bookshelf, editions, pricing and portfolio management; R.13 keywords, SEO, A+ content and marketing; R.14 actual sales/royalty report ingestion and profitability; R.15 self-healing/self-improving publisher; R.16 end-to-end acceptance.
- Formats: coloring/activity books, children's books, nonfiction, planners/journals, fiction and ebooks, subject to quality and platform eligibility.
- Roles under KDP Director: niche researcher, market analyst, audience analyst, author, illustrator, cover designer, layout agent, editor, compliance, publishing, marketing, revenue. Reuse shared models and skills; no need for separate always-running models.
- Maximum autonomy: agents initiate research, choose projects, produce, review, prepare publishing, manage permitted updates and analyze outcomes without owner prompts or manual task allocation. Exception manager escalates only unavoidable owner actions, security/legal issues or required approvals. Portfolio manager, opportunity engine, budget allocation, independent quality jury, policy monitor, marketing, risk manager and continuous learning use shared services.
- No assumption of public KDP publishing API or permission for browser automation. Verify official rules before enabling any external action; unsupported operations BLOCKED, prepare handoff; never bypass CAPTCHA/MFA or platform restrictions. Existing human publication approval remains mandatory unless separately and explicitly revised within lawful/platform limits. No mass low-quality uploads, fabricated reviews or claims. Zero routine manual work is the target, not a guarantee of zero owner intervention.
- Gate: real validated book artifacts, provenance and disclosure, authorized publishing proof separately from local verification, reconciled actual royalties, recovery and no duplicate submissions.

### S — Cross-business autonomy and synergies
- S.0 dedup/dependency audit; S.1 shared opportunity and portfolio strategy; S.2 CEO/COO resource and budget allocation across four departments; S.3 book trailers, authorized clipping, creator-channel promotion and cross-business content reuse; S.4 shared finance and attribution without double counting; S.5 exception-only owner dashboard, alerts and policy-driven autonomous scheduling; S.6 cross-department learning, risk and recovery tests.
- Gate: independent business accounting, rights, approval, quotas, kill switch and workspace boundaries preserved.

### T — Final 10/10 production acceptance
- T.1 full inventory; T.2 MECE audit; T.3 frontend/API E2E; T.4 security/privacy/governance; T.5 crash/disaster recovery and verified restore; T.6 seven-day controlled soak; T.7 thirty-day controlled real-world trial; T.8 quality/economic assessment; T.9 operating manual; T.10 release approval.
- Local implementation, local verification and external live verification are distinct. No guaranteed profits or release readiness without evidence.

### Global execution gates
Before each phase: inspect current local/remote code, branches, PRs, schema, migrations, tests and roadmaps; classify each requirement IMPLEMENTED/PARTIAL/PLANNED/MISSING/BLOCKED/UNVERIFIED with path/symbol/test evidence. Existing features become verification tasks, not duplicate implementations. Prepare POST_K_INVENTORY.md, POST_K_FEATURE_MATRIX.json, POST_K_MASTER_ROADMAP.md/.json, POST_K_DEPENDENCY_GRAPH.md, POST_K_ACCEPTANCE_CRITERIA.md, POST_K_EXTERNAL_BLOCKERS.md and POST_K_IMPLEMENTATION_PLAN.md during preparation. Each task has dependencies, objective gates and rollback. Typecheck/lint/build/Vitest/Playwright/MECE, two isolated qa:full runs, RLS and secret checks, real authorized artifacts, honest missing states, no weakened tests. Local-first, free-only, no paid fallback, no production mock data. STOP, controller/supervisor, deployment and publication gates unchanged. This documentation does not authorize implementation or production activation.

## External tool candidates — consolidated plan (2026-11-29)

- Firecrawl (https://github.com/firecrawl/firecrawl): K.3.2/K.3.3 provider-neutral local research, source provenance, bounded crawling, SSRF/prompt-injection defenses, license and hardware review; integrate via existing API/MCP layer, no paid fallback. Reuse for later KDP research.
- Awesome Selfhosted (https://github.com/awesome-selfhosted/awesome-selfhosted): post-K tool discovery and self-hosted app catalog; inventory before installation, license/security/resource review, pinned versions, isolated installation only with approval, rollback and skill registry integration. The catalog is not an executable installer.
- AutoClip (https://github.com/zhouxiaoka/autoclip): optional clipping engine candidate; K.3.8 engine adapter and comparative benchmark, K.3.9 speaker tracking/subtitles/templates, K.3.10 authorized livestream clipping, K.3.11 cross-platform content reuse. Validate actual supported MCP tools, pinned version, license/dependencies, free local model compatibility and resource limits before implementation. Compare against native FFmpeg/Whisper pipeline on identical authorized media; measure clip quality, latency, memory, output validity. Reuse existing job queue, cancellation, rights, checksums, audit and human publishing approval. No separate scheduler or automatic publishing. K.5 load tests, K.6 security and K.7 free-only gates apply.

All three candidates are planned, not installed or verified. K.2 remains the priority. Existing post-K L–T scope and governance remain unchanged.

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

## Roadmap-Ergänzung 2026-12-08

Kanonische Detailplanung: [MASTER_ROADMAP_POST_K.md](MASTER_ROADMAP_POST_K.md), Abschnitt Owner Cockpit und Unified Task & Action Layer. P0 (L/Q): finale Cockpit-Abnahme; P1 (L/S): gemeinsame Task-/Action-Projektion und kontrollierte Zerlegung; P2 (Q/S/M/N): Exception-to-Action und versionierte Kampagnenvorlagen; P3 (Q/S): optionaler ClickUp-Adapter. T umfasst die Abnahme. Keine parallele Runtime; keine Änderung bestehender Freigaben. Status PLANNED / NOT_VERIFIED, P0 lokal gemeldet.

## Post-Integration-Freeze (2026-12-15, development only)

- Baseline: `origin/main` `f5025c57ac068ea0a77720d1382e4be44bf04e7d` (PR #159/#160/#161 merged). Main CI 49647739687 green.
- Owner approval: further development only; no production approval. STOP/Kill-Switch/release/publishing gates active.
- HF-01 HyperFrames Security Audit / Gate Resolution (2026-12-16): **IN PROGRESS — G1/G2/G4/G7 VERIFIED_PASS, G3 OWNER_APPROVAL_REQUIRED (GSAP O1 offen), G5 IN_PROGRESS, G6 BLOCKED (8/9 direkt gemessen), G8 IN_PROGRESS**. Artefakt gepinnt: `hyperframes@0.10.46` (Tarball sha256 `7c80e1de…a2eb77`, Tag `v0.10.46` → `3eaf9df`, Closure 127). Maschinenlesbare Matrix: `docs/security/hyperframes/gate-matrix.json`; Lizenz-Spiegel `LICENSE.hyperframes-apache.txt` + `THIRD-PARTY-NOTICES.md`. Evidence: `docs/security/hyperframes/`. Draft PR #164 (CI auf `4e75eff` zum Abrufzeitpunkt: `check` FAIL, `monitoring`/`historical-upgrade-fixture` pass). Keine Integration ohne offene Gates, keine Produktionsfreigabe.
- HF-02 Isolated Rendering Runtime: **IN PROGRESS** auf `feature/hf-production-engine` (harter Runtime-Skelett-Start + Free-only-Guard + Sandbox-/Manifest-/FFprobe-Gates, Commits `HF-02.*` in PR #164) — E2E-Runtime-Render-Probe und echter Budget-Anschluss offen (G5/G6); Integration weiterhin durch HF-01-Gates blockiert.
- Next sequence after HF-02 gates: Remotion shared adapter architecture -> Agnes full video job -> API Anything real search job -> ClipForge render/store -> UGC shared production engine -> 4 full video productions with quality checks.

## Second Production Quality Upgrade (2026-12-14, lokal)
- N: UgcOsProductShowcase portrait composition improved (larger screenshots, subtitles, chips, brand glow, safe zones). IMPLEMENTED / locally VERIFIED.
- N: Quality Gate 2.0 (decode, black/freeze, metadata, artifact checks) IMPLEMENTED / locally VERIFIED.
- P: Segmented adaptive rendering with resume and PRODUCTION_PORTRAIT 1080x1920 profile IMPLEMENTED / locally VERIFIED (30s/900 frames).
- L/S: 8-role business workflow dry-run remains SIMULATED_NO_MODEL_CONNECTION.
- T: PRODUCTION_QUALITY_VERIFIED NOT set — external provider/TTS/rights review and owner approval outstanding.

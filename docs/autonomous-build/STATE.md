## 2026-12-08 — PR #115 P0 regression repair (DRAFT / CI_PENDING)

Restored all 17 legacy navigation targets and radar-count in the grouped shell; reused app.js authentication, API and routing instead of duplicate dashboard runtime. Added read-only cockpit status, exception summary, assistant toggle, responsive CSS and regression tests. No backend changes, no STOP mutation, no P1–P3, no merge or deployment authorized. Prior CI 546/550 is historical for e08b5a0 only. Current full CI, browser acceptance, design screenshots, MECE/RLS and two isolated qa:full runs remain unverified. Local uncommitted reports not available. Final P0 acceptance BLOCKED pending evidence.

# STATE

## 2026-12-08 — PR #115 regression recovery
Draft only. Restored legacy app.js as sole runtime and all 17 navigation contracts; cockpit shell and read-only publishing exception summary use existing data. Global STOP remains unknown in UI unless authoritative evidence exists; publishing blocker is explicitly scoped. No backend changes or activation. Full design, five-factor exceptions, browser, CI and quality gates remain pending. No merge/deployment approval.


## Roadmap-Update 2026-12-08 — P0–P3

Status: ROADMAP_UPDATE_ONLY / IMPLEMENTATION_NOT_VERIFIED. Owner-Cockpit-Branch integration/owner-cockpit-integration lokal fertig gemeldet, nicht unabhängig geprüft; Commit 045b7da gemeldet. Historische Tests sind keine aktuelle Abnahme. P0 offen: aktuelle main-Basis, Funktionserhalt, Design, API-Verträge, DB-gestützte QA, Screenshots und Sicherheitsgates. P1 gemeinsame Task-/Action-Projektion, P2 Exception-to-Action und Kampagnenvorlagen, P3 optionaler ClickUp-Adapter sind geplant, nicht implementiert gemeldet. Kanonischer Plan: ../../MASTER_ROADMAP_POST_K.md. Keine Freigabe für Code, Merge, Deployment, Publishing, STOP-Aufhebung oder Paid-Provider.

## TikTok-Sandbox-Blocker & öffentliche Website (2026-12-03)

- Status: **TIKTOK_DESKTOP_OAUTH_READY · PUBLIC_WEBSITE_LIVE · EXTERNAL_BLOCKERS_OPEN**.
  Vollständiger Bericht: `TIKTOK_SANDBOX_COMPLETION_REPORT.md`.
  Branch `feature/phase-l`, HEAD `1b50efa` — **kein Commit, kein Push, kein Merge**
  auf dem Arbeitsbaum; alle 44 uncommitted-Pfade erhalten.
- **Sicherheitsvorgaben unverändert:** `docs/completion/controller/STOP` aktiv,
  `PUBLISHING_LIVE_ADAPTERS=0`, `TRUST_PROXY=0`,
  `API_INTEGRATIONS_OAUTH_BASE_URL` unset, kein Tunnel, kein öffentliches
  Backend, keine Kostenstellen, keine Secrets in Git/Logs/Frontend, keine
  öffentlichen TikTok-Posts, kein Audit-Umgehen, keine destruktiven
  Git-Operationen, keine vorgetäuschten Testergebnisse, keine
  Agentenaktivierung.
- **TikTok Desktop Login Kit** umgesetzt und getestet:
  `TIKTOK_OAUTH_MODE` (opt-in, Default `web`, Fail-Closed →
  `INVALID_TIKTOK_OAUTH_MODE`), Loopback-Redirect aus dem Request-Origin
  (Fail-Closed → `TIKTOK_DESKTOP_LOOPBACK_REQUIRED`, beide 503), S256-PKCE im
  von TikTok geforderten **hex**-Encoding, Encoding reist als `hex:<64hex>` im
  gespeicherten Challenge. Session-, Rollen- und State-Prüfungen unverändert;
  State wird erst nach allen lokalen Prüfungen verbraucht.
  `code_verifier` nur bei PKCE → YouTube-Flows unberührt.
- **Callback-URI bestätigt:**
  `http://127.0.0.1:3000/api/api-integrations/oauth/tiktok/callback`
  (Codepfad + Live-Antwort `400 INVALID_OAUTH_CALLBACK`, kein 404).
- **Live verifiziert** gegen den laufenden Server: Redirect-URI loopback,
  `code_challenge` 64 Zeichen hex (`hex64=true`) — nur im Desktop-Modus
  möglich, Scope `user.info.basic,video.publish`, Cookie
  `ugc_api_oauth` `Path=/; HttpOnly; SameSite=Lax; Max-Age=600`.
- **Lokale Konfiguration:** `.env:77 TIKTOK_OAUTH_MODE=desktop` (gitignored,
  nicht im Status). Dienst neu gestartet, damit `dotenv/config` den Wert lädt.
- **Credential-Eingabe geprüft, nicht doppelt implementiert:**
  `api-integration-credential-form` mit `type="password"`,
  serverseitig AES-256-GCM (`encryptCredential`),
  `POST /api/api-integrations/:provider/credentials` (Rate-limit 20/min,
  Operator-Rolle); Antwort liefert nur `credentialHint`, nie das Secret.
- **Öffentliche Website (kostenlos, GitHub Pages):**
  `https://kaishinglo-create.github.io/ugc-affiliate-creator-clipping-os/`
  — 8 Seiten (`index`, `features`, `roadmap`, `privacy`, `terms`, `imprint`,
  `contact`, `data`) + `styles.css` + `assets/mark.svg`. Alle 11 Pfade auf
  HTTP 200 geprüft, HTTPS erzwungen (301). Veröffentlicht über **neuen,
  separaten Branch `gh-pages`** aus einem temporären Verzeichnis außerhalb
  des Arbeitsbaums — der Arbeitsbaum wurde nicht committet, nicht gestasht.
  Quelle liegt neu unter `website/` (untracked).
- **Bestehende Vercel-Seite geprüft, nicht dupliziert:** kein `vercel.json`,
  kein `.vercel`, `vercel whoami` = Logged out, keine Vercel-Konfiguration
  jemals im Repository; `https://ugc-affiliate-creator-clipping-os.vercel.app`
  liefert weiterhin 200, ist aber nicht pflegbar. Deren Farbwelt und Wortmarke
  wurden als Designvorlage **übernommen**, nicht neu erfunden. Als
  `homepageUrl` unverändert gelassen.
- **Branding:** Im Repository existiert **kein** offizielles Logo-Asset.
  Verwendet wird eine neu erstellte typografische Wortmarke „UGC OS" plus
  geometrische Bildmarke — **ausdrücklich nicht als offiziell bestätigt**
  gekennzeichnet.
- **Rechtstexte** strikt aus der tatsächlichen Datenverarbeitung (bcrypt 12,
  genau 2 Cookies, FORCE-RLS, Audit-Redaktion, lokale Medien, keine Telemetrie,
  keine Zahlungsabwicklung). Nicht behauptet: E-Mail-Verifikation,
  Passwort-Reset, Kontolöschung, Datenexport, GDPR-Konformität
  (`legalComplianceClaimed: false`), KDP-Integration, „AI Marketing Agency",
  Impressumsangaben.
- **Sechs Geschäftsbereiche** abgebildet, Status ehrlich: UGC Affiliate /
  Clipping / Agent Control = vorhanden; Creator Revenue / Amazon KDP /
  AI Marketing Agency = **geplant** und als solches gekennzeichnet.
- **Gates:** `tsc --noEmit` 0 · `eslint .` 0 · Build 0 (240 JS-Dateien) ·
  `tests/api-integrations-oauth.test.ts` **15/15** · 7 API-Integration-Suiten
  **24/24** · `qa-full` über den finalen Stand **passed, exit 0,
  519/519 Tests in 129 Dateien, 0 failures**
  (`/tmp/opencode/qa-full-run3.log`,
  Report `…/qa-full-2026-12-03T02-13-49-532Z-20226/report.json`).
  Vor den Gates geprüft: keine parallelen Schreibarbeiten (15-Min-Fenster).
- **Externe Blocker (nicht technisch lösbar):**
  **B1** Anbieter-/Impressumsangaben fehlen vollständig (im Repo nur
  `LICENSE:3 Copyright (c) 2026 kaishinglo1982` und GitHub-Handle
  `kaishinglo-create`) — nichts erfunden, auf `imprint.html` einzeln als
  „Offen" ausgewiesen. **B2** keine Kontakt-E-Mail hinterlegt; einziger Weg
  sind öffentliche GitHub-Issues. **B3** `TIKTOK_CLIENT_KEY`/`SECRET` fehlen →
  echter TikTok-Autorisierungslauf noch nicht möglich. **B4** Sandbox nur für
  private Videos bis App-Audit (nicht umgangen). **B5** kein offizielles
  Logo. **B6** Vercel nicht pflegbar (ausgeloggt). **B7** Kontolöschung,
  Datenexport, E-Mail-Verifikation, Passwort-Reset, automatische Fristen
  nicht implementiert und auch nicht behauptet.
- **TikTok-Portal-Formularwerte** vollständig vorbereitet (Bericht Abschnitt 7):
  Authorize/Token-URLs, Redirect-URI, Scopes, PKCE-Regeln, `client_key`,
  Website-/Datenschutz-/Nutzungsbedingungs-/Impressums-/Kontakt-URL,
  Beschreibungstext.

## Post-L Reparatur- & Sicherheitspaket — lokale Abnahme (2026-12-03)

- Status: **POST_L_REMEDIATION_LOCAL_ACCEPTANCE_COMPLETE**.
- Branch `feature/phase-l`, HEAD `1b50efa1dc94fd2c0478705b2dcf1c03a8896e0a`,
  `origin/main` = `68de13a…` (lokaler Branch voraus; kein Push/PR/Merge/Commit).
  Arbeitsbaum: 43 uncommitted-Pfade = 39 modified + 4 untracked (35 Code-/Test-
  Pfade des Pakets, 4 Dokumentationsdateien dieser Abnahme, 3 neue Tests,
  `website/` aus einer fremden parallelen Quelle — alles erhalten, nichts
  committet).
  `docs/completion/controller/STOP` bleibt aktiv; kein Controller-/Supervisor-
  Start, kein Deployment, Publishing, Paid-Provider oder externer KI-Aufruf.
- Behobene Befunde (Code + Tests, alles uncommitted):
  - **STOP global:** `discovery.ts` (Reservierung und externer Call),
    `media-download.ts` (409 vor DNS/Lookup), `publishing.ts` (Check direkt
    neben dem Kill-Switch), `jobs.ts::claimJobById` (Gate + zweiter Check vor
    dem Lease-Write), `phase-g-pipeline.ts` (Preflight →
    `skipped`/`STOP_ACTIVE`), `recovery-engine.ts` (`recoveryStopped()` ohne
    Fensterbedingung), `account-refresh-scheduler.ts` (`refreshStopped()` →
    `stopGateActive()`), Media-Prozess in `index.ts` (zweiter STOP-Check).
    Engine/Orchestration prüfen `stopGateActive()` bereits auf Branch-HEAD.
  - **K4-Governance:** Kill-Switch-Recheck vor dem Reservierungs-Write
    (TOCTOU), Workspace-Binding fremder Approvals, Cap-Race → genau 1 Gewinner.
  - **Free-only/Budget:** `isFreeModel`-Check der Gateway-Antwort;
    `/api/ollama/chat` läuft über `reserveRequest`/`recordRequestUsage(…,
    extra)` — beide KI-Pfade teilen jetzt ein Tagesbudget (`ai_request`);
    `agent-runtime` übergibt nur `input.provider`.
  - **B2 Quality-Gate-Containment:** `evaluateClip` nutzt
    `assertWorkspaceMediaPath`; `realpath`-Prüfung gilt jetzt auch für
    Basenamen → Symlink-Flucht aus dem Workspace-Root wird mit 400 abgelehnt;
    der Report persistiert nur den Basenamen.
  - **B1 FE/BE-Verträge:** Clipping-/Media-Studio in `public/app.js` an die
    echten Verträge angepasst (Upload `{name,contentBase64}`, Job
    `sourceName+clips[]`, Result `payload.result.items/transcription`,
    durationMs→Sekunden); Test-Verträge in `frontend-controls.test.ts` korrigiert.
  - **Operator-Rolle:** Memory POST/supersede/purge, Approvals decide,
    Orchestration-Approve, Browser-Control-Approve → MEMBER erhält 403
    `INSUFFICIENT_ROLE`; Owner/ADMIN bleiben erlaubt.
  - **Memory-ACL:** `supersedeMemory` erzwingt dieselbe rollenbasierte
    Sichtbarkeit wie die Read-Pfade (Scope-Negativfall → `null`).
  - **K3-Revenue-Attribution:** `revenueFeedback()` attribuiert über
    `clickId`, eigener `unattributed`-Bucket, Provision nur aus
    `approved`/`paid` (Test: 530 Cent korrekt aufgeteilt).
  - **Media-Rights:** `mediaRightsStatus`/`assertMediaRights`/
    `registerDerivedMedia` — Rechte sind eine gespeicherte Fakt über die
    Quelle, nie eine UI-Assertion; unbekannt → fail closed; Release und
    Quality-Evaluate nutzen die Fakt statt `body.rightsStatus`.
  - **TikTok Desktop-OAuth opt-in:** `TIKTOK_OAUTH_MODE` (web-Default,
    fail-closed bei Tippfehler, hex-S256-PKCE, Loopback-Redirect), in
    `.env.example` dokumentiert; bestehende Web-Verbindungen unberührt.
- Tests: **519/519 in 129 Dateien**. Neu: `fe-be-contract` (4: 102 FE-Calls
  gegen 269 BE-Routen, 0 unmatched, 0 Method-Mismatch), `member-role-403` (6),
  `quality-route` (5: erlaubter Pfad + `/etc/passwd` + `../` + Basename- und
  absoluter Symlink-Flucht + leerer Pfad). Erweitert: `stop-gate` (7),
  `media-jobs` (6, inkl. STOP mid-run → `cancelled`), `k4-governance` (+2),
  `phase-i` (+1 Idempotenz), `k3-opportunity` (+1 Attribution),
  `enterprise-memory` (+1 Supersede-Scope). Gates: `tsc --noEmit` 0,
  `eslint .` 0, Build 0.
- qa:full: **2 gültige grüne Läufe** über den finalen Stand —
  `qa-full-2026-12-03T01-03-56-833Z-11053` (PASSED, 519/519, exit 0) und
  `qa-full-2026-12-03T02-13-49-532Z-20226` (PASSED, 519/519, exit 0, nach der
  Race-Fix-Iteration). Lauf `01-30-58-765Z-15076` scheiterte ausschließlich am
  Claim-Race des neuen Media-STOP-Tests (200-ms-Sleep) und wurde durch
  Polling bis `RUNNING` behoben; seither 3× lokal + `--maxWorkers=1` wiederholt
  grün. Zwischenlauf-1-und-3 änderte sich nur diese Testdatei, der Quellcode
  ist identisch.
- Dienste nach Abnahme: `ugc` läuft (pid 24654, `/health` 200), `control` und
  `browser` gestoppt; STOP verhindert die Job-Ausführung.
- Offene Blocker: Vercel-MCP-/CLI-Auth wartet auf User-OAuth (alter
  Device-Code ungültig); finale Passwort-Rotation
  (`~/.local/share/opencode/rotate-service-password.sh`) erst nach
  Sitzungsende; `origin/main` ≠ lokaler HEAD → **Phase-L-GitHub-Integration**
  (Plan `GITHUB_INTEGRATION_PLAN_POST_K.md` §11) ist der nächste externe
  Schritt und erfordert explizite Freigabe.
- Nicht behoben (bewusst außerhalb des Pakets, in den Audit-Berichten als offen
  vermerkt): Browser-`/download`-No-op und in-memory-Sessions, UI-Ehrlichkeits-
  Reste, Sicherheitsreste (Audit-Hashkette, Env-in-argv, Four-Eyes),
  Konsolidierungsschuld/Duplikate, externe Live-Nachweise, Branch-Schutz/PR #80.

## Post-K-Master-Audit & Phasen-K-Finalisierung (2026-12-02)

- Status: **PHASE_K_GITHUB_INTEGRATION_COMPLETE / PHASE_L_LOCAL_ACCEPTANCE_COMPLETE /
  PHASE_M_ANALYSIS_COMPLETE / POST_K_PRODUCT_READINESS_NOT_MET**.
- Read-only, ohne Push/PR/Merge, Deployment, Publishing, Paid-Provider oder
  Controller-Start. `docs/completion/controller/STOP` aktiv; Controller/
  Supervisor und `ugc`/`control` gestoppt (`services.sh status`: `pid=none`).
- „41 uncommittete Änderungen" abschließend geklärt: historisch 9 modifizierte
  + 32 untracked Pfade auf `a159c83` (`POST_K_INVENTORY_AUDIT.md:33-36`,
  Fassung 2026-11-30), vollständig über PR #103/#104 in `main` integriert.
  Bei Auditsbeginn `git status --porcelain` = 0; 11 lokale Commits / 32 Dateien
  auf `feature/phase-l` sind ein anderer Datensatz. Nach dem Audit sind nur
  Dokumentationsdateien uncommitted (Scope in `PROGRESS.json` vermerkt).
- Freeze verifiziert: K `1950ec57…` (305 Dateien), L `373ff469…` (323 Dateien,
  HEAD `f8f9263…`); seit L-Freeze nur zwei Docs-Commits, Code-Diff leer.
- Job-Differenz bestätigt: 6.863 eindeutige Zeilen (6.713 SUCCEEDED + 150
  DEAD_LETTER), 7.556 Ereignisse = +600 DL-Retries + 93 Re-Claims; unabhängiger
  ID-Abgleich 530/530/527/0, 9/9 Checks, `outcome=passed`.
- GitHub live geprüft: PR #100 CLOSED/Draft/`CONFLICTING` (superseded), #103
  und #104 MERGED, PR #80 OPEN/`CONFLICTING`, `main` = `origin/main` =
  `20866bc…`, CI `46533571939` SUCCESS, Branch-Schutz `main` fehlt (404).
  `feature/phase-l` hat keinen Remote-Branch/PR; `main` ist direkter Vorfahre
  → keine Merge-Konflikte. Kein Push/PR/Merge ausgeführt.
- Vollständige GitHub-Integrationsvorbereitung für Phase L (9 Schritte und
  Abnahmekriterien) in `GITHUB_INTEGRATION_PLAN_POST_K.md` §11 — trocken,
  nicht ausgeführt; Freigabe weiterhin erforderlich.
- Fünf geforderte Dokumente erstellt/fortgeschrieben: `POST_K_INVENTORY_AUDIT.md`,
  `AGENT_RUNTIME_GUARDRAILS_AUDIT.md`, `INTEGRATION_CAPABILITY_MATRIX.md`,
  `MASTER_ROADMAP_POST_K.md`, `PRODUCT_READINESS_REPORT.md`; `PROGRESS.json`
  Top-Level-Status synchronisiert.
- Vier im Code verifizierte Bugs als `CODE_BLOCKED` dokumentiert: Clipping-
  Studio-Verträge (`public/app.js:811,822,798-805`), `/api/quality/evaluate`
  ohne Pfad-Containment, `revenueFeedback()` ohne `id` im Select,
  `refreshImprovements()`-Field-Mismatch. Weitere Lücken: STOP kein globaler
  Runtime-Stopp, Free-only nicht im Runtime-Pfad, Phase-L-Artefakte ohne
  Laufzeitkonsument, Memory-ACL aus Query, K4-Check vom Aufrufer steuerbar.
- Roadmap widerspruchsfrei dedupliziert: ein Runtime/Queue/Scheduler, eine
  DB, ein Agentenmodell, ein STOP-Gate, ein Budget, ein Secret-Pfad, ein
  Browser-/MECE-Pfad. L.0/L.9/L.10, N.8–N.10, O.9, Q.5 als konkrete
  Arbeitspakete mit Zielen, Bausteinen, Lücken, Abhängigkeiten, Security,
  Free-only, Abnahme und Tests beschrieben. Keine neuen parallelen Systeme.
- STOP bleibt aktiv, Controller/Supervisor gestoppt; kein Deployment,
  Publishing, Paid-Provider, 24/7-Betrieb oder Produktivfreigabe.

## README aktualisiert (2026-12-02)

- Auf ausdrücklichen Wunsch des Projektinhabers README auf GitHub aktualisiert:
  Commit `5038148122db5dd7b862a4991b87109c6836d150`.
- Phase K auf geprüfter Code-Basis `20866bc…` integriert; CI Run
  `46533571939` SUCCESS. Diese CI-Aussage bezieht sich auf jene Basis,
  nicht auf die anschließenden Dokumentationscommits.
- Phase L laut bereitgestelltem lokalem Audit: 474/474 Tests in 123 Dateien,
  2× qa:full erfolgreich, RLS 61 Tabellen/0 Befunde; GitHub-Integration
  weiterhin ausstehend. Lokaler Stand nicht erneut auf dem Rechner geprüft.
- Phase M laut demselben Audit nur analysiert; N–T geplant.
- README benennt die vier gemeldeten Codefehler, offene Runtime-/Berechtigungs-
  und Free-only-Lücken sowie fehlende externe Live- und Betriebsnachweise.
  Ältere Berichte unten sind historische Stände, keine Widerlegung dieses Audits.
- Node-Mindestversion, Scripts und Konfiguration gegen package.json und
  .env.example geprüft; alle relativen README-Dateilinks gegen den GitHub-Baum
  validiert. Kein erneuter Testlauf für diese reine Dokumentationsänderung.
- Keine Phase-L-Codeintegration, kein Deployment, Publishing, Provider-Aufruf
  oder Controller-Start durch diese Änderung. Produktionsreife nicht erreicht.
  Letzter gemeldeter lokaler STOP-/Dienstestatus bleibt eine Audit-Angabe.

## Phase M — Analyse abgeschlossen, Implementierung nicht gestartet (2026-12-01)

- Status: **PHASE_M_ANALYSIS_COMPLETE / IMPLEMENTATION_NOT_STARTED**.
- Read-only Bestandsaufnahme und Deduplizierung gegen Phase-L-Stand und
  bestehende Plattform-Infrastruktur in `PHASE_M_IMPLEMENTATION_PLAN.md`.
- M.0 erledigt; M.1/M.2/M.5/M.6 PART (bestehende Modelle/Routen/Views
  erweiterbar); M.3/M.4/M.7 MISSING; keine DUPLICATE-Funktionen geplant.
- Keine zweite Runtime, Queue, Credential-, Browser-, Memory- oder
  Audit-Architektur. Öffentliche Antworten/Verträge/Reuse nur über bestehende
  Approval-/Kill-Switch-Gates. Keine Paid-Provider, kein Push/PR/Merge.

## Phase L — lokale Gesamtabnahme abgeschlossen (2026-12-01)

- Status: **PHASE_L_LOCAL_ACCEPTANCE_COMPLETE**; Branch `feature/phase-l`,
  HEAD `f8f9263731d1e04bc1f3807a4fbf8aed59c2eed4`. Working Tree sauber,
  `git diff --check` sauber, kein Push/PR/Merge.
- L.1–L.8 abgeschlossen: Registry, Versionierung, Evaluation, Memory,
  Wissenstransfer, Replay/Simulation, UI, Abnahme. Nachweis
  `PHASE_L_ACCEPTANCE.md`; Plan `PHASE_L_IMPLEMENTATION_PLAN.md`;
  Inventar `PHASE_L_INVENTORY.md`.
- Gates: Typecheck/ESLint/Build Exit 0; Vitest **474/474 in 123 Dateien**
  (0 failed, 0 skipped); 28 neue Phase-L-Tests; Playwright 9/9; MECE 30/30;
  Frontend 23/23; Medienregression PASS; RLS 61/0; Security-Scan 594/3/0;
  2× `qa:full` 474/474, Exit 0, Watchdog aus.
- 57 Migrationen (6 neue), Source-Freeze `373ff469…` (323 Dateien,
  reproduzierbar geprüft).
- STOP aktiv, Controller/Supervisor gestoppt, `ugc`/`control` gestoppt; kein
  Deployment/Publishing/Paid-Provider/24-7; keine Produktivfreigabe.

## Phase L — Implementierung in_progress (2026-12-01, historisch)

- Branch `feature/phase-l`, Basis `20866bc02aff3fe94847d7472bfd106a65033e08`,
  HEAD `78b227a`. Kein Push/PR/Merge, kein Deployment/Publishing.
- L.1 `6a85df3` Skill-Registry (Skill-Tabelle+RLS, Service, `/api/skills`, 4 Tests).
- L.2 `223655b` Versionierung/Dependencies (SkillVersion, Hash, Zyklen-/Cross-
  Workspace-Sperre, 5 Tests).
- L.3 `85666a0` lokale Evaluation + Aktivierungsgate (SkillEvaluation, 6 Checks,
  4 Tests; keine externen Calls).
- L.4 `78b227a` Enterprise Memory (Provenance/Retention/ACL, `/api/memory*`,
  5 Tests). Kein zweites Memory-System.
- Gates nach L.4: Typecheck/ESLint/`git diff --check` grün; neue Tests 18/18;
  vollständige Suite **464/464 in 121 Dateien**, Exit 0, 995,71 s, 0 Fehler;
  RLS **59 Tabellen/0 Issues** mit `ugc_os_app`; 55 Migrationen.
- Status: **PHASE_L_IMPLEMENTATION_IN_PROGRESS**. L.5–L.8, Phase-L-Abnahme,
  2× `qa:full` und Browser-Gates stehen aus.
- STOP aktiv, Controller/Supervisor gestoppt, keine externe Live-Aktion,
  keine Paid-Provider. Details: `PHASE_L_IMPLEMENTATION_PLAN.md` §12–13,
  `PHASE_L_INVENTORY.md`, `docs/testing/evidence/phase-l/baseline.json`.

## Phase K — GitHub-Integration abgeschlossen (2026-11-30)

- Freigabe für Push → PR → CI → Merge → Post-Merge-Verifikation war
  ausdrücklich erteilt; Deployment/Publishing/Produktivbetrieb/Controller/
  STOP-Aufhebung/Paid-Provider/24-7/externe Live-Aktionen waren ausgenommen.
- Pre-Push-Gate bestanden: Branch `integration/phase-k-c1-c9-2026-11-30`,
  HEAD `82955e69435bb05029c0e8105f5e56b591603c94`, Working Tree sauber,
  `git diff --check` sauber, STOP aktiv, Controller/Supervisor gestoppt,
  `ugc`/`control` gestoppt.
- Branch gepusht; Remote-SHA exakt `82955e6…`. Integrations-PR **#103**
  erstellt (`82955e6… → main`, kein Admin-Merge).
- PR-CI auf exakt `82955e6…`: `check` SUCCESS (Run `46530264283`, 4m32s),
  `monitoring` SUCCESS (Run `46530264235`). Keine weiteren Checks offen.
- Regulärer Merge: `2026-11-30T22:51:01Z`, Merge-Commit
  `84728dd4d0cb8188539268521eb1dee54d12ed83`; `origin/main` und lokales
  `main` zeigen exakt darauf. Baum identisch mit PR-Head, nur der Merge-
  Commit kam hinzu.
- Post-Merge-CI Run `46531114625` auf `84728dd…`: **SUCCESS** (abgeschlossen
  `2026-11-30T22:56:14Z`).
- PR #100 nach verifiziertem main als `superseded` geschlossen
  (`2026-11-30T22:56:58Z`), nicht gemergt. Sein Inhalt ist vollständig durch
  den Integrationsstand ersetzt; main enthält zusätzlich die Re-Fence-Prüfung
  vor dem MCP-Call und 3 statt 2 Cgroup-Tests.
- Status: **GITHUB_INTEGRATED = true**,
  **PHASE_K_GITHUB_INTEGRATION_COMPLETE**, `productionRelease = false`.
  Externe Live-Verifikation weiterhin offen; keine Produktionsfreigabe.
- STOP weiterhin aktiv, Controller/Supervisor gestoppt, `ugc`/`control`
  gestoppt, kein Deployment/Publishing/Paid-Provider/24-7-Betrieb.

## Phase K — lokale Integration (Zwischenstand, 2026-11-30)

- Integrationsbranch `integration/phase-k-c1-c9-2026-11-30` (nur lokal),
  C1–C9 auf `a159c83` committet (`7736e13` … `6b1cd98`). Kein Push/Merge.
- PR #100 bytegenau geprüft: lokaler Stand funktional Obermenge (Re-Fence
  vor MCP-Call, gleicher Cgroup-Wrapper, 3 statt 2 Tests); nicht erneut
  angewendet. Nachweis `docs/testing/evidence/phase-k/pr100-byte-compare.json`.
- Komplette lokale Gesamtabnahme grün: Typecheck/ESLint/Build Exit 0;
  Vitest **446/446 in 117 Dateien**; `qa:full` #1
  `qa-full-2026-11-30T21-41-34-649Z-84476` 446/446 (Watchdog aus, 812,51 s)
  und #2 `qa-full-2026-11-30T21-55-38-126Z-87526` 446/446 (Watchdog aus,
  870,69 s); Playwright 9/9; MECE 30/30; Frontend 23/23; Medienregression
  PASS; RLS 55 Tabellen/0 Issues (`ugc_os_app`); Security-Scan 574 Dateien/
  3 Werte/0 Findings; Freeze `1950ec57…` unverändert.
- Zwischenstands-Status (vor Push/Merge): **LOCAL_INTEGRATION_COMPLETE /
  PUSH_PENDING / CI_PENDING / GITHUB_INTEGRATED = false**. Durch den
  Abschnitt oben überholt, aber als Nachweis erhalten.
- STOP aktiv, Controller/Supervisor gestoppt, `ugc`/`control` gestoppt,
  kein Deployment/Publishing und keine 24/7-Aktivierung.
- Nachweise: `GITHUB_INTEGRATION_PLAN_POST_K.md` §8–9.

## Post-K-Master-Audit — Finalisierung (2026-11-30)

- Phase K bleibt lokal abgeschlossen: **PHASE_K_LOCAL_ACCEPTANCE_COMPLETE**;
  Produktivfreigabe, externe Live-Verifikation, 24/7-Betrieb und
  operationales RPO/RTO weiterhin offen.
- Job-Differenz 6.863/7.556 abschließend geklärt: 6.863 eindeutige Zeilen
  (6.713 SUCCEEDED + 150 DEAD_LETTER), 0 offene Jobs; +600 Versuche aus
  150 DL × (5−1), +93 Re-Claims erfolgreicher Jobs = 693 = 7.556 − 6.863.
  Unabhängiger ID-Abgleich: 530 erzeugte = 530 finale IDs, 527 erfolgreich,
  3 DL, 587 Versuche, 9/9 Prüfungen true, `outcome=passed`
  (`docs/testing/evidence/phase-k/soak-id-accounting.json`). Nachweis in
  `PHASE_K5_ACCEPTANCE.md` §3.1.
- Freeze erneut verifiziert: Hash `1950ec57…`, 305 Dateien, unverändert;
  Arbeitsbaum weiterhin uncommittet (`HEAD == origin/main == a159c83`).
- PR #100: OPEN, Draft, MERGEABLE/CLEAN, 3 Dateien, +25/−2, Checks
  `check`/`monitoring` SUCCESS; kein Push/Merge.
- Fünf geforderte Audit-/Roadmap-Dateien erstellt: `POST_K_INVENTORY_AUDIT.md`,
  `AGENT_RUNTIME_GUARDRAILS_AUDIT.md`, `INTEGRATION_CAPABILITY_MATRIX.md`,
  `MASTER_ROADMAP_POST_K.md`, `PRODUCT_READINESS_REPORT.md`; zusätzlich
  `GITHUB_INTEGRATION_PLAN_POST_K.md` (vorbereitet, nicht ausgeführt).
- Gesamturteil: **POST_K_PRODUCT_READINESS_NOT_MET** — lokal technisch
  belastbar, aber ohne externe Live-Nachweise, ohne Skill-/Memory-/KDP-
  system und ohne Wirtschaftlichkeitsbeleg nicht produktionsreif.
- Controller/Supervisor gestoppt, `docs/completion/controller/STOP` aktiv,
  kein Deployment, kein Publishing, keine kostenpflichtigen Provider.

## K.5–K.8 — lokale Gesamtabnahme (2026-11-30)

- **K.5:** 30-min-Soak `2026-11-30T15:02:27Z`–`15:32:55Z`: 6.863 Jobs
  erzeugt, 7.556 Abschlüsse inkl. 843 Crash-Recoveries, 150 Dead-Letter,
  0 Worker-/Harness-Fehler, keine offenen Jobs, alle 5 Integritätsflags true;
  unabhängige 12-Sample-Messung derselben Workspace (58–96 erzeugt /
  40–103 abgeschlossen pro 10 s, SUCCEEDED 2.820 → 3.750).
  30-s-Lasttest: 322 Jobs, 331 Abschlüsse, 9,55 Jobs/s, 0 Fehler.
  Restore-Drill: 50 Migrationen, 62/62 Tabellen, 16 RPO-Probe-Zeilen,
  Snapshot-Lag 905 ms, Restore+Verify 4.984 ms. Operationales RPO/RTO
  ausdrücklich `NOT_MEASURED`.
- **K.6:** Owner-only Workspace-Erasure (`src/workspace-erasure.ts`,
  `POST /api/privacy/workspace-erasure`) inkl. nicht-kaskadierender
  `AgentRun`/`AuditEvent`-Löschung, Medienverzeichnis und pfadfreiem
  Audit-Receipt; 4/4 Tests. RLS-Audit 55 Tabellen/0 Issues mit
  `ugc_os_app` (kein Superuser/BYPASSRLS). Bedrohungsmodell
  `docs/security/THREAT_MODEL.md`.
- **K.7:** genau ein freier KI-Provider, keine Paid-SDKs/-Endpunkte, hartes
  Tagesbudget (Default 100, `0` deaktiviert), markierte deterministische
  Fallbacks ohne stillen Provider-Wechsel, datierte Free-Model-Allowlist;
  5/5 Tests. Externe Quoten `NOT_MEASURED`, Integrationen `EXTERNAL_BLOCKED`.
- **K.8:** Freeze `1950ec57…` (305 Dateien) nach allen Codeänderungen;
  Typecheck/ESLint/Build PASS; vollständige Suite **446/446 in 117 Dateien**;
  zwei isolierte `qa:full`-Läufe `qa-full-2026-11-30T16-12-51-788Z-65374`
  (851 s) und `qa-full-2026-11-30T16-27-27-064Z-68504` (924 s), je 446/446,
  Exit 0, Watchdog aus, DB-Rolle `ugc_os_app`; Playwright **9/9**, MECE
  **30/30**, Frontend **23/23**, Medienregression PASS; RLS 55/0;
  Secret-/Paid-Provider-Scan 567 Dateien/3 Werte/0 Findings. Betriebshandbuch
  `docs/operations/RUNBOOK.md`.
- Status: **PHASE_K_LOCAL_ACCEPTANCE_COMPLETE** (K.1–K.8 lokal verifiziert).
  Produktivfreigabe, externe Live-Verifikation, reales Betriebs-RPO/RTO und
  24/7-Betrieb bleiben offen. STOP aktiv, Controller/Supervisor gestoppt,
  kein Commit/Push/PR/Merge/Deploy, keine kostenpflichtigen Dienste.

## K.4 — technische Abnahme (2026-11-30)

- Zentraler Autonomie-Gate `src/k4-governance.ts`: Kill-Switch, STOP-Policy,
  Freigabe (workspace-/aktionsgebunden, Ablauf/Widerruf), Tagesbudget,
  Sandbox-Command-Policy und Audit in einer Workspace-Transaktion.
- Negative Tests `tests/k4-governance.test.ts` 4/4 (fehlende/gefälschte
  Freigabe, Budget, Kill-Switch, Sandbox-Blockade); gezielte K.4-Suiten 34/34.
- `recoveryStopped()` nutzt `PHASE_K_RECOVERY_STOP_FILE` (Produktionsdefault
  unverändert) — Tests manipulieren kein Repository-STOP-File.
- Freeze `745cff4a…`; Typecheck/ESLint/Build PASS, 437/437 Tests in 115
  Dateien, zwei qa:full-Läufe 437/437 (Watchdog aus), Secret-Scan 0 Treffer.
- Status: **PHASE_K4_TECHNICAL_ACCEPTANCE_COMPLETE**. Kein Commit/Push/PR,
  kein Controller-Start, STOP aktiv. K.5–K.8 offen.

## K.3 — technische Abnahme (2026-11-30)

- K.3.1–K.3.7 umgesetzt: echter FFmpeg-UGC-Generator (1080×1920, 9 s,
  Provenienz/SHA-256, `syntheticMedia:true`), Research-/Competitor-Auswertung,
  Opportunity-Scoring, Affiliate-Opportunities, A/B-Tests mit Freigabegate und
  Revenue-Feedback — alles aus persistierten Workspace-Daten.
- Module: `src/k3-opportunity.ts`, `src/k3-ab.ts`, `scripts/verify-k3-video.ts`;
  keine neuen Modelle, keine parallele Runtime.
- Typecheck/ESLint/Build PASS, vollständige Suite **433/433 in 114 Dateien**.
- Offen: zwei isolierte qa:full-Läufe, Browser-Gates und Secret-Scan auf dem
  K.3-Stand; externe Quellen/Credentials blockiert. Nachweis:
  `PHASE_K3_ACCEPTANCE.md`.
- Zwei isolierte qa:full-Läufe 433/433 (Watchdog aus), Playwright 9/9, MECE
  30/30, Frontend 23/23, Medienregression PASS, Secret-Scan 0 Treffer.
- Status: **PHASE_K3_TECHNICAL_ACCEPTANCE_COMPLETE**. Externe Live-Verifikation
  und Produktivfreigabe offen. Kein Commit, Push, PR, Deployment, Publishing;
  STOP aktiv. K.5–K.8 bleiben offen.

## K.2 — technische Abnahme (2026-11-30)

- K.2-Funktionen (Token-Refresh/Widerruf, Multi-Account, YT/TikTok/IG,
  MCP/API Anything, kontogebundenes Publishing, Credential-Store, Guardrails,
  FS-/Netzwerk-Isolation, Ressourcenlimits) lokal geprüft: 34/34 in 17 Suiten.
- Nachbesserungen: cgroup-opt-in-Profil (PR #100 Inhalt lokal nachgezogen,
  nicht gemergt), Incident-Resolver-Workspace-Filter, negative Cross-Workspace-
  Tests für alle vier RLS-Ausnahmen (AuditEvent/Membership/AgentRun/Incident).
- Freeze `50fd0342…`; Typecheck/ESLint/Build PASS, 430/430 Tests in 113
  Dateien, zwei isolierte qa:full-Läufe 430/430 (Watchdog aus), Secret-Scan
  4×596 → 0 Treffer.
- Status: **PHASE_K2_TECHNICAL_ACCEPTANCE_COMPLETE**,
  **PHASE_K3_NOT_STARTED**, **EXTERNAL_LIVE_VERIFICATION_PENDING**.
- Controller/Supervisor gestoppt, STOP-Flag aktiv (für lokale Tests kurzzeitig
  beiseite gelegt und sofort wiederhergestellt). Kein Commit/Push/PR/Merge,
  kein Deployment, kein Publishing. Nachweis: `PHASE_K2_ACCEPTANCE.md`.

## Phase J — technische Repository-Abnahme (2026-11-29)

- Arbeitspakete J.1–J.6 in PR #35–47 integriert; Referenz-Merge `dccdbe853e95a4de7c71f1304ee01b90032736f4`.
- Finaler PR #47: CI 46238308923 und Monitoring 46238308901 SUCCESS; Typecheck, Build, Tests, ESLint und Playwright erfolgreich. Isolierter Restore: CI 46234596516 SUCCESS.
- Status: **PHASE_J_TECHNICAL_ACCEPTANCE_COMPLETE**, **PHASE_J_OPERATIONAL_VERIFICATION_PENDING**. Keine Produktionsfreigabe.
- Offen: produktiver 24/7-Nachweis, tatsächlicher Betriebsdaten-Restore, externe Provider-Quoten, automatische Alert-Zustellung und lokale Betriebsprüfung. Workspace-Inventar explizit.
- Kein Controller-/Supervisor-Neustart, kein Deployment/Publishing, keine STOP-Aufhebung durch diese PRs. Phase K nicht gestartet.
- Nachweise: `PHASE_J_ACCEPTANCE_REPORT.md`.

## Phase J — Health-/Incident-Monitor (2026-11-29)

- Basis ist GitHub-main `ebc621d`. Der Monitor ist explizit startbar und prüft einen gewählten Workspace.
- 19/19 fokussierte Tests bestanden. Separater Smoke-Test mit PostgreSQL und App-Rolle: drei Vorfälle mit drei Audit-Einträgen, bei aktivem Kill-Switch jeweils null.
- Im anschließenden Arbeitspaket wurden geplante Selbstheilungsfenster über Planungs-API und Monitor integriert. Migration 20261129010000 in isoliertem PostgreSQL angewendet. 20/20 fokussierte Tests bestanden, darunter Fenstergrenzen und parallele Ausführung. Typecheck, Lint und Build erfolgreich.
- Arbeitspaket 3 verbindet Backlog, statische Patch-Prüfung im temporären Git-Index und menschliche Übernahme. Migration 20261129020000 im Test-PostgreSQL angewendet. 21/21 fokussierte Tests grün.
- Historischer Zwischenstand: Arbeitspakete 4–6 waren zu diesem Zeitpunkt offen; siehe aktuellen Status oben.

## Phase I — lokale Implementierung abgeschlossen (2026-11-28)

- Branch `feature/phase-i-self-healing-self-improving`, Baseline `main` `5c41045`.
  Uncommittete Doku-Änderungen aus Phase H vorab gesichert unter
  `/tmp/opencode/phase-i-recovery/`; kein fremder Arbeitsstand verworfen.
- Bestehende Module `src/self-healing.ts` und `src/self-improving.ts` wurden
  erweitert, nicht dupliziert (`PHASE_I_INVENTORY.md`).
- Neu: `Incident` (bestehendes Phase-12-Modell additiv erweitert), `RecoveryRun`,
  `ImprovementTask`, `SandboxRun`; Migration `20261128010000`; 45 Migrationen.
- Module: `incident-monitor`, `recovery-engine` (alle sechs INC-PH-Fälle,
  Freigabe/Budget/Kill-Switch/Rollback), `improvement-engine`, `coding-agent`
  (Sandbox opt-in), `phase-i-agent-context` in bestehender Hierarchie.
- Freeze `33203e43…`; Typecheck/ESLint/Build PASS; 362/362 Tests in 88 Dateien;
  zwei isolierte `qa:full`-Läufe (707,51 s / 674,50 s) grün, Watchdog aus;
  Playwright 9/9, MECE 30/30, Frontend 23/23, Medienpipeline PASS,
  DB-Verifikation PASS, Secret-Scan 0 Treffer.
- Controller/Supervisor gestoppt, STOP-Flag gesetzt; kein Commit/Push/PR/Merge,
  Deployment oder Publishing. Status: **PHASE_I_READY_FOR_COMMIT**.
- Phase J vorbereitet (`PHASE_J_PREPARATION.md`), nicht gestartet.

## Phase H — Main-Integration abgeschlossen (2026-11-28)

- PR #33 freigegeben und regulär gemergt: Merge-Commit
  `5c4104595d0e23e1fefbd3bc352f532e855d712f`, `mergedAt 2026-11-28T00:12:19Z`.
  Lokales `main` per Fast-Forward synchronisiert; lokal = remote = `5c41045`,
  Arbeitsbaum sauber.
- Post-Merge-CI `46086634835` SUCCESS (2m24s, `check pass`). PR-CI auf finalem
  Head `b1ef978`: `46085862369` SUCCESS.
- Regression auf `main`: Typecheck/ESLint/Build PASS; 354/354 Tests in 87
  Dateien; isolierter `qa:full`-Lauf läuft bzw. ist im
  `PHASE_H_MAIN_INTEGRATION_REPORT.md` dokumentiert.
- 44 Migrationen lokal angewendet, Phase-H-Migrationen `2026112712/13/14`
  vorhanden, generierter Client unberührt.
- Status: **PHASE_H_MAIN_INTEGRATION_COMPLETE**,
  **PHASE_H_EXTERNAL_LIVE_VERIFICATION_PENDING**.
- Phase I vollständig vorbereitet: `PHASE_I_MASTERPROMPT.md`,
  `PHASE_I_TASKS.json`, Architekturen, Security/Governance, Abnahmekriterien.
  Status **PHASE_I_READY_TO_START**, nicht implementiert. Controller/Supervisor
  gestoppt, STOP-Flag gesetzt, kein Deployment/Publishing.

## Phase H (2026-11-27) — lokal abgenommen, `READY_FOR_COMMIT`

- Branch `feature/phase-h-live-publishing-2026-11-27` von `main` `55d28c4`;
  HEAD unverändert, alle Änderungen uncommitted. Kein Commit/Push/PR/Merge/
  Deployment/Publishing und kein Controller-Neustart ohne separate Freigabe.
- H.0–H.6 lokal umgesetzt: Publishing-Queue/Pläne/Kill-Switch/Crash-Recovery/
  Cap, offizielle Adapter mit verschlüsselten Credentials und ehrlichem
  `NOT_CONFIGURED`, v2-Freigabekette mit SHA-256, Affiliate-Links/UTM/Webhooks/
  Payouts/Revenue, Consent/Retention/Purge, Provider-Analytics-Request-Layer
  und Agenten-Kontext für 8 Rollen.
- Statisch grün: Typecheck, ESLint (0/0), Build, `node --check`, 44 Migrationen,
  DB-Verifikation 7/7, Secret-Scan 4 Werte/519 Dateien/0 Treffer.
- Tests: 327 Baseline unverändert + 26 neue Phase-H-Tests = 353 in 87 Dateien.
  Browser-Gates grün: Playwright 9/9, Frontend 23/23, MECE 30/30,
  `verify:phase-g` passed. Finaler Quellstand `0fa61ade…` (33 Dateien);
  zwei isolierte `qa:full`-Läufe darauf grün (je 353/353, 87/87, Exit 0,
  Watchdog aus, `ugc_os_app` ohne Superuser/BYPASSRLS). Finalurteil
  `READY_FOR_COMMIT`; Details: `PHASE_H_FINAL_ACCEPTANCE_REPORT.md`.
- `EXTERNAL_LIVE_VERIFIED: none` (keine Plattform-Credentials/OAuth-Freigaben,
  kein `YOUTUBE_API_KEY`/`OLLAMA_API_KEY`, kein öffentlicher Host, keine
  Deployment-Credentials). Controller/Supervisor `stopped`, STOP-Flag vorhanden.
- Phase I ist vorbereitet (`PHASE_I_PREPARATION.md`), nicht gestartet.


## Phase H — lokale Implementierung (2026-11-27, laufende Finalabnahme)

- Feature-Branch `feature/phase-h-live-publishing-2026-11-27`, Basis
  `55d28c4e210fcbe9b9877fda090cf796ade8c280` (`main`). HEAD unverändert; alle
  Phase-H-Änderungen sind **uncommitted**. Kein Commit, Push, Merge, Deploy,
  Publishing oder Controller-Neustart ohne separate ausdrückliche Freigabe.
- Controller/Supervisor weiterhin `stopped`; `docs/completion/controller/STOP`
  vorhanden.
- H.0: vier vollständige Bestandsaudits und MECE-Matrix
  (`PHASE_H_FEATURE_MATRIX.md`) vor der Implementierung. Keine doppelte Queue;
  `Job(category=PUBLISHING)` bleibt die Grundlage.
- H.1/H.2/H.3 lokal implementiert: persistente Publishing-Konten und
  zeitzonenbezogene Pläne, Idempotenz/Retry/DLQ/Crash-Recovery, Kill-Switch vor
  dem Extern-Call, verschlüsselte Workspace-Credentials mit Fail-Closed-Decrypt,
  offizielle YouTube-/TikTok-/Instagram-Adapter inkl. Shorts/Reels, Progress,
  Token-Refresh, echte SHA-256-Checksumme und menschliche v2-Freigabekette.
  Ohne Credentials/Credential-Decrypt/Opt-in: `NOT_CONFIGURED` bzw.
  `CREDENTIAL_DECRYPT_FAILED`, nie ein Fake-Upload oder `CONNECTED`.
- H.4/H.5 lokal implementiert: Affiliate-Links mit UTM/Disclosure,
  serverseitiges Dedup, echte Provisionen, Payout-Status, Revenue-Dimensionen
  und lesende Panels in `calendar`, `agents`, `analytics`, `campaigns` ohne
  neuen Tab. Verification-States werden getrennt angezeigt;
  `EXTERNAL_LIVE_VERIFIED: none`.
- Validierung zwischenzeitlich: Typecheck, ESLint (0 Fehler/0 Warnungen),
  Build, `node --check public/app.js` und die beiden erweiterten Browser-Skripte
  PASS. Bestehende Tests 327/327 plus neue
  `tests/phase-h-regression.test.ts` 9/9. Die Migration
  `20261127120000_phase_h_publishing_affiliate` wurde lokal und in isolierten
  QA-Clustern angewendet.
- Zwei isolierte `qa:full`-Läufe, Playwright, MECE-Browsercheck,
  Frontendabnahme, RLS- und Secret-Scan-Prüfung werden im Finalreport
  `PHASE_H_FINAL_ACCEPTANCE_REPORT.md` dokumentiert.
- Externe Blockaden bleiben: keine Plattform-Credentials/OAuth-Freigaben,
  `YOUTUBE_API_KEY` leer, `OLLAMA_API_KEY` leer, kein öffentlicher Host, keine
  Deployment-Credentials. Keine kostenpflichtigen Modelle/Dienste.
- Status: **PHASE_H_LOCAL_IMPLEMENTED**, `EXTERNAL_LIVE_VERIFIED: none`,
  Commit-Freigabe noch nicht erteilt. Phase I ist vorbereitet, nicht gestartet.

## Phase G — Finalabnahme und Main-Integration (2026-11-27, Finalstand)

- Feature-Branch `feature/phase-g-completion-2026-11-27`, Basis `a45d06a`. Die
  Commits `9f8efc9`, `b685a7b`, `a8c732d`, `fe9e576`, `d3a13ac`, `fd9a356`,
  `df5f967`, `e156e5d` sind jetzt in `main` enthalten. `d3a13ac` und `fd9a356`
  wurden während der Abnahme von einem anderen lokalen Prozess erstellt
  (nicht durch diese Sitzung); sie enthalten genau den geprüften Quellstand
  inklusive der E2E-Timing-Fixes. `df5f967` und `e156e5d` enthalten nur Skripte,
  Nachweise und Dokumentation. Nichts wurde verworfen.
- PR #32 wurde mit Freigabe regulär in `main` gemergt: Merge-Commit
  `45cacf5502783cfbd8f634f2d8dc7c52c8a84375`, `mergedAt
  2026-11-27T05:35:54Z`. Lokales `main` wurde per Fast-Forward synchronisiert;
  lokales und entferntes `main` sind identisch (`45cacf55`). Post-Merge-CI
  `45946760934` `success`. Kein Deployment und kein Publishing.
- Zwei isolierte `qa:full`-Läufe unter `flock`, identischer eingefrorener Stand:
  `qa-full-2026-11-27T04-00-18-842Z-7977` und
  `qa-full-2026-11-27T04-13-28-352Z-11885`; je **327/327 Tests, 81/81 Dateien**,
  Exit 0, Watchdog nicht ausgelöst. Danach wurden nur `tests/e2e/*.spec.ts`
  wegen gemessener Timing-Races angepasst (MECE-Cold-Init 25,7 s gegenüber
  10 s Timeout; `boot()`-Initialansicht vor Nav-Klick). Assertions unverändert;
  Vitest schließt `.spec.ts` nicht ein. Typecheck, ESLint und Build danach
  erneut PASS.
- Dienste nach den Läufen gestartet (:3000 HTTP 200, :3031 HTTP 200,
  :3200 verfügbar). Playwright **9/9**, reproduzierbarer MECE-Browsercheck
  **27/27**, Frontendabnahme aller 15 Tabs **19/19**.
- `verify:phase-g` erneut `outcome: passed` mit echten CC0-/selbsterstellten
  Medien: H.264 1080×1920 / 1920×1080 / 1080×1080, Thumbnails, SRT/VTT,
  Transcript, Quality Reports und `pending` Approvals direkt per ffprobe
  verifiziert. Kein kostenpflichtiges Modell, keine Fake-Erfolge.
- Controller/Supervisor weiterhin `stopped` (`stoppedAt
  2026-11-27T03:39:41.145Z`), `docs/completion/controller/STOP` vorhanden,
  kein Neustart. Externe Live-Verifikation weiterhin blockiert (siehe
  `docs/completion/EXTERNAL_BLOCKERS.txt`).
- Nach dem Merge auf `main`: Typecheck, ESLint und Build PASS; isolierter
  `qa:full`-Lauf `qa-full-2026-11-27T05-40-19-843Z-29623` **327/327 Tests,
  81/81 Dateien**, Exit 0, Watchdog nicht ausgelöst. Keine Testabschwächung,
  keine kostenpflichtigen Modelle.
- Finalreports: `PHASE_G_FINAL_ACCEPTANCE_REPORT.md`,
  `GITHUB_INTEGRATION_REPORT.md` und `PHASE_G_MAIN_INTEGRATION_REPORT.md`.
  Abschlussstatus **PHASE_G_MAIN_INTEGRATION_COMPLETE**: lokal implementiert,
  lokal verifiziert und in `main` integriert. Externe Live-Verifikation bleibt
  ausstehend. Phase-H-Übergabe vorbereitet
  (`docs/autonomous-build/PHASE_H_PREPARATION.md`), Phase H nicht gestartet.

## Autonomer Controller (2026-11-27)

- Auf ausdrückliche Anfrage Dauerbetrieb gestartet. Da kein systemd vorhanden
  ist, läuft der Supervisor jetzt detached via `nohup setsid` (PID 2869,
  Controller PID 2874, eigene Session, Log
  `~/.local/log/ugc-controller-supervisor.log`). Der idempotente Starter
  `~/.local/bin/ugc-controller-autostart.sh` ist in `~/.bashrc` verdrahtet und
  startet den Supervisor bei jedem neuen Shell-Login neu, sofern kein STOP-Flag
  und kein laufender Supervisor vorhanden sind. Kein Push/Merge/Deploy
  freigegeben.
- Erster Lauf (PID 1240/1246) wurde über das STOP-Flag sauber beendet und
  geclaimten Task `5e75e5ed2fbf` requeue't; dessen Agenten-Änderungen an
  `public/app.js`, `public/index.html`, `public/styles.css` und
  `tests/frontend-controls.test.ts` sind bewusst uncommitted geblieben.
- Freigabe-Modelle aus `scripts/free-models.json`; Cooldown vom 24.11. ist
  abgelaufen. Beim Detached-Start kurz `resource_wait` wegen load1 5.07 > 4
  (2 CPUs), automatischer Retry nach 60 s vorgesehen.
- Ergebnis derzeit offen; der Controller schreibt Status/Journal selbst unter
  `docs/completion/controller/`. Stopp über `--stop` bzw. STOP-Flag.

## Phase G continuation (2026-11-27)

- Lokal sicher mit `origin/main` synchronisiert: `main` fast-forward auf
  `a45d06a` (PRs #29/#30/#31), working tree vorher sauber, Checkpoint
  `backup/pre-phase-g-continuation`. Neuer Branch
  `feature/phase-g-completion-2026-11-27`.
- Tatsächlicher Stand (Code, nicht veraltete Doku): G.0–G.7 waren in `main`
  bereits implementiert; die Doku behauptete fälschlich G.3–G.8 offen und 290
  Tests. Gemessen: 302 Baseline-Tests, 75 `.test.ts` + 2 `.spec.ts`.
- Geschlossene Lücken: persistente `ResearchReport`s inkl. routes/RLS; sicherer
  URL-Downloader mit DNS-/Redirect-Prüfung; echte Thumbnails, SRT→VTT und
  automatische Szenenerkennung→Ranking; manueller Freigabe-Gate;
  Produktionsprofile im Exportpfad; autonomer `PHASE_G_PIPELINE`-Engine-Job mit
  Dashboard-Anbindung. Dabei echten Bug behoben: `quality-gate.ts` las
  `metadata.format.duration` statt `metadata.durationSeconds`, wodurch nie ein
  Qualitätsbericht bestehen konnte.
- Neue Tests: 14 Regressionstests (Research Reports 2, Composition 4, Release 3,
  Download 3, Pipeline 1); Gesamt jetzt ≥316 Tests / 82 Dateien. Baseline
  unverändert, keine Tests abgeschwächt.
- Migration `20261127020000_phase_g_pipeline_job_type` lokal angewendet
  (41 Migrationen), Prisma-Client generiert.
- Echter Medienlauf: `npm run verify:phase-g` mit ffmpeg 7.1.5 + whisper.cpp
  1.9.6-dev, selbst erzeugtem 6-s-Video mit echtem Schnitt und CC0-Sprachsample;
  Ausgabe in `/tmp/opencode/phase-g-verify/verification.json`.
- Ergänzung Finalabnahme: die oben genannten lokalen Punkte sind abgeschlossen;
  Details im Abschnitt „Phase G — Finalabnahme (2026-11-27, Finalstand)“.
  Push/PR #32, Merge in `main`, Post-Merge-CI und lokale Regression sind
  abgeschlossen (siehe `PHASE_G_MAIN_INTEGRATION_REPORT.md`); Deploy,
  Publishing und Phase H weiterhin nicht freigegeben.

## Phase F: API Integration Center (2026-11-26)

- Freigabe umgesetzt und lokal als `061c391` gesichert (Backup-Branch
  `backup/local-phase-f-2026-11-26`). Kein Push, Merge oder Deploy.
- Zentraler Provider-Katalog mit 14 Providern, echten Probes und offiziellen
  Portal-Links; Legacy `/api/integrations` bleibt unverändert bei 4 Providern
  und `liveAdapter:false`.
- Neue workspace-scoped Modelle `ApiCredential`, `ApiConnection`,
  `ApiIntegrationEvent`, `OAuthAuthorization` unter FORCE RLS, Migration
  `20261126010000_api_integration_center` lokal angewendet.
- Credentials AES-256-GCM mit AAD-Bindung an Workspace/Provider; Master-Key nur
  aus `API_INTEGRATIONS_MASTER_KEY` bzw. `..._FILE`, fail-closed ohne Key.
  Kein Secret in API-Responses, Logs, Audit oder Doku.
- OAuth-Lifecycle: `state` + HMAC-signierter HttpOnly-Cookie
  (`ugc_api_oauth`), absolute registrierte Redirect-URI aus
  `API_INTEGRATIONS_OAUTH_BASE_URL` (lokal Loopback-Origin), kein
  User-supplied Redirect, manipulierte Cookies/States liefern 403.
  Dokumentierte Google-/TikTok-Web-/Meta-Web-Flows ohne PKCE.
- Dashboard-Tab „API Integration Center“ mit echten Statuswerten, Setup,
  maskierten Credentials, Test/Refresh/Disconnect, Kontingenten und History.
  `CONNECTED` nur nach echter Probe; sonst `ADAPTER_NOT_IMPLEMENTED` etc.
- Gezielte Prüfungen: Typecheck, ESLint, Build PASS; OAuth 6/6; API-Integration-
  Tests 21/21 inkl. Redaction/Isolation; Secret-Scan 0 Treffer bei 3 geprüften
  Werten.
- Zwei vollständige QA-Läufe grün: `qa-full-2026-11-26T18-53-33-491Z-39223`
  und `qa-full-2026-11-26T19-54-56-408Z-51405`, je **284/284** Tests und
  **68/68** Dateien, Watchdog nicht ausgelöst, DB sauber gestoppt. Ein
  zusätzlicher Seriallauf auf finalem Stand läuft noch. Details:
  `docs/testing/FINAL_QA_REPORT.md`.

## Phase F.1: repository consolidation (2026-11-26)

- Phase F committed as `061c391`; backup branch `backup/local-phase-f-2026-11-26`.
- Integration branch `sync/remote-into-local` created.
- Remote commit `ddcaf72` integrated; `63ab78b` skipped as already present.
- PR #27 and scheduler/CDP commits deferred due to conflicts.
- Reports created: `REPOSITORY_SYNC_REPORT.md`, `MERGE_CONFLICT_REPORT.md`, `CONSOLIDATED_FEATURE_MATRIX.md`, `CONSOLIDATED_FEATURE_MATRIX.json`, `PHASE_F1_QA_REPORT.md`.

## Sync audit (2026-11-26, local vs GitHub)

- `git fetch origin` completed; no pull/push/merge/rebase.
- Local `main` at `d01fdad` is 8 commits ahead of `origin/main` (`ef0e434`), 0 behind.
- Remote-only commits: `origin/feat/discovery-schedule` (+1, open PR #27), `origin/local/audit-untracked-2026-11-02` (+3), `origin/phase-16/release-verification` (+2). All other remote branches are behind or equal.
- Working tree had uncommitted Phase F work at audit time; superseded by
  `061c391`. Only runtime logs/scratch files remain uncommitted.
- No secrets were inspected or transferred; `.env` remains uncommitted/ignored.
- Safe next step: create a local backup branch/commit or stash, then cherry-pick/merge remote-only commits into a separate integration branch and resolve conflicts before any push.
## Phase D: lokale Betriebsreife abgeschlossen (2026-11-25T02:35Z) — 10/10

- Vollständige QA nach allen Code- und Dokumentationsänderungen:
  Typecheck, `eslint .` und Build PASS; Vitest **225/225** (57 Dateien).
  MECE-Browsercheck **27/27**, UGC-Main-UI-Check **5/5**, Playwright **8/8**.
  `npm run verify:media` erneut real grün mit `SSIM All = 0.930179`.
  Secret-Scan über das Repository (ohne `.env`/Logs): 0 Treffer für gesetzte
  Token/Keys. Keine Tests abgeschwächt, keine Fake-Erfolge.
- `bash scripts/services.sh doctor` liefert maschinenlesbares JSON mit Ports
  3000/3031/3200 (je HTTP 200), Controller-Status `stopped` /
  `GLOBAL_FREE_QUOTA`, `resumeAt = 1795582740966`, Queue-Tiefe 12, Medien-Binaries,
  Datenbank und `tokenConfigured: true`. Kein Token-Wert erscheint in der Ausgabe.
  `tests/services-doctor.test.ts`: 5/5 PASS.
- `bash scripts/controller-watchdog.sh` real ausgeführt: `SKIPPED_COOLDOWN`,
  `started: false`, `success: false`, `paidFallbackAttempted: false`. Kein
  Controller-Start und kein Modellaufruf vor `2026-11-25T04:59:00.966Z`.
- Publishing: `src/publishing.ts` + Endpunkte für Queue, Retry, Idempotenz,
  Audit und manuelle Freigabe. Ohne Credentials `NOT_CONFIGURED` (503), mit
  Credentials `CREDENTIALS_ONLY` + `ADAPTER_NOT_IMPLEMENTED` (501). Generische
  `/api/jobs/:id/*`-Übergänge blockieren Publishing-Jobs mit 409
  `USE_PUBLISHING_PROCESS_ENDPOINT`. `tests/publishing.test.ts`: 7/7.
- Analytics: `src/analytics-sources.ts` nutzt ausschließlich echte
  workspace-scoped Prisma-Zeilen mit expliziten `NO_ROWS`/`NOT_CONFIGURED`-
  Markern und getrennten Affiliate-/Cash-Revenue-Werten. `GET /api/analytics/sources`
  ist verdrahtet; `tests/analytics-sources.test.ts`: 5/5.
- Self-Healing: `src/self-healing.ts` (14/14) liefert nur Vorschläge; der
  read-only Endpunkt `GET /api/self-healing/proposals` lädt echte Audit-Rows
  und markiert nichts als `applied`. `tests/self-healing-api.test.ts`: 1/1.
- Frontend: echter Logout, bedingtes `Content-Type`, sichtbare Fehler,
  ehrliche YouTube-/Clipping-Texte und dynamisches Live-Badge in der UGC-App;
  MECE-UI blendet Nav/Main bis zur Auth aus, zeigt MCP-/Chat-Fehler sichtbar
  und wartet in `init()` auf Modelle/Runtime.
- Security-Audit der Media-/Agenten-Endpunkte (F-01 bis F-10) lokal geschlossen:
  F-01 (`body.modelPath` entfernt), F-02 (`mediaErrorBody`-Redaction),
  F-03 (Symlink-Härtung in `lib/static-files.ts`), F-04 (kein statischer
  Dev-JWT-Fallback mehr), F-05 (zentrale Redaction in `lib/redaction.ts` für
  Logs, Audit und Fehlertexte), F-06 (deterministisches `TRUST_PROXY` via
  `resolveTrustProxy`, fail-closed), F-07 (DNS-/IP-Prüfung in
  `validateBrowserUrl`), F-08 (`runBinary`-Timeout + `SIGKILL`), F-09
  (Legacy-Discovery `--`-Guard), F-10 (Nicht-Superuser-Rolle `ugc_os_app`).
- Discovery-Pilot: nur Tier 1 erlaubt; der Tier-1-Smoke scheiterte mit
  `UND_ERR_HEADERS_OVERFLOW`. Kein Tier-2-/Paid-Fallback, keine erfundenen
  Kandidaten. Live-Discovery bleibt extern blockiert.

## Phase D: RLS mit Nicht-Superuser erneut verifiziert (2026-11-25T02:09Z) — 3/10

- Frische Ausführung `tests/workspace-isolation.test.ts`: **5/5 PASS**.
- Direkte Rollenprüfung über die aktive `DATABASE_URL`: `current_user =
  ugc_os_app`, `rolsuper = false`, `rolbypassrls = false`; FORCE-RLS wird
  also nicht umgangen. Kein Superuser-Kontext, kein Workaround.
- Security-Matrix bleibt vollständig; weiterhin offen ist das separate
  Read-only-Audit der neuen Media-/Agenten-Endpunkte durch den Security-Agent.

## Phase D: echter FFmpeg-/Whisper-Medienlauf (2026-11-25T00:55Z) — 2/10

- Installiert und verifiziert: `ffmpeg`/`ffprobe` 7.1.5 (Debian trixie),
  `cmake`/`g++`/`make`, whisper.cpp 1.9.6-dev aus `ggml-org/whisper.cpp`
  unter `/tmp/opencode/whisper.cpp`, Modell `ggml-tiny.en.bin` (75 MB,
  kostenlos, lokal). Ressourcenbegrenzung: 1 Whisper-Thread
  (`WHISPER_THREADS=1`), kein GPU-/Cloud-Fallback.
- Echter Lauf ohne Test-Doubles über
  `scripts/verify-media-runtime.ts` (`npm run verify:media`): aus dem echten
  JFK-Sprachsample wurde ein 11-s-Quellvideo erzeugt, Mono-16-kHz-WAV
  extrahiert, mit whisper.cpp transkribiert, SRT-Zeitstempel in Highlights
  übernommen und ein 8-s-Hochformat-Clip (720×1280, H.264/AAC) mit
  eingebrannten Untertiteln exportiert.
- Technisch-visuelle Validierung: identischer Clipart ohne Untertitel
  dagegen verglichen, `SSIM All = 0.930179` (unter 0.999 => sichtbarer
  Unterschied durch Burn-in). Frame:
  `/tmp/opencode/ugc-media-verify/subtitled-frame.png`; vollständiger Report:
  `/tmp/opencode/ugc-media-verify/verification.json`.
- Code: `extractAudio()` in `src/video/clipping.ts` und
  `POST /api/media/extract-audio`; `transcribeAudio()` holt jetzt `-osrt`,
  begrenzt Threads und benutzt echte SRT-Zeiten für Highlights
  (`transcribeAndHighlight`). `NOT_CONFIGURED` bleibt erhalten, wenn Binary
  oder Modell fehlen.
- QA damals: Typecheck/ESLint/Build PASS, Vitest **175/175** (47 Dateien;
  3 neue ehrliche Tests). Finaler Stand nach Phase D: **225/225** (57 Dateien),
  Browsercheck 27/27, Playwright 8/8.
- Feature-Matrix und externe Blockaden aktualisiert: FFmpeg/Whisper-Blocker
  geschlossen. Kein Push, Merge oder Deploy.

## Controller status (2026-11-24T23:53Z)

- Full local QA is green (Vitest 172/172, browser 27/27, Playwright 8/8,
  Typecheck/ESLint/Build PASS), but the autonomous controller remains **stopped**
  with `pauseReason: GLOBAL_FREE_QUOTA`. Its cooldown lasts until
  `2026-11-25T04:59:00.966Z` for both `opencode/big-pickle` and provider
  `opencode`. Starting it now would immediately pause again and would risk
  working around a provider limit, which is forbidden. It will be restarted with
  persistent progress after the cooldown expires and a fresh bounded free
  model call succeeds. A separate bounded `opencode/beam-free` call did succeed,
  confirming free quota exists in principle; no paid fallback was used.

## Phase C: Transcription, media API and Playwright E2E (2026-11-25)

- `src/transcription.ts` implements a real local whisper.cpp contract with
  explicit `NOT_CONFIGURED` when binary/model are absent, plus deterministic,
  explainable highlight detection over real transcripts. `tests/transcription.test.ts`
  passes 4/4 (named test double only, never presented as speech recognition).
- Workspace-scoped media endpoints were added: `/api/media/subtitles`,
  `/api/media/export`, `/api/media/transcription/highlights`,
  `/api/media/transcription/audio`. All paths are basenames confined to a
  workspace temp root. `tests/media-api.test.ts` passes 3/3, including a 503
  `NOT_CONFIGURED` export result and traversal rejection.
- Repo Playwright suite `playwright.config.ts` + `tests/e2e/mece.spec.ts` passes
  **8/8** against live :3031/:3000 servers; token never appears in output or
  DOM. Existing browser smoke remains 27/27.
- All newly added source and test files pass ESLint; full TypeScript typecheck
  is clean.

## Phase C: Discovery cursor/retry and video pipeline (2026-11-25)

- YouTube discovery now persists a per-query pagination cursor in the
  RLS-protected `OperationalPolicy` table, sends it on subsequent searches and
  retries transport/rate-limit failures with bounded exponential backoff while
  every attempt still consumes the existing daily budget (no limit bypass).
  `tests/discovery-cursor-retry.test.ts` (2 tests) and the existing MCP schedule
  tests pass 4/4; the fake MCP server is explicitly a test double, never a
  production data source. No live source is configured (`EXTERNAL_BLOCKERS.txt`).
- `src/video/clipping.ts` and `src/video/subtitles.ts` implement real
  ffprobe/ffmpeg invocations with argument arrays, vertical scale/crop export,
  SRT generation/burn-in and explicit `NOT_CONFIGURED` errors when binaries are
  absent. `tests/video-pipeline.test.ts` passes 12/12 using named test doubles;
  no fabricated media is presented as a result. ffmpeg/ffprobe sind inzwischen
  systemweit installiert und in Phase D real verifiziert (siehe oben).

## Phase C: CEO/COO, Department, Self-Improving (2026-11-25)

- CEO/COO are now persistent operational agents, not decorative labels. `src/company-agents.ts`
  derives a real CEO synthesis validation from task rows and stores COO routing,
  retry/escalation and approval-gate decisions in RLS-protected `DelegationRecord`,
  `OperationalPolicy`, `Insight` and `AuditEvent` tables. Wired into
  `src/orchestration.ts` and exposed through `GET /api/orchestrations/:id/company-agents`.
  `tests/company-agents.test.ts` verifies pure validation, persisted decisions,
  the mandatory approval gate and the validated terminal state (2/2 PASS).
- Department outputs stay honest: deterministic planner results carry
  `_meta.source = 'deterministic_planner'`, QA/publishing/security never claim
  approval, publication or enforcement. Feature matrix now marks this complete.
- `src/self-improving.ts` derives advisory suggestions only from real stored
  `AuditEvent` rows; no fake success, no model calls, no paid fallback, and
  deliberately no automatic policy application (no enforced policy key exists).
  `tests/self-improving.test.ts` passes 5/5; `GET /api/self-improving` added and
  covered by an API test (6/6 total after wiring).
- Feature matrix updated for all three completed items. Remaining external
  blockers unchanged in `docs/completion/EXTERNAL_BLOCKERS.txt`.

## Phase A/B: checkpoint, RLS and live free model (2026-11-25)

- Phase A: reviewed all uncommitted paths; secret scan over 360 tracked and
  untracked files found only two false positives (code reading secrets from
  `process.env`, no values). Staged-diff scan: 0 findings. Created local commit
  `f77dd81` (`chore: local checkpoint ...`, 31 files). No push, merge or deploy.
  Runtime artifacts, the empty scratch file `3` and the machine-specific
  `.mece-control/config.json` remain intentionally uncommitted.
- Phase B/RLS: `DATABASE_URL` connects as `ugc_os_app`, a dedicated role with
  `rolsuper=f` and `rolbypassrls=f`; FORCE RLS is enabled on the workspace
  tables. `tests/workspace-isolation.test.ts` passes **5/5** (own item readable,
  foreign workspace 403, other member sees no foreign item, invalid id 400,
  direct wrong-context RLS query returns 0 rows). The former "superuser
  bypasses RLS" blocker is resolved for this database connection.
- Phase B/provider: `opencode models` lists exactly the ten allowlisted
  `opencode/*` models; no paid model is in the allowlist. A real bounded call
  `opencode run --auto --standalone --model opencode/beam-free` returned `OK.`
  (exit 0) without any API key. Free quota was available; no limit was bypassed
  and no fallback model was used.
- Remaining external blockers are recorded in
  `docs/completion/EXTERNAL_BLOCKERS.txt`: no discovery MCP server/client, no
  YouTube source, no ffmpeg/whisper/yt-dlp binaries, no platform credentials,
  no external analytics, no deployment credentials. Local feature work
  continues with explicit `NOT_CONFIGURED` contracts instead of fake results.

## Control Center, unified services and autonomous controller (2026-11-24)

- MECE Control Center: `MECE_DASHBOARD_TOKEN` crypto-generated in `.env` only
  (never printed, logged or committed; file mode 600; gitignored). Server has
  SHA-256/timing-safe token comparison, origin gate, fail-closed 401, no MCP
  secret values in API responses and an allowlisted log path. Verified: `GET /`
  200, `/api/status` 401 without token, 401 with wrong token, 200 with valid
  token (`authEnabled true`, `ugcReachable true`, 10 free models).
- UI/auth: token lives only in browser `sessionStorage`, sent as
  `X-Control-Token`; never present in HTML/JS/logs. Chat uses the local
  `opencode serve` REST API (lazily started), not a non-existent SDK path.
  Real Chromium browser check: **27/27 PASS** (login, 401, wrong-token clear,
  all tabs, model persistence/reset, no token in HTML, dashboard link).
- UGC bridge: `public/index.html` links `http://127.0.0.1:3031/`; Fastify
  `/api/control/status` returns authenticated MECE/UGC/controller status
  (unauth 401, auth 200, `reachable true`, `ugc.reachable true`).
- One server: `scripts/serve.mjs` (:4173) removed after confirming no
  dependants. `scripts/services.sh start|stop|status|restart [ugc|control|browser|all]`
  plus `npm run services|dev:stop|dev:status` now own all processes; reported
  `ugc :3000 200`, `control :3031 200`, `browser :3200 200`.
- Test stability: 100-call AI-gateway stress test batched to 8 concurrent
  transactions; orchestration helper fails fast on a foreign terminal state;
  `src/engine.ts` records workspace/tick and driver errors explicitly;
  Vitest bounded to `maxWorkers: 2`, `minWorkers: 1`.
- Autonomous controller replaced by Node ESM: `scripts/controller-core.mjs`
  (pure classification, backoff, journal replay, free-model eligibility,
  checkpoint allowlist), `scripts/autonomous-controller.mjs` (flock, atomic
  state/heartbeat, journal, cooldowns, resource gate, verification tiers,
  secret-safe local checkpoints), thin shell shim + supervisor. Legacy runtime
  is migration-only; new runtime is gitignored under
  `docs/completion/controller/`. Free models come solely from the verified
  `scripts/free-models.json` allowlist; no paid fallback exists.
- MECE now reads controller status/tasks from the new runtime journal
  (`controller.source runtime`, `tasks.source journal`) instead of legacy text
  files, with a legacy fallback. Stale `Next:` tasks from
  `docs/autonomous-build/*.md` were retired as `obsolete` events; executable
  discovery now uses `docs/completion/NEXT_SESSION.md` and real matrix gaps.
- Verified: typecheck PASS, ESLint PASS, build PASS, **Vitest 41 files /
  143 tests PASS** (final re-run after all changes), targeted 4-file suite
  39/39 PASS, controller-core 7/7 PASS,
  MECE browser check 27/27 PASS, bridge auth 401/200. Syntax checks:
  `node --check` on all `.mjs`, `bash -n` on both shell scripts.
- Still unverified: a live free-model run (`OLLAMA_API_KEY` absent; historical
  `Free usage limit reached` is treated as quota, not a code failure), and the
  local RLS superuser assertion. No commit, push, merge or deploy was created.

## F2/F3 honesty and approval-bypass regression (2026-11-24)

- Integrations: `/api/integrations` now reports only `NOT_CONFIGURED` or
  `CREDENTIALS_ONLY` with `liveAdapter: false`; no API response claims a live
  provider connection, and the UI labels stored credentials accordingly. The
  configure endpoint maps its internal DB status through
  `resolveIntegrationStatus`, so it returns `CREDENTIALS_ONLY`, never
  `CONFIGURED` (`tests/integrations.test.ts`).
- Agents: the legacy `/api/agent-tasks/:id/run` route no longer echoes input as
  agent output or marks work completed; it returns `AGENT_RUNTIME_NOT_CONNECTED`
  and leaves the task queued. Deterministic planner outputs no longer assert QA
  approval, publishing counts, kill-switch verification, or CEO readiness
  (`tests/deterministic-agent-output.test.ts`).
- Regression: `tests/jobs-approval-regression.test.ts` verifies that neither a
  helper caller nor an operator can complete a `WAITING_FOR_APPROVAL` job, that
  plain members cannot use operator-only job routes, and that an approval
  decision resumes the job to `QUEUED`.
- Verified: typecheck PASS, ESLint PASS, 4 targeted test files / 7 tests PASS.

## Uncommitted working-tree review (2026-11-24)

The roadmap entry `STATE.md:176` offered "review and commit the uncommitted
changes, or make workspaceId mandatory in helper signatures". The helper
signature work is already complete (next section), and committing is excluded
by the autonomous task contract, so this run reviewed the working tree instead.

Reviewed: 24 modified tracked files and 11 untracked paths (892 insertions).
The changes are coherent and covered by tests, with no generated file edited.

- Jobs: the required workspace binding is consistent across helpers and the
  routes that call them; `completeJob` no longer settles an approval-gated job
  directly, and job create/complete/fail/resume are operator-gated where they
  change engine state.
- Discovery/MCP: `src/mcp-client.ts` speaks JSON-RPC over stdio with an
  allow-listed child env; `src/discovery.ts` prefers `DISCOVERY_MCP_SERVER`,
  keeps the legacy client path, and queues due schedules under an advisory lock
  with a guarded `nextRunAt` update. The `DiscoverySchedule` migration enables
  and forces RLS with the existing `current_workspace_id()` policy, and
  `prisma migrate status` reports all 37 migrations applied locally.
- AI runtime: auto mode now degrades to labelled planner output on
  unconfigured/budget-exhausted providers, while `required` mode and upstream
  errors still fail; the docs and prompt contracts no longer ask for
  unverifiable success flags.
- Affiliate, integrations, browser host: attribution/payout derives from stored
  rows only, integrations report `CREDENTIALS_ONLY`/`liveAdapter: false`, and
  the browser host reports Chromium availability truthfully.
- Tests: assertions were updated to the new honest contracts, not weakened
  (e.g. a completed fake agent run now has to return `501`).

Verification: typecheck PASS, ESLint PASS (0 errors, 0 warnings), and 45/45
tests PASS in the nine suites touched by the change (`jobs`,
`jobs-workspace-scope`, `jobs-approval-regression`, `affiliate`,
`discovery-mcp-schedules`, `integrations`, `browser-gateway`, `ai-gateway`,
`deterministic-agent-output`). The known 2-CPU timing failures in the full
suite and the live Ollama/YouTube/browser smoke tests are unchanged and still
unverified here. `src/generated` is untouched.

Review notes left for the committer (deliberately not changed here): the stray
untracked file `-` in the repository root contains controller key/value scratch
data and should not be staged; `browser-runtime-host/package-lock.json` is new;
the `libc` removals in `package-lock.json` are registry noise; the
`Base 1-flash` default model in `src/ollama.ts` / `PHASE-23.md` is a preserved
user change. No commit, push or deploy was created.

## Job helper workspace binding is mandatory (2026-11-24)

Closed the roadmap follow-up from the Job Workspace Isolation wave: job helpers
no longer accept an omitted/null `workspaceId` and can no longer fall back to an
unscoped global Prisma read.

- `src/jobs.ts`: `readJob` always opens `withWorkspaceTransaction` and returns
  `null` for a blank workspace; `getJob` no longer accepts `null`;
  `recoverExpiredJobs` requires a workspace instead of scanning every workspace
  with the global client.
- `heartbeatJob`, `completeJob`, `failJob`, `cancelJob`,
  `markWaitingForApproval`, `resumeAfterApproval`, `rejectJob`,
  `requeueDeadLetterJob`/`requeueJob`/`retryJob`, `resumeJob`, `transitionJob`
  and its aliases now require their options object. `FailJobInput.workspaceId`
  was removed, so the workspace comes from the required options object only.
- Global workspace sweeps remain only where they are intentionally scoped per
  workspace (`runSchedulerOnce`, `runEngineTick`, stale-run recovery). They are
  unchanged.
- `tests/jobs-workspace-scope.test.ts` adds a regression proving an empty or
  missing workspace returns `null` and does not mutate the foreign job.
  `tests/jobs.test.ts` passes the workspace through the now-required options.

Verification: typecheck PASS, ESLint PASS,
`tests/jobs-workspace-scope.test.ts` + `tests/jobs.test.ts` 10/10 PASS. No
generated file was edited, and no commit, push or deploy was created.

## Agent Runtime completed (2026-11-24)

Closed the recorded gap in `docs/completion/FEATURE_MATRIX.md` for the
`Agent Runtime` feature. The gateway already enforced the per-workspace daily
request budget atomically, but `runAgentTask` documented an "AI when configured
and within budget, otherwise deterministic" contract that it did not implement:
once the budget was exhausted, auto mode threw `AI_BUDGET_EXCEEDED` and failed
the task instead of degrading.

- `src/ai/agent-runtime.ts`: `runAgentTask` now catches budget/configuration
  gateway errors in `AGENT_AI_MODE=auto` and returns the deterministic planner
  output, still labelled `_meta.source = "deterministic_planner"` and with a new
  `_meta.fallbackReason` (`mode_off`, `ai_unconfigured`, `budget_exhausted`).
  AI success carries `fallbackReason: null`.
- `AGENT_AI_MODE=required` still fails on an exhausted budget (and on a missing
  provider) instead of degrading. Validation/upstream/timeout errors still
  propagate, so retryable failures are not hidden behind planner output.
- The budget itself is unchanged and remains authoritative: the gateway takes a
  transaction-scoped advisory lock, counts `ai_request` audit rows for the UTC
  day, throws before any provider call, and never deletes a reservation. No paid
  provider is called without a reserved slot, so live AI remains optional.

Verification: typecheck PASS, ESLint PASS. `tests/ai-gateway.test.ts` (18 tests)
and `tests/deterministic-agent-output.test.ts` (1 test) pass, including the new
auto-mode budget fallback, the required-mode budget failure, and upstream-error
propagation from the runtime. The live Ollama Cloud call is still unverified
because `OLLAMA_API_KEY` is absent; the provider is covered through injected
fakes. No generated file was edited, and no commit, push or deploy was created.

## Affiliate attribution and payouts (2026-11-24)

Completed the affiliate gap recorded in `docs/completion/FEATURE_MATRIX.md`.
No schema change was needed: the existing `AffiliateClick` and
`AffiliateConversion` rows already carry the facts. `src/affiliate.ts` derives
attribution and payout views without inventing missing data.

- `POST /api/affiliate/conversions` records a conversion with an optional
  `clickId`. A click must belong to the same workspace; foreign or unknown
  click IDs return `400 INVALID_CLICK_ID`. Conversions start as `pending` and
  are idempotent per `workspaceId + idempotencyKey`.
- `GET /api/affiliate/conversions` lists conversions (optional `status`).
- `GET /api/affiliate/attribution` reports clicks, attributed/unattributed
  conversions, unresolved click IDs, conversion rate, amount totals by status,
  and per-content/per-offer attribution. Revenue is `approved + paid`.
- `GET /api/affiliate/payouts` lists payout rows with their click attribution
  and totals (`pending`, `approved`/payable, `paid`, `rejected`, unpaid).
- `POST /api/affiliate/conversions/:id/payout` (OWNER/ADMIN) moves
  `pending → approved → paid`; `reject` is allowed from pending or approved.
  Invalid or repeated transitions return `409 INVALID_PAYOUT_TRANSITION`.
  Every transition writes an `affiliate_payout_updated` audit event.
- Payout is a manually recorded status transition. No money is moved and no
  external affiliate network is connected.

Verification: typecheck PASS, ESLint PASS, build PASS. New
`tests/affiliate.test.ts` covers attribution, idempotency, foreign-click
rejection, payout totals, the state machine, and helper invariants (4 tests).
Related existing suites `analytics`, `business-hub` and `security` also pass
(9 tests). No generated file was edited, and no commit, push or deploy was
created.

## API Anything MCP client and scheduled searches (2026-11-24)

The discovery worker now connects to the API Anything pilot as a real MCP
client instead of shelling out to a one-shot script. `src/mcp-client.ts`
implements the newline-delimited JSON-RPC stdio transport (`initialize`,
`notifications/initialized`, `tools/list`, `tools/call`) without adding an SDK
dependency. Set `DISCOVERY_MCP_SERVER` to the absolute `pilots/api-anything/server.mjs`
path; the legacy `DISCOVERY_MCP_CLIENT` (smoke client) path still works and is
only used when no server path is configured. Transport/tool failures map to
`DISCOVERY_MCP_UNAVAILABLE` (retryable); malformed payloads stay
`DISCOVERY_INVALID_RESULT`.

Recurring searches are persisted in the new `DiscoverySchedule` table
(`prisma/migrations/20261124000000_discovery_schedules`, RLS + FORCE RLS like
`DiscoveryCandidate`). Owner/admin routes: `POST /api/discovery/schedules`
(query, `intervalMinutes` 15–10080, optional first `runAt`),
`GET /api/discovery/schedules`, `DELETE /api/discovery/schedules/:id`. Each
engine tick queues due schedules before claiming jobs; a per-workspace advisory
lock plus a guarded `nextRunAt` update makes the queueing exactly-once across
concurrent workers, and `nextRunAt` advances on its interval cadence.

Verification: `tests/discovery-mcp-schedules.test.ts` runs a fake MCP server and
asserts the handshake order (`initialize`, `notifications/initialized`,
`tools/list`, `tools/call`), candidate persistence, one-time queueing of a due
schedule, and the advanced `nextRunAt`. Typecheck, ESLint, build, and the two
discovery test files pass. Prisma client was regenerated from the schema
(`src/generated` is gitignored build output, not hand-edited). The live pilot
still needs `npm ci --ignore-scripts` in `pilots/api-anything` and outbound
YouTube access; that manual smoke was not run here. No commit, push or deploy.

## Local install on Debian container (2026-11-24)

Cloned `kaishinglo-create/ugc-affiliate-creator-clipping-os` (main, ef0e434) into
`/home/kaishinglo/ugc-affiliate-creator-clipping-os`. Installed git via apt and
Node v22.23.5 / npm 10.9.9 into `/home/kaishinglo/.local/node` (added to
`.bashrc` PATH), since apt only offers Node 20. `npm install` needed
`DATABASE_URL` set for the `prisma generate` postinstall; the first run was
interrupted by a slow registry, leaving a partially extracted `@prisma/client`,
which was repaired from the npm tarball before regenerate.

Verified: `prisma generate` PASS, typecheck PASS, build PASS, ESLint PASS.

Follow-up (same day, explicit user instruction): installed PostgreSQL 17,
created non-superuser role `ugc_os_app`, database `ugc_os` and a mode-600 `.env`
with generated `DATABASE_URL` / `SESSION_JWT_SECRET`. `npm run db:migrate:deploy`
applied all migrations successfully. `npm run dev` started and
`GET /health` returned `{"status":"ok"}` (HTTP 200). Re-check later the same day:
the dev server was still running on port 3000 (PID from the earlier session);
`GET /health` and `GET /ready` both returned HTTP 200. A second start attempt
exited with code 1 because the port was already bound — no action needed.
Later the same day both dev processes disappeared; an external supervisor
restarted `npm run dev` automatically (PID 13618, server PID 13651). Health and
ready checks returned HTTP 200 again. Manual duplicate `tsx watch` starts fail
with `EADDRINUSE` — check `ss -ltnp | grep ':3000'` before starting one.

"Starte alles" (23:17): PostgreSQL 17 running; UGC app/API/UI on `:3000`
(`/health` ok, `/ready` 200, automation engine `on` in `.env`); browser runtime
host started with `node --env-file=../.env server.mjs` on `127.0.0.1:3200`,
`/status` reports Chromium available. `scripts/controller-supervisor.sh` plus
`autonomous-controller.sh` were already running from another session (controller
state `running`, but the log shows free-model usage-limit errors — not fixed
here). Not started: MECE control center (`:3031`) because
`MECE_DASHBOARD_TOKEN` is empty, and `scripts/serve.mjs` (`:4173`) because the
UI is already served by Fastify on `:3000`. No commits or deploys.

Vitest full run: 117/122 tests passed. Five failures remain in
`ai-gateway.test.ts`, `orchestration.test.ts`, `engine-hardening.test.ts` and
`engine.test.ts` — timing/concurrency assertions (`waiting_for_approval` within
5 s, exact 10/100 concurrent reservations) on this 2-CPU container; no code
changes were made to work around them. `OLLAMA_API_KEY` is absent, so live AI
calls are not verified. No commits, pushes or deploys were created.

## Generated Prisma client TODO audit (2026-11-24)

Audited `src/generated/prisma/runtime/client.d.ts:1838`
(`count = "count",// TODO: count does not actually exist in DMMF`), plus the two
sibling TODOs at lines 2463/2465. This file is byte-identical to
`node_modules/@prisma/client/runtime/client.d.ts` from Prisma 7.10.1 — it is
copied verbatim by `prisma generate` (the `postinstall` script). AGENTS.md says
never edit `src/generated/prisma`, and regeneration would restore the comment,
so no application or generated-code change is warranted for these upstream
notes.

The real defect was the autonomous controller's task discovery
(`scripts/autonomous-controller.sh`), which scanned generated code and produced
unfixable "Audit:" tasks. That grep now filters `/generated/` (and
`node_modules`) out of its results; re-running the scan yields 0 tasks
(previously 3), and `bash -n` passes.
The generated client itself was left untouched.

Repeat audit of the line 2463 TODO (same controller drift, later in the day):
the annotated `dataPath: string[]` is the fluent-API path of alternating
`select`/`include` selector and relation-field segments that
`RequestHandler.unpack` uses to extract a nested result from the engine
response; `runInTransaction: boolean` is set to `Boolean(transaction)` for the
legacy `$use` middleware params and lets middleware opt the query out of the
ambient transaction. Both are internal generated Prisma 7.10.1 declarations,
not application defects. The copy in `src/generated/prisma` is still
byte-identical to `node_modules/@prisma/client/runtime/client.d.ts` (MD5
`81cda7e23c59514789ab7d8cdb3b8b6f`), so it was not edited. The stale generated
entries were removed from `docs/completion/TASK_QUEUE.txt` and
`DISCOVERED_TASKS.txt`; with the discovery fix in place the scan finds 0 tasks.
Typecheck and lint were re-run and pass. No commit, push or deploy.

Repeat audit of the line 1838 TODO (same controller drift, later in the day):
`ModelAction.count = "count"` is emitted by the Prisma 7.10.1 runtime even though
`count` is not part of the DMMF `ModelAction` enum; the trailing note is an
upstream TODO, and `count` is a normal client action. The generated file is still
byte-identical to `node_modules/@prisma/client/runtime/client.d.ts` (MD5
`81cda7e23c59514789ab7d8cdb3b8b6f`), so it was not edited. The three generated
entries had reappeared in `docs/completion/DISCOVERED_TASKS.txt` and
`TASK_QUEUE.txt`; both files were emptied and a direct re-run of the fixed
discovery grep returns 0 tasks. Root cause of the recurrence: the controller
process (PID 17809, started 20:55) predates the 20:57 edit to
`scripts/autonomous-controller.sh`, so its in-memory `discover_tasks` still uses
the pre-fix grep; it needs one restart after this audit for the
`--exclude-dir=generated` fix to take effect (not restarted here because it is
the parent of the running audit task). Typecheck and lint pass. No commit, push
or deploy.

Third occurrence (same stale queue entry, later in the day): re-confirmed the
generated file is byte-identical to
`node_modules/@prisma/client/runtime/client.d.ts` (MD5
`81cda7e23c59514789ab7d8cdb3b8b6f`) and that the fixed discovery scan returns 0
tasks. This run was triggered by pre-fix `TASK_QUEUE.txt` entries pointing at
this audit section, plus log-derived entries in `DISCOVERED_TASKS.txt`; those
stale entries were removed again (queue 21 → 15, discovered 37 → 24). No
generated file was edited. Typecheck and lint pass. No commit, push or deploy.

## Background orchestration dispatch (2026-11-09)

Creating an orchestration persists a queued run and returns HTTP 201 with its
current state. Clients poll GET /api/orchestrations/:id for progress. Approval
endpoints persist their decision and return immediately. The background engine
picks up queued runs, decided approvals and expired worker leases. The legacy
resume endpoint returns the current run state while the engine picks it up.
Run the background engine to execute orchestrations. API-only mode records new
runs and approval decisions for an engine process sharing the same database.

## Persistent orchestration worker leases (2026-11-09)

The existing orchestration driver now claims and renews a PostgreSQL run lease.
Run and task writes check the lease under a row lock. Budget reservation and job
creation commit together, as do successful task output, job completion and audit.
The recovery regression expires an active lease, takes over the run, and verifies
that a delayed result from the old worker cannot overwrite the recovered output.
The HTTP orchestration routes retain their synchronous response behavior. Moving
execution fully out of the request path is a separate follow-up.

## Phase 23 — AI gateway and Ollama-connected agents (2026-11-04)

Phase: provider-independent AI gateway built on `multi-agent-system`; departmental agent tasks now
run through it instead of returning unlabelled stubs.
Delivered: `src/ai/errors.ts` (stable error codes, `retryable`), `src/ai/provider.ts`
(`AIProvider` + `OllamaCloudProvider`), `src/ai/models.ts` (per-agent model env override),
`src/ai/agents.ts` (prompt + JSON contract + Zod schema per department), `src/ai/gateway.ts`
(budget, call, JSON parse, Zod validation, `ai_request` usage audit, `getAIStatus`),
`src/ai/agent-runtime.ts` (`runAgentTask` with `AGENT_AI_MODE=auto|off|required`),
orchestration wiring, `GET /api/ai/status`, and the Agent Control AI panel.
Honesty: without a key, output is marked `_meta.source = "deterministic_planner"`; in `required`
mode a missing key fails the task with `AI_NOT_CONFIGURED`; invalid output throws
`AI_OUTPUT_INVALID` and is never partially used. Publishing stays `planned_only`.
Tests: typecheck PASS, build PASS, ESLint PASS, Vitest **33/33 files, 117/117 tests** PASS
(14 new in `tests/ai-gateway.test.ts`).
Not verified automatically: a live Ollama Cloud call — `OLLAMA_API_KEY` is absent in this
environment; the provider is covered only through injected fakes. Dashboard AI panel requires a
signed-in session.
Next: Phase 24 — drive orchestration from the engine (no driver in the request path) with a
durable driver lease. Roadmap/status: `docs/autonomous-build/PHASE-23.md`.

## Phase 22 — Engine hardening (2026-11-04)

Phase: six confirmed defects fixed on `multi-agent-system` (Phase 21 engine audited first).
Defects (each reproduced by a failing test before the fix, in `tests/engine-hardening.test.ts`):
1. `isKillSwitchActive` defaulted to the global Prisma client; `KillSwitch` is protected by
   forced RLS, so the orchestration worker read "inactive" and executed tasks under an active
   kill switch. The transaction argument is now required (`lib/security.ts`) and
   `src/orchestration.ts` passes a workspace-scoped one.
2. Kill switch and cancellation were checked only at workflow entry: `executeRun` now re-checks
   both before every step and stops the run with `KILL_SWITCH_ACTIVE` / `RUN_CANCELLED`,
   settling the job (`src/workflows.ts`, `stopRun`).
3. `POST /api/scheduler/run` and `POST /api/jobs/scheduler/run` ran the engine for any member.
   Both now require OWNER/ADMIN, like `/api/engine/tick` (`requireOperatorRole`).
4. An invalid `now` on a tick was silently ignored; it is now `400 INVALID_NOW`.
5. An approval could be decided repeatedly, so a rejection could be flipped into an approval
   (a publish gate). Deciding a non-pending approval is now `409 APPROVAL_ALREADY_DECIDED`.
6. Approving an orchestration task through `POST /api/approvals/:id/decide` never resumed the
   run: the route marked the approval approved and then delegated to a function that requires a
   pending approval, and the worker re-created a fresh approval on every attempt so an approved
   publishing task could never finish. Decisions now go through `decideOrchestrationTaskApproval`,
   the worker reuses the existing approval row, and the engine resumes runs parked on an approval
   whose decision has landed (`kickOrchestration`, `orchestrationAwaitingDecision`).

Tests: typecheck PASS, build PASS, ESLint PASS, Vitest **32/32 files, 103/103 tests** PASS
(6 new in `tests/engine-hardening.test.ts`).
Not verified automatically: the signed-in dashboard (no replayed session this turn); the same
routes are covered by the integration tests above.
Blockers for the next phases: `OLLAMA_API_KEY` absent (Phase 23 cannot be verified live),
no social-platform developer apps (Phase 26), no ffmpeg/media sources in this sandbox (Phase 25).
Roadmap and phase-by-phase status: `docs/autonomous-build/PHASE-22.md`.
Next: Phase 23 — provider-independent AI gateway with structured output and per-workspace budget.

## Phase 21 — Autonomous execution engine (2026-11-04)

Phase: execution engine implemented on `multi-agent-system`.
Last task: added `src/engine.ts` (claim → dispatch → settle, lease heartbeat, crash recovery,
stale-run requeue, background loop), engine routes (`GET /api/engine/status`,
`POST /api/engine/tick`), approval decisions now resume/reject the blocked job, fixed the
`AuditEvent.runId` FK misuse in `src/jobs.ts`, and added the Agent Control engine panel.
Tests: typecheck PASS, build PASS, ESLint PASS, Vitest 31/31 files and 97/97 tests PASS
(10 new in `tests/engine.test.ts`). Live check: background engine executed an untriggered run in ~4.5 s
against real PostgreSQL.
Audit + roadmap: `docs/autonomous-build/AUDIT-2026-11-04.md`.
Not verified automatically: signed-in dashboard panel (SPA reloads on login).
Next: see roadmap P1 (real agent AI layer, orchestration out of the request path).

## History

Phase: Job Workspace Isolation Hardening complete (Wave 04.1, uncommitted).
Last task: Job RLS migration, scoped helper/route reads, integration test repair, and .mece synthesis.
Tests: typecheck PASS, build PASS, Vitest 28/28 files and 79/79 tests PASS. Non-superuser temporary PostgreSQL run passed with the same counts.
CI: not rerun in this local wave.
Blockers: Ollama HTTP 402 external credits; optional helper workspace identifiers remain backward compatible.
Resolved 2026-11-24 — `workspaceId` is mandatory in the job helper signatures (see Job helper workspace binding section), and the uncommitted working-tree review is recorded at the top of this file. Commit/push still requires explicit user instruction and is outside the autonomous task contract.
## ESLint Audit (2026-11-01)

Phase: ESLint full audit and safe autofix complete.
Tests after fixes: ESLint 0 errors/0 warnings; typecheck PASS; build PASS; Vitest 81 passed, 1 pre-existing local RLS superuser assertion.
Details: .mece/eslint-audit/

## UGC Agent Browser (2026-11-01)

Phase: Partial implementation; backend gateway + MCP adapter + UI + docs.
Runtime: BLOCKED (no Chromium/Playwright or BROWSER_RUNTIME_URL).
Tests: browser-gateway 5/5 PASS; typecheck/build/lint PASS.

## F3 honesty pass (2026-11-24)

Removed remaining fake agent outputs and hardcoded success flags:
- `src/orchestration.ts`: `departmentProduces` no longer claims QA pass, publishing posts,
  security kill-switch respect, or CEO dependency resolution; these are now `null`/manual-review.
- `src/ai/agents.ts`: QA `passed` and publishing `plannedPosts` schemas forced to `null`;
  prompt rules forbid claiming verification.
- `src/index.ts`: agent-task run route no longer echoes input as completed output (returns 501).
- `src/integrations.ts`: provider status reports `CREDENTIALS_ONLY`, never `CONFIGURED`.
- `src/jobs.ts`: `completeJob` refuses jobs `WAITING_FOR_APPROVAL`.
- Regression tests `tests/deterministic-agent-output.test.ts` and
  `tests/jobs-approval-regression.test.ts` added and passing.
- Typecheck, lint, targeted tests PASS.

## API Anything discovery pilot (2026-11-09)

The isolated pilot exposes one public YouTube search via MCP stdio, capped
at Tier 1 with the shared catalog disabled. See
[pilot setup](../../pilots/api-anything/README.md).
The worker accepts manual and one-time scheduled searches, applies a workspace
request budget, and stores candidates under workspace RLS. Recurring schedules
and verification on the target device are follow-up steps.

## Phase E (2026-11-26) — funktionale Abnahme, weiterhin uncommitted

- HEAD bleibt `d97f8ca`; alle Änderungen dieser Phase sind uncommitted. Kein
  Push, Merge oder Deploy. Vorhandene Benutzerdateien bleiben unangetastet.
- Neue/reparierte Module: `src/publishing-adapters.ts` (Opt-in
  `PUBLISHING_LIVE_ADAPTERS`), `src/discovery.ts` (`maxHeaderSize: 32768`),
  Frontend-401-/Controls-/Media-Verträge, MECE-Runtime mit konfigurierbaren
  Ports, `scripts/controller-watchdog-scheduler.sh` (`RAN_ONCE`).
- Keine bestehenden Tests verändert oder abgeschwächt (`git diff -- tests` leer);
  sieben neue Testdateien hinzugefügt.
- Regressionstests: `tests/publishing-adapters.test.ts` 10/10,
  `tests/discovery-headers.test.ts` 4/4, `tests/frontend-controls.test.ts` 7/7,
  `tests/controller-watchdog-schedule.test.ts` 3/3,
  `tests/media-jobs.test.ts` 5/5, `tests/transcription-language.test.ts` 6/6,
  `tests/mece-runtime.test.ts` 2/2 mit
  `MECE_TEST_CONTROL_PORT=3132 MECE_TEST_OPENCODE_PORT=4098`.
- Qualität: Typecheck PASS, `eslint .` PASS, Build `BUILD_OK`, Playwright 8/8
  mit Screenshots unter `/tmp/opencode/phase-e-browser-audit/results`.
- Medien: statische Whisper-CLI `1.9.6-dev` dauerhaft installiert, Hashes in
  `docs/media/WHISPER_ASSETS.md`; `npm run verify:media` echt grün für EN und DE
  mit `SSIM All = 0.883772`, Report
  `/tmp/opencode/ugc-media-verify/verification.json`.
- ENV-Audit: `docs/configuration/ENV_REFERENCE.md` (97 Variablen),
  `docs/configuration/ENV_STATUS.json` (`SET 30 · MISSING 65 · EMPTY 2`, keine
  Secret-Werte), `.env` Modus 600 mit Backup, `.env.example` secretsfrei,
  `.gitignore` abgesichert. Secret-Scan `checkedValues=4`, `matches=0`.
- Doctor: Ports 3000/3031/3200 HTTP 200, Medien und DB gesund, Controller
  `stopped` / `GLOBAL_FREE_QUOTA`, `cooldownActive=false`,
  `resumeAt=1795582740966`, Queue-Tiefe 12. `healthy=false` ist erwartet;
  kein Controller-Start ohne Freigabe.
- Full-Suite-Bedingung: UGC-Dev-Server und MECE-Control vor dem Vitest-Lauf
  stoppen; nur den Browser-Runtime-Dienst (:3200) laufen lassen. Ein Dev-Server
  mit `AUTOMATION_ENGINE=on` pollt alle 3 s dieselbe DB und konkurriert um
  Jobs/Leases; ohne Browser-Dienst meldet `/api/browser/status` korrekt
  `available=false`, während der Test bei gesetztem `BROWSER_RUNTIME_URL`
  Verfügbarkeit erwartet. Beides sind Umgebungs-, keine Code-Fehler;
  die betroffenen Tests sind isoliert jeweils grün. Danach alle Dienste
  wieder starten.
- Extern blockiert: keine Plattform-Credentials, kein `OLLAMA_API_KEY`, kein
  konfigurierter Discovery-MCP-Provider, keine Deployment-Credentials.
  Kein Paid-Fallback, keine erfundenen Kennzahlen oder Uploads.

## Phase E.1: Ursachenanalyse und Reparatur der Full-Suite-Instabilität abgeschlossen (2026-11-26)

- **Symptom:** sequenzielle Suite mit gemeinsamer Entwicklungs-DB 261/262
  (63/64 Dateien); `tests/helpers/orchestration-engine.ts:21` sah `running`
  statt `waiting_for_approval`, isoliert lief derselbe Test grün.
- **Ursache nachgewiesen, kein Orchestrierungs-Codefehler:** konkurrierende
  Engine-Poller (UGC-Dev-Server mit `AUTOMATION_ENGINE=on`, 3-s-Poll auf
  derselben DB) und instabile Browser-Dienstverfügbarkeit bei gesetztem
  `BROWSER_RUNTIME_URL`; die gemeinsame DB erhöhte die Timing-Varianz.
  `activeOrchestrations` ist prozesslokal, die persistente DB-Lease fenced
  korrekt über Prozesse hinweg. Ein erster Schema-Isolationsversuch scheiterte
  mit 28/262 Fehlern (Prisma 7 Migration braucht `?schema=...`, der Client
  schrieb trotz `search_path` nach `public`).
- **Instrumentierung:** `src/qa-trace.ts` mit `QA_TRACE_FILE` in `lib/db.ts`,
  `src/engine.ts`, `src/orchestration.ts`, `src/orchestration-lease.ts`,
  `src/jobs.ts`, `src/index.ts`. Keine Secrets/Tokens in Logs; ohne Variable
  inaktiv. Keine Produktions-Orchestrierungslogik geändert; bestehende Tests
  und `tests/helpers/orchestration-engine.ts` unverändert.
- **Messdaten beider Full-Suites:** je 29 Engine-Ticks und 9 Kicks ohne
  Overlaps, 12 Lease-Claims (11 erfolgreich, 1 erwartet verweigert durch
  Takeover), 0 `bounded_wait`, 66 Job-Claims (65 erfolgreich), DB-TX p50 25 ms
  / p95 106–110 ms / max 471–545 ms, aktive Handles am Ende stabil. Die
  `db_tx.error`-Einträge sind erwartete Negativpfade (`AI_BUDGET_EXCEEDED`,
  `IDEMPOTENCY_KEY_PAYLOAD_MISMATCH`, `ORCHESTRATION_LEASE_LOST`).
- **Regression stufenweise:** `tests/orchestration-lease-recovery.test.ts`
  1/1 PASS; vier betroffene Dateien gemeinsam 22/22 PASS.
- **Dauerhafte QA-Runtime:** `npm run qa:full` / `scripts/qa-full.mjs` mit
  `flock`, `--maxWorkers=1`, temporärer PostgreSQL (`ugc_os_qa`, Rolle
  `ugc_os_app` ohne Superuser/BYPASSRLS), Watchdog, Ressourcen-Sampling,
  `latest-progress.json`, Crash-Recovery und JSON-/Markdown-Report.
- **Zwei vollständige Suites grün:**
  `qa-full-2026-11-26T17-33-21-901Z-29844` (262/262, 64/64, 522,59 s) und
  `qa-full-2026-11-26T17-42-29-170Z-31926` (262/262, 64/64, 524,48 s);
  `exitCode=0`, `outcome=passed`, Watchdog nicht ausgelöst, DB gestoppt.
  Reports unter `/tmp/opencode/qa-full/<runId>/report.json`.
- **Finale Prüfung nach allen Änderungen:** Typecheck PASS, `eslint .` PASS,
  Build PASS, Playwright 8/8 (`node --env-file=.env`, :3031/:3000). Logs:
  `/tmp/opencode/phase-e1-final-static.log`,
  `/tmp/opencode/phase-e1-final-playwright.log`.
- Nachweise: `docs/testing/ROOT_CAUSE_ANALYSIS.md`,
  `docs/testing/FINAL_QA_REPORT.md`, `docs/testing/TEST_ISOLATION.md`.
- Keine externen Dienste gestartet/publishiert, kein Push/Merge/Deploy.
  Phase F bleibt bis ausdrücklicher Freigabe pausiert.

## Phase F.3 GitHub Synchronization (2026-11-26)

- PR #28 open: https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/28
- Checkpoint: c7b5687
- CI status: in progress at publication time.
- Awaiting merge approval.

## Phase F.3.1 CI Repair (2026-11-26)

- CI root cause analysis: CI_ROOT_CAUSE_ANALYSIS.md.
- CI reproducibility report: CI_REPRODUCIBILITY_REPORT.md.
- Fixes pushed to sync/remote-into-local at checkpoint `3622ebf`.
- Final CI rerun required.
- Status: NOT_READY_TO_MERGE.

## Phase F.3.1 Final Status (2026-11-26)

- Final CI run: `45904295044` — **SUCCESS**.
- Final CI head: `3887e5f65f82ab75b1dff11c7075f3c57add3289`.
- Local full suite after latest fixes: 68 files, 284 tests PASS.
- Final status: **READY_TO_MERGE** pending explicit approval.

## Phase F.3.2 Final Status (2026-11-27)

- Merged `origin/main` into `sync/remote-into-local`.
- Merge commit: `4a19bed0f1d85eb392c002222868ce0caf062b26`.
- Final CI run: `45909401512` — **SUCCESS**.
- Final PR state: OPEN, MERGEABLE, CLEAN.
- Final status: **READY_TO_MERGE**.

## Phase F.3.2 Final Status (2026-11-27)

- Final merge: `4a19bed0f1d85eb392c002222868ce0caf062b26`.
- Final CI run: `45910004771` — **SUCCESS**.
- Final rerun check: job `140217570804` — **PASS**.
- Final PR state: OPEN, MERGEABLE, CLEAN.
- Final status: **READY_TO_MERGE**.

## Phase F.4 Final Main Integration (2026-11-27)

- PR #28 merged into `main`.
- Merge commit: `3ce5004748ca1d6759a377276179f966af4cacc9`.
- Local and remote main SHA identical.
- Main CI final: SUCCESS.
- Full local QA: 284/284 tests PASS.
- Final status: **MAIN_INTEGRATION_COMPLETE**.
- Phase G prepared, not started.

## AI Producer handoff (2026-12-06)

- Clipping Studio opens AI Producer and provides a dedicated MP4 import using the workspace media upload. Imported files are available in Media jobs.
- The API Integration Center links to the official product and MCP documentation. The manual handoff needs no credential stored in UGC OS. Live provider automation remains unconfigured.
- The media upload route accepts the configured media size and checks the session before reading the upload body.
- MP4 imports use a workspace-local filename generated by the server, so repeated exports with the same original name remain separate. Completed uploads become visible through an atomic rename.
- Clipping Studio allows local video preview through blob URLs and clears the previous job and preview when a new MP4 is imported.

## PostgreSQL and company agents (2026-12-06)

- Verified the existing Render backend connection via `/ready`. Neon PostgreSQL database `ugc_os` had 56 completed Prisma migrations.
- Provisioned the standard hierarchy from the repository registry in workspace `2255` and independently verified 9 departments and 11 enabled agent definitions.

## Affiliate report specialists (2026-12-06)

- Registered Financial Agent and Affiliate Monitoring Agent in Neon workspace `2255`; the workspace has 13 enabled agent definitions.
- Added on-demand reports to Agent Control. The finance report uses approved and paid affiliate commissions by currency. Affiliate monitoring reports link status and missing disclosures from workspace records.
- Report endpoints require an operator, an enabled specialist, and an inactive workspace kill switch. The reporting code is local and awaits deployment.

## UGC agent skill catalog (2026-12-06)

- Added 39 German-language playbooks covering all 13 registered roles. Each specifies inputs, expected output, local step types and a role-specific checklist.
- Imported 39 definitions and 39 immutable version-1 drafts in Neon workspace `2255`; the import recorded 78 audit events.
- Added expandable role groups and skill details to Agent Control. These UI changes are local. Catalog entries are drafts pending evaluation and activation; the playbook text does not grant tool permissions.
- Validate the tracked catalog with `node --import tsx scripts/import-agent-skills.ts --check`. Supply a workspace ID instead of `--check` to import draft versions using the project's configured database.

## Interactive provider chat

- Added manual text chat for ChatGPT via OpenAI Responses, Claude via Anthropic Messages, and OpenCode Zen via its Console inference API.
- API keys are scoped to a workspace and stored through encrypted API Integration Center credentials. Chat requests require an operator, use fixed provider endpoints, and honor the workspace kill switch.
- Chats have separate browser-memory conversations per provider. The endpoint sends bounded recent context, without tools, and does not persist messages in PostgreSQL.
- The frontend and backend changes are local. Live verification requires deployment and provider credentials.

## Manual agent execution and skill activation

- Agent Control can submit and run an assigned task through the existing role planner, AI gateway or workspace report. Results distinguish provider output, deterministic plans and database reports.
- Manual task claims prevent concurrent execution of the same task and can recover a stale claim. Workspace membership, operator role, stop and kill-switch checks remain in force.
- Agent Control can evaluate and activate a catalog draft through the existing skill endpoints. Evaluation accepts registered company and specialist roles.

## 2026-12-08 — Lokale Integration von PR #109

- Der bestehende Endpunkt für die Orchestrierung bleibt erhalten. Zugewiesene
  Agentenaufträge können über den manuellen Endpunkt ausgeführt werden. Beide
  Pfade sperren dieselbe Auftragszeile, damit kein Auftrag doppelt startet.
- Der Vercel-Preview von `461ebf2` scheiterte beim Prisma-Postinstall ohne
  `DATABASE_URL`. Der integrierte Stand von `main` baut auf Vercel ausschließlich
  das statische Frontend und überspringt das Backend-Postinstall.

## Owner Cockpit – verbindliche Designvorgabe

Für sämtliche Frontend-Arbeiten gilt [Owner Cockpit Design](../design/OWNER_COCKPIT.md). Die vom Owner freigegebenen dunkel-violetten Referenzbilder sind das visuelle Ziel; sechs Hauptgruppen mit Detailansichten, Ausnahmepriorisierung, Truth Layer und permanente STOP-/Workspace-Anzeige bleiben verbindlich. OpenCode muss vor Änderungen den lokalen Stand prüfen, bestehende Funktionen erhalten und die visuellen sowie funktionalen Abnahmekriterien nachweisen. Die beiden PNG-Referenzen sind in der Designvorgabe verlinkt. Commit 045b7da vom Owner gemeldet, auf GitHub nicht verifiziert. Keine Produktionsfreigabe oder Änderung bestehender Phase-Gates.

## 2026-12-08 — Integrationsstand für OpenCode

- Der lokale Branch `integration/pr109-111` enthält die Reparatur aus #109 (`248be6d`), die Roadmap aus #110 (`0eb8d15`) und die schriftliche Designvorgabe aus #111 (`71bd54b`). OpenCode 1.19.6 hat die Projektkonfiguration in diesem Checkout geladen.
- Typecheck, Build, 30 gezielte Tests sowie der Chromium-Test für Anlage, Ausführung und Ergebnisanzeige eines Agentenauftrags waren erfolgreich. ESLint meldete drei bereits in `main` vorhandene Warnungen.
- Auf lokalem PostgreSQL liefen alle Migrationen durch. Der vollständige Vitest-Lauf meldete 539 bestandene, vier fehlgeschlagene und sieben übersprungene Tests sowie zwei fehlgeschlagene Suite-Setups. Dieselben betroffenen Tests und Setups schlugen auch im Vergleichslauf auf `main` (`093c0c6`) fehl.
- Ausstehend sind der Abgleich mit einem separaten OpenCode-Checkout, GitHub-CI für den kombinierten Stand und die visuelle Abnahme mit beiden Originalbildern.

## 2026-12-08 — Referenzbilder für das Owner Cockpit

- PRs #109, #110 und #111 sind über #112 in `main` (`5badb27`) enthalten.
- Beide gelieferten PNG-Dateien liegen unverändert unter `docs/design/`. Die Spezifikation verlinkt die Kommandozentrale und die Detailansichten direkt.
- Die visuelle Abnahme umfasst weiterhin den Vergleich der implementierten Oberfläche mit den beiden Referenzen.
## 2026-12-08 — Publishing-Status nach Verbindungstests

- Verbindungstests können einen Verbindungsdatensatz ohne Credential erzeugen.
  Der Publishing-Status unterscheidet fehlende Zugangsdaten, deaktivierte
  Provider und fehlgeschlagene Entschlüsselung. Der Zugriff auf
  Umgebungszugangsdaten bleibt in diesen Fällen gesperrt.
- Der geprüfte Vercel-Preview leitet API-Aufrufe an Render weiter.
  Provider-Autorisierungen und Live-Abnahme stehen aus.

## 2026-12-10 — Master Execution A–Z Checkpoint (build-agents)

- Branch `feature/dashboard-pixel-perfect-reference`, HEAD `5e8f8a4`; WIP/Stashes/Worktrees unverändert erhalten. Kein Push/Merge/Deploy, keine Produktions-DB, keine externen Live-Aktionen.
- Controller `validate`: VALID; State-Revision 22; `currentCheckpoint: COMPLETE:MT-041:VERIFIED_PASS:2026-12-10T04:50:34.245Z`; `lock: null`.
- Status: 130 Tasks — `VERIFIED_PASS` 5, `IMPLEMENTED_UNVERIFIED` 24, `PARTIAL` 62, `NOT_STARTED` 34, `IN_PROGRESS` 3, `BLOCKED` 1, `OWNER_APPROVAL_REQUIRED` 1.
- In dieser Sitzung abgeschlossen: **MT-030** (Recovery/Self-Improvement Guards; 53 Tests, echter TS-Fix in `tests/stop-no-dispatch-p0-matrix.test.ts`, Typecheck EXIT=0), **MT-037** (L Memory/Transfer/Replay; 31 Tests), **MT-041** (Browser Control Plane; 20 Tests) — alle `VERIFIED_PASS` mit Evidence unter `docs/completion/master-a-t/evidence/`.
- Workforce: 40 vollständige Agent-Definitionen + 7 erhaltene MECE-Agenten = 49 Dateien; 16 Skills + 2 bestehende; 14 Commands; 11 verifizierte Free-Modelle (`docs/planning/WORKFORCE_MODEL_POLICY.md`); Konfigurationsvalidierung PASS (0 Modell-Verstöße, 0 fehlende Contract-Sektionen). Reports unter `docs/completion/master-a-t/workforce/`.
- **Nächster Task: MT-043** (P0, Autonomous Cross-Business STOP/Approval/Free-only), danach MT-003/MT-048. Resume: `node scripts/master-execution-controller.mjs next|explain MT-043`, claim mit `--owner build-agents --expected-revision 22`.
- Offen: Live-Subagent-Delegation mit neuem Free-Modell noch nicht Smoke-getestet; vollständige Phasen-Gates A–Z und Owner Approval Packet stehen aus.

## 2026-12-10 — Weiterarbeit (build-agents)

- Controller VALID (rev 65), `currentCheckpoint: COMPLETE:MT-048:VERIFIED_PASS:2026-12-10T05:56:39.032Z`, lock null. Zusammenfassung: `VERIFIED_PASS` 18, `IMPLEMENTED_UNVERIFIED` 19, `PARTIAL` 55, `NOT_STARTED` 31, `IN_PROGRESS` 4, `BLOCKED` 2, `OWNER_APPROVAL_REQUIRED` 1 (gesamt 130).
- Abgeschlossen: **MT-043** (P0, Cross-Business Governance) — Evidence aktualisiert (`docs/completion/master-a-t/evidence/MT-043-cross-business-governance.md`); `tsc --noEmit` EXIT 0 (nach Typ-Fix in `tests/phase-b-audit-coverage.test.ts`), STOP-Tests (6 Dateien, 25 Tests) PASS, `tests/integration.test.ts` PASS. **MT-048** (P0, AUDIT-C-001 jobs sub-scope) — `tests/jobs.test.ts` 4/4 PASS, Evidence `docs/completion/master-a-t/evidence/MT-048-AUDIT-C001-jobs.md`.
- `tests/phase-b-audit-coverage.test.ts`: Typ-Fix (Rückgabetyp/Assertions) wegen `withWorkspaceTransaction`-Typing; Test weiterhin PASS (5/5), `tsc` danach grün.
- Nächster actionable (Controller `next`): **B-002** (P1, B05-CORE-PLATFORM-FULLSTACK, `IMPLEMENTED_UNVERIFIED`), danach B-004/C-001. MT-003 bleibt `IN_PROGRESS` (früherer Claim) — nicht überschreiben.
- Resume: `node scripts/validate-master-execution-state.mjs` + `node scripts/master-execution-controller.mjs next/explain B-002`; bei Claims `--expected-revision 65` respektieren. Keine destruktiven Git-Befehle, kein Push/Deploy, Free-only/STOP beibehalten.

## 2026-12-10 — MECE Wave MT-002/MT-003 (build-agents, Team-Batch)
- Cells: (A) stop-safety-reviewer MT-002: neuer Test `jobs.claimJobById` STOP in `tests/stop-no-dispatch-families.test.ts`; (B) security-auditor MT-003: F-09 Issuer-Guard verifiziert (`src/discovery.ts` `--`), F-10 lokal `ugc_os_app` ohne Superuser/BYPASSRLS gemessen; Repair 1/2 (repair-agent): `pilots/api-anything/smoke.mjs` Parser an `--`-Vertrag angepasst (exportiertes `parseClientArgs`, offline getestet, kein Live-Call).
- Parent-Gates (Exit 0): F-09-Probe 6/6, node --check, F-10-SELECT-Probe, Vitest stop-families 7/7, discovery 9/9, workspace-isolation 5/5, ESLint 0. Voll-tsc in dieser Welle nicht neu gefahren (keine src-Änderung); Live-E2E/Prod-Rolle bleiben explizite Gaps.
- Controller Rev. 69: MT-002 + MT-003 -> IMPLEMENTED_UNVERIFIED (Evidence-Addenda geschrieben); VERIFIED_PASS erst nach MT-002-Race/Retry-Lücken bzw. freigegebenen Live-/Prod-Nachweisen. MT-001 haengt weiter an MT-002; danach MT-047/050/051. Details: .mece/SYNTHESIS.md.

## 2026-12-10 — MECE Wave 2 P0-Kette (build-agents)
- Zellen: A qa-e2e MT-002 race/retry/scheduler (4/4, echte DB-Fixture); B security-auditor MT-001 Matrix-Audit (stop-gate 8/8, browser-stop 6/6; stop-governance-Erstdelegierung Model-Error, Recovery via security-auditor); C roadmap-traceability MT-047/050/051-Plan. Parent-Gates: kombiniert STOP 18/18, jobs-hardening 5/5, lease-recovery 1/1, engine 16/16, MT-047-Kombination 28/28 (alle Exit 0). Account-Refresh-Test: Erstlauf FAIL durch stale existsSync-Mock (Gate nutzt statSync) — Test-only-Repair auf UGC_STOP_FILE-Isolation, Retest 3/3.
- Controller Rev. 82: MT-002, MT-001, MT-050, MT-051, MT-047 -> VERIFIED_PASS. P0: 11/12 VERIFIED_PASS; einziger offener P0 MT-003 IMPLEMENTED_UNVERIFIED (nextExecutable; Live-E2E/Prod-Gaps freigabepflichtig). MT-001 F1-F7 als dokumentierte Residuals in Matrix-Evidence. Voll-tsc diese Welle nicht neu gefahren (keine src-Aenderung).
- Details: .mece/SYNTHESIS.md (Wave 2). Naechster Schritt: MT-003-Final-Welle (lokale Batterie F-01..F-10), danach Controller-next B-002/B-004/C-001.

## 2026-12-10 — MECE Wave 3 MT-003 Final (P0 lokal komplett)
- Zellen: A qa-e2e Batterie 7 Dateien/28 Tests Exit 0 (verifier-gates-Erstdelegierung Free-Quota-Fehler ohne Artefakt; Retry erfolgreich); B security-auditor F-Audit + frische F-10-Probe (ugc_os_app/false/false, Temp-Skript geloescht). Parent-Zusatzbatterie browser-ssrf-hardening+video-pipeline+transcription(+language) 28/28 Exit 0.
- Controller Rev. 83: MT-003 -> VERIFIED_PASS als VERIFIED_LOCAL mit expliziten Gaps (F-01 HTTP-Test, F-07 DNS-Zweig, F-09 Live-E2E, F-10 Prod). P0 damit 12/12 VERIFIED_PASS (lokaler Scope). Gesamt VERIFIED_PASS 25/130.
- Offen/Follow-ups: F-01/F-07-Testdesigns umsetzbar (.mece/cell3-mt003-audit.md); MT-001 F1/F2/F5 vor Reichweitenerweiterung; voll-tsc/Build als Release-Gate nachholen; Controller-next B-002/B-004 (P1).

## 2026-12-12 — FULL_SYSTEM_AUDIT (lokal, read-only evidence + Doku-Reconciliation)
- Audit-Verzeichnis: `docs/audit/FULL_SYSTEM_AUDIT_2026-12-12/` (Executive Summary, A–Z Audit, Remotion/Agnes/ClipForge/Playwright/Controller/Security Reports, JSON-Matrizen).
- Branch/HEAD zum Auditzeitpunkt: `feature/dashboard-pixel-perfect-reference` @ `5e8f8a40f8762f2e4160d148aabaa8f57f7bca0f` (dirty: 43 modified, 161 untracked; Inventory-Manifest mit SHA256 vorhanden).
- Verifizierte Evidenz: Master-Controller `validate` ok (133 Tasks); Remotion-Targettests 16/16 PASS.
- Aktueller Blocker (neu belegt): `tsc --noEmit` FAIL (2x TS2353 in `src/remotion-adapters.ts`, `priority` nicht im Schema).
- CI-Evidenz (read-only): GitHub Run 48412379280 (PR #132, bb4cc58) FAIL bei `Extended browser acceptance`; andere Gates im selben Run grün.
- Keine Code-Reparatur, keine Controller-State-Mutation, kein Push/Merge/Deploy, keine externen Live-Calls.

## 2026-12-12 — Autonomous Stabilization Checkpoint (WP-01/WP-02 partial)
- Preserve: tracked dirty patch `/tmp/opencode/ugc-os-dirty-tracked-20261212.patch` (304805 bytes), status `/tmp/opencode/ugc-os-status-20261212.txt`.
- P0 fix: `src/remotion-adapters.ts` angepasst (kein `priority`; Payload via `remotionRenderPayload.parse(...)`), damit Remotion-Payload schema-konform ist.
- Evidence nach Fix: `tsc --noEmit` PASS; Remotion-Targettests 16/16 PASS.
- Offene nächste P0s: Extended browser acceptance (Assistant timeout / 6-vs-7 Gruppenvertrag), CROSS-P0-STOP-REVALIDATION, Worker-E2E/Full-Render, Agnes/ClipForge Mock-E2E.

## 2026-12-12 — Integration continuation (evidence)
- Backup vollständig verifiziert: 1935/1935 SHA256 nach isolierter Extraktion, 0 Traversal-/Secret-Treffer; tracked Patch anwendbar auf Original-HEAD.
- `git fetch origin`: lokal 0 ahead / 71 behind `origin/main`; Integrations-Worktree auf origin/main angelegt, lokale Patch-Konflikte dokumentiert, keine Merges/Commits.
- Echter Remotion-Integrationsfehler behoben: lokale Migration `20261210180000_remotion_render_job_type` per `prisma migrate deploy` angewendet (vorher 502 P2007 bei `POST /api/remotion/render`). Danach neuer API-Queue-E2E `tests/remotion-e2e-job.test.ts` 3/3 PASS.
- Owner-Cockpit Acceptance-Script: 6-Gruppen-Vertrag + Legacy-Gruppe + echte Selectors (`.quick-actions` 6, Assistant-Suggestions 5) korrigiert; `tests/owner-cockpit-group-contract.test.ts` 4/4 PASS. Runtime-Acceptance weiterhin offen.
- STOP-Caller-Matrix statisch dokumentiert (Report 15); keine STOP-Datei-Änderung.
- Full-Regression-Batch-Runner läuft: 8 Batches PASS; Resume via `node scripts/test-batch-runner.mjs --resume`.

## 2026-12-12 — P0-CI-002 abgeschlossen (lokal)
- Ursachen Extended-Acceptance-Failure behoben (Action-View-Hijack, stale Selektoren, CSP-Inline-Styles).
- Evidence persistent: `docs/testing/evidence/2026-12-12-final/` (tsc/eslint/build, e2e 10/10, frontend 23/23, mece 30/30, visual 4/4, controller selftest 31/31).
- Controller validate ok, Revision 122; `CROSS-P0-STOP-REVALIDATION`, `DASH-D03-STOP`, `MT-012` VERIFIED_PASS.
- Kein CI-Run/Commit/Push/Merge/Deploy; GitHub-Integration weiterhin vorbereitend.

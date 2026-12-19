# TOOL-AUDIT-B — Quellcode- & Adapter-Inventur (MECE Zelle B)

- **Task-ID:** `TOOL-AUDIT-B`
- **Auftrag:** Tool & Runtime Reality Audit, separates Auditpaket, **READ-ONLY**
  (keine Codeänderungen, keine Installs/Builds/Tests/Checkouts/Commits,
  keine MASTER-Countdown-Reduktion). Matrix-Spalten: *Vorhandener Quellcode*,
  *Vorhandener Adapter*.
- **Status:** DONE (Inventur abgeschlossen, s. Blocker §7)
- **Datum:** 2026-12-18
- **Diese Datei:** `.mece/tool-audit-cell-B-source-adapters.md` (einzige Schreibfläche)

## 1. Bezugsräume & Methode

| Raum | HEAD (auditiert) | Arbeitsbaum zum Auditzeitpunkt | Vergleichsbasis dieser Zelle |
|---|---|---|---|
| Haupt-WT `/home/kaishinglo/ugc-affiliate-creator-clipping-os` | `5e8f8a4` (Branch `feature/dashboard-pixel-perfect-reference`) | 300 Porcelain-Einträge (52 ` M` + 248 `??`) — Vorgabe nannte 299 dirty; Δ+1 erklärlich durch parallel erzeugte Zelldateien der Welle | **zweigeteilt:** committed = `git ls-tree HEAD`; vorhanden = WT-Dateisystem + `git status --porcelain <pfad>` |
| Kanon. Kandidat `/home/kaishinglo/ugc-worktrees/orchestrator-v32-20261216T2105Z` | `905235e` (`integration/ugc-canonical`) | **ebenfalls dirty (183 Einträge)** — WT-Präsenz dort ist *kein* Beweis für 905-Aufnahme | **ausschließlich committed:** `git ls-tree 905235e`, `git show 905235e:<pfad>`, `git diff HEAD..905235e` (232 Dateien, +69.186/−351) |

Zelle-A-Befund (vorgegeben, hier per `merge-base --is-ancestor` + `rev-list --count f5025c5..905235e`
= 32 verifiziert): **905235e = `origin/main` f5025c5 + 32 Commits, nicht in `origin/main` enthalten.**
Nur `ls/grep/glob/read/git ls-tree/show/diff/status/hash-object` verwendet. Keine Tests ausgeführt →
„Datei existiert" ≠ „funktionsfähig". Laufzeit-/Binary-Prüfung (ffmpeg/whisper/bwrap/hyperframes
vorhanden?) war außerhalb des Read-only-Auftrags und bleibt offen.

**Legende**

- Haupt-WT: `C` = committed in HEAD 5e8f8a4 · `U` = **present but uncommitted**
  (`??` untracked oder ` M` modifiziert ggü. HEAD) · `—` = im WT nicht vorhanden.
- Kanonisch 905: `gleich` = identischer Blob bzw. nicht in `HEAD..905`-Diff ·
  `fehlt` = nicht im 905-Tree · `abweichend` = ` M` in `HEAD..905` oder WT-Hash ≠ 905-Blob
  (geprüft per `git hash-object` vs. `git rev-parse 905:<pfad>`).
- Kategorien: `SOURCE_ONLY` (Code vorhanden, kein Adapter auf externes Tool) ·
  `SOURCE+ADAPTER` (Adapterdatei mit Exportoberfläche auf externes Tool/Provider/Prozess) ·
  `NO_SOURCE` (weder committed noch im WT). `STUB/fail-closed` wird explizit markiert.

## 2. Top-Befunde

1. **905 ist pfadmäßig Superset von Main-HEAD** (`comm` Haupt-HEAD-only = leer;
   724 vs. 908 Dateien), aber **inhaltlich abweichend** bei u. a. `index.ts`,
   `browser-gateway.ts`, `publishing.ts`, `prisma/schema.prisma`, `vercel.json`,
   `lib/audit|auth.ts` (` M` in HEAD..905).
2. **Main-WT enthält eine große uncommittete Parallelwelt**, die kanonisch teilweise
   byte-identisch committed ist: `agnes-video-service.ts`, `agnes-media.ts`,
   `financial-engine.ts`, `cross-business-margin.ts`, `revenue-read-model.ts`,
   `remotion-templates.ts`, `video/media-buffer-*.ts` sind im WT `??` und
   **WT-Hash == 905-Blob**. Diese Dateien im Haupt-WT zu übernehmen hieße nicht
   „neu entwickeln", sondern „vorhandenes Uncommitted als committed anerkennen".
3. **Remotion ist im kanonischen Tree allein nicht lauffähig:** 905 committed
   `src/remotion-render.ts`, dessen Allowlist exakt `project: 'my-video'` ist und
   der `my-video/node_modules/@remotion/cli/remotion-cli.js` spawnt — aber
   `my-video/` **fehlt im 905-Tree komplett** (nur untracked im Haupt-WT, inkl.
   `node_modules`). Committed-kanonisch ⇒ Renderpfad ohne Projekt = fail-by-missing-dir.
4. **HyperFrames existiert nur kanonisch** (8 `src/hyperframes-*.ts`, 13 Contract-Schemas,
   Skill-Lib, Security-Paket `docs/security/hyperframes/`). Im Haupt-WT weder committed
   noch vorhanden. Zusätzlich: das `hyperframes`-Binary ist in **keiner** `package.json`
   deklariert — kanonisch extern gepinnt (`runtime-manifest.local-crostini.json`,
   `/usr/bin/bwrap|prlimit`, fail-closed Manifest-Gate).
5. **ClipForge hat zwei inkompatible Adapter-Generationen** (s. §5 W-1): Haupt-WT
   (`clipforge-adapter.ts`, voller Proxy-Adapter, in `index.ts` verdrahtet) vs. kanonisch
   (`clipforge.ts` Health-Probe-only + Policy/Draft/Approval, in kanonischem `index.ts`
   **gar nicht verdrahtet**: 0 ClipForge-Treffer). Keine ist Teilmenge der anderen.
6. **Root-`package.json` deklariert weder Remotion noch HyperFrames noch Playwright**
   (identische Deps in beiden committed Trees). Remotion lebt nur in `my-video/package.json`
   (WT-only), Playwright nur in `browser-runtime-host/package.json`, HyperFrames gar nirgends.
7. **Voice/Avatar/TTS haben keinen lokalen Quellcode** — nur 16-Zeilen-`LOCAL_SIMULATED_ADAPTER`-
   Skill-Stubs (WT-only) und einen ClipForge-Proxy-Pfad `/api/tts/free` (WT-only).
   Kanonisch: `NO_SOURCE`.
8. **Publishing ist in beiden Trees ein bewusster Nicht--live-Stub:**
   `CREDENTIALS_ONLY` + `ADAPTER_NOT_IMPLEMENTED` (HTTP 501), Live nur mit Opt-in-Env.
   Kein Mangel im Sinne von „fehlt", aber Datei-Existenz ≠ Publishing-Fähigkeit.

## 3. Matrix (pro Tool)

### 3.1 Runtime-Kern

| Tool | Quellcode Haupt-WT | Quellcode kanonisch 905235e | Adapter? (Datei + Exportoberfläche, 1 Zeile) | Dependency deklariert? | Kategorie | Evidence |
|---|---|---|---|---|---|---|
| **Node ≥22.23.4 <23 / TypeScript** | `C` `package.json`, `tsconfig*.json`, gesamtes `src/` | gleich (Deps identisch; Script-Diff s. §6) | — (Framework selbst) | `typescript ^5.6.0`, `tsx ^4.19.0`, `@types/node ^22.0.0` | SOURCE_ONLY | `package.json:32-57` beide Trees |
| **Fastify 5** | `C` `src/index.ts` (WT ` M`) | abweichend (` M` HEAD..905; WT≠905) | `src/index.ts` — Fastify-App, Routen-Registrierung | `fastify ^5.0.0`, `@fastify/{cors ^11.3.1, helmet ^13.2.0, rate-limit ^11.2.1}` | SOURCE+ADAPTER | `git diff --stat HEAD..905`: `src/index.ts` |
| **Prisma 7 / PostgreSQL** | `C` `prisma/schema.prisma` (WT ` M`), 61 Migrations-Dateien committed; WT zzgl. 8 untracked Migrations-Dirs | abweichend: Schema +10 Models (s. §5 W-4), 76 Migrations-Dateien (15 neu); WT-Schema ≠ 905 (WT hat `MediaBufferQuota` extra) | `lib/db.ts` — `withWorkspaceTransaction(workspaceId, tx)` (RLS-Kontext) | `prisma ^7.10.1`, `@prisma/client ^7.10.1`, `@prisma/adapter-pg ^7.10.1` | SOURCE+ADAPTER | `prisma/migrations/` Zählung 61/76/69; Model-Diff main↔kanon |

### 3.2 Medienpipeline

| Tool | Quellcode Haupt-WT | Quellcode kanonisch 905235e | Adapter? | Dependency deklariert? | Kategorie | Evidence |
|---|---|---|---|---|---|---|
| **FFmpeg/ffprobe (Clipping)** | `C` `src/video/clipping.ts`, `src/media-composition.ts` (WT ` M`), `src/video/subtitles.ts`; `U` `src/audio-mux.ts` (14 Zeilen, WT-only) | `clipping.ts`/`subtitles.ts` gleich; `media-composition.ts` abweichend | `src/video/clipping.ts` — `extractAudio/cutSegment/probe…` spawnt `ffmpeg/ffprobe` (`FFMPEG_BIN/FFPROBE_BIN`, sonst `NOT_CONFIGURED`) | keine (System-Binary) | SOURCE+ADAPTER | `clipping.ts:58,182-183,342`; `media-composition.ts:41` |
| **Whisper.cpp / Transkription** | `C` `src/transcription.ts` | gleich | `src/transcription.ts` — `transcribeAndHighlight` spawnt lokalen `whisper`-CLI (`WHISPER_BIN`, Default `whisper`), nur produzierte SRT-Datei wird zurückgegeben | keine (System-Binary + Modell-Datei extern) | SOURCE+ADAPTER (**fail-closed** bei fehlendem Binary/Modell) | `transcription.ts:4,192,297`; `scripts/verify-media-runtime.ts:18-21` |
| **Remotion — Backend-Render** | HEAD `—`; WT `U` `src/remotion-render.ts` **abweichend/älter als 905** (WT ohne sha256-/Kill-Switch-TX-`registerDerivedMedia`-Logik), `U` `src/remotion-templates.ts` (WT==905), `U` `remotion-adapters.ts` (nur WT), `U` Routen in `index.ts` (`/api/remotion/*`) | committed: `remotion-render.ts`, `remotion-templates.ts`, `render-pipeline-contracts.ts`; `engine.ts` dispatched `REMOTION_RENDER` | `src/remotion-render.ts` — `enqueueRemotionRender/runRemotionRender/executeRemotionRenderJob`, Allowlist `project:'my-video'`, spawn `my-video/node_modules/@remotion/cli/remotion-cli.js`, `REMOTION_BROWSER_EXECUTABLE‖/usr/bin/chromium` | **Root: keine.** Nur `my-video/package.json` (WT-only): `remotion/@remotion/cli 4.0.549`, `react 19.3.1` | SOURCE+ADAPTER, **kanonisch nicht-self-contained** (s. Top-Befund 3) | Hash-Vergleich WT≠905 (render), WT==905 (templates); `git diff HEAD..905` `A src/remotion-*` |
| **Remotion — Projekt `my-video/`** | `U` komplettes Projekt: `src/` (22 Templates inkl. `BookTrailer.tsx`), `remotion.config.ts`, `render-poc.mjs`, `node_modules/` lokal vorhanden | **fehlt** (nicht im 905-Tree) | `my-video/src/index.ts` — `registerRoot(RemotionRoot)` | s. o. (4.0.549) | WT: SOURCE+ADAPTER · kanon: NO_SOURCE | `ls my-video/`; `git ls-tree 905 my-video` = leer |
| **Remotion — Studio-UI** | `U` `public/studio/remotion/index.html`; WT-Route `/studio/remotion` in `index.ts` | fehlt (`public/studio/` nicht im Tree) | statisches HTML (Template-Auswahl/Props), kein TS-Adapter | — | WT: SOURCE_ONLY · kanon: NO_SOURCE | `ls public/studio/remotion/`; Status `?? public/studio/` |
| **HyperFrames** | `—` (kein `src/hyperframes-*`, kein `contracts/`, kein `docs/security/hyperframes/`) | committed: 8× `src/hyperframes-{contract,render,runtime,sandbox,manifest,ffprobe,freeonly-guard,resource-governance}.ts`, `contracts/hyperframes/v1/*.schema.json` (13), `scripts/{generate-hf-contract-schemas.ts,hf-benchmark.mjs}`, `JobType HYPERFRAMES_RENDER`, 7 Tests | `src/hyperframes-runtime.ts` — `runHyperframesRender` spawnt Binary `hyperframes` (via `hyperframes-contract.ts: buildHyperframesCommand`, cmd=`hyperframes`) in `bwrap`+`prlimit`-Sandbox, **fail-closed** ohne SHA-Manifest/ffprobe-Gate | **keine** (weder Tree); externes Binary + `docs/security/hyperframes/runtime-manifest.local-crostini.json` gepinnt | Haupt: NO_SOURCE · kanon: SOURCE+ADAPTER (extern-binär-abhängig) | `git ls-tree 905 src/hyperframes-*`; `hyperframes-runtime.ts: requiredManifestBinaries=[hyperframes,ffmpeg,ffprobe,chromium,bwrap,prlimit,node]` |

### 3.3 Provider-/Studio-Adapter

| Tool | Quellcode Haupt-WT | Quellcode kanonisch 905235e | Adapter? | Dependency deklariert? | Kategorie | Evidence |
|---|---|---|---|---|---|---|
| **Agnes** | HEAD `—`; WT `U` `src/agnes-video-service.ts` + `src/agnes-media.ts` (beide **WT==905 byte-identisch**), Routen `/api/studio/agnes/*` in WT-`index.ts` (` M`) | committed: beide o. g. **plus** `src/video/agnes.ts` (zweiter Adapter, WT fehlt), `skills/agnes-video/SKILL.md`, Migration `agnes_studio_foundation` + `agnes_studio_rls`, Routen `/api/studio/agnes/*` inkl. projects/import | `agnes-video-service.ts` — `AgnesVideoService`, `createAgnesVideoServiceFromEnv` (env-gated, `AGNES_NOT_CONFIGURED` 503); **parallel** `video/agnes.ts` — `submitAgnesClip/agnesTask`, `AGNES_FREE_MODEL='agnes-video-2.5-flash'`, `AGNES_ENABLED==='true'` + `AGNES_WORKER_URL`, sonst `AGNES_DISABLED`, `liveVerified:false` | keine (externer Python-Service `../agnes-video-generator`, nicht im Tree) | SOURCE+ADAPTER (**STUB/fail-closed** ohne Env/Worker; kanonisch 2 Adapter-Generationen) | Hash WT==905 (service/media); `git show 905:src/video/agnes.ts:1-13` |
| **ClipForge** | HEAD `—` (nur `clipping/subtitles` committed); WT `U` `src/video/clipforge-adapter.ts` (178 Z.) + `provider-router.ts` (94 Z.), in WT-`index.ts` breit verdrahtet (51 Treffer, Proxy-Allowlisten, `/studio/clipforge`) | committed **andere Generation**: `src/video/clipforge.ts` (31 Z., nur `clipforgeStatus/probeClipforge` Health-Probe gegen `ugc-clipforge.onrender.com/healthz`, `productionEnabled:false`) + `clipforge-{policy,draft,approval}.ts`; **0 Treffer in kanonischem `index.ts`** | WT: `ClipforgeAdapter` — `health/listProjects/getProject/createProject/listVoices/previewVariantMatrix/proxyGet/proxyPost`, Basis `http://127.0.0.1:3000`. Kanon: `assertClipforgePolicy/createClipforgeDraft/assertClipforgeJobApproval` (DB-/Policy-Seite, kein HTTP-Adapter) | keine | beide SOURCE+ADAPTER, **inkompatible Oberflächen** (W-1) | `wc -l` 178 vs. 31; `grep -ci clipforge 905:src/index.ts` = 0 |
| **Ollama / Free-Models** | `C` `src/ollama.ts`, `C` `scripts/free-models.json`; `src/ai/*` committed | gleich (`ollama.ts` nicht im HEAD..905-Diff) | `src/ollama.ts` — `ollamaChat` (dünner Wrapper → `src/ai/gateway.ts: defaultProvider()`), **fail-closed** `OLLAMA_NOT_CONFIGURED` bei nicht-freiem Modell/fehlender Config | keine (HTTP via Gateway); `free-models.json`: 10 `opencode/*-free`-Modelle, `verifiedAt 2026-11-24` | SOURCE+ADAPTER (**fail-closed**) | `ollama.ts:1-31`; `scripts/free-models.json` |
| **Integrations-Provider (yaps/klap/opusclip/clippingmini)** | `C` `src/integrations.ts` | gleich | `src/integrations.ts` — `PROVIDERS[]`, `providerStatus/resolveIntegrationStatus` → nur `NOT_CONFIGURED‖CREDENTIALS_ONLY` (**STUB-Statusmodell**, kein Live-Call) | keine | SOURCE_ONLY (Status-Stub) | `integrations.ts: ProviderInfo[]` |
| **Chat-Provider** | `C` `src/chat-providers.ts` (WT == HEAD) | abweichend (kanon. WT dirty `chat-providers.ts`; committed ` M`? — im HEAD..905-Diff nicht als `src/chat-providers.ts` geführt ⇒ committed gleich, WT-Divergenz nur kanon-WT) | `chat-providers.ts` — `sendProviderChat`, `CHAT_PROVIDERS` | keine eigene (Gateway) | SOURCE+ADAPTER | `grep export chat-providers.ts`; Kanon-WT-Status ` M src/chat-providers.ts` |

### 3.4 Browser / E2E / Python / Ops

| Tool | Quellcode Haupt-WT | Quellcode kanonisch 905235e | Adapter? | Dependency deklariert? | Kategorie | Evidence |
|---|---|---|---|---|---|---|
| **Browser-Gateway** (Begriff „agent-browser": **kein eigenes Tool im Repo** — nur UI-Label `phase-g-frontend-acceptance.mjs:29` + `.mece/ugc-agent-browser/`-Notizen) | `C` `src/browser-gateway.ts`, WT ` M` (+37 Zeilen ggü. HEAD) | abweichend: committed S04-01-Stand (Actor-Binding, SSRF-Request-Time, STOP-Mid-flight-Abort; +`assertSafeRuntimeUrl/resolveBrowserActorFromBody/getBrowserGateway`); WT≠905 | `src/browser-gateway.ts` — `BrowserGateway`, `createBrowserRuntimeFromEnv`, `HttpBrowserRuntimeAdapter`; Default `UnavailableRuntimeAdapter` (**fail-closed**) | keine im Root (Runtime extern via CDP-Host) | SOURCE+ADAPTER | `git diff HEAD..905 src/browser-gateway.ts 380±`; Exports WT vs. 905 verglichen |
| **Browser-Runtime-Host (CDP)** | `C` `browser-runtime-host/{server,cdp-server}.mjs` | abweichend (` M` HEAD..905) | `browser-runtime-host/server.mjs` — HTTP/CDP-Host für o. g. Gateway | `browser-runtime-host/package.json`: `playwright ^1.65.1` (eigenes Paket, `postinstall: npx playwright install chromium`) | SOURCE+ADAPTER | `ls-tree` beider Trees; `cat browser-runtime-host/package.json` |
| **Playwright (E2E)** | `C` `playwright.config.ts` (WT ` M`), `C` `tests/e2e/{api-integrations,mece}.spec.ts`; WT `U` `tests/e2e/ugc-smoke.spec.ts` | committed gleich (2 Specs); `ugc-smoke.spec.ts` fehlt | `playwright.config.ts` — Import-Hack `./browser-runtime-host/node_modules/playwright/test.mjs` („Playwright has no declaration at this relative path") | **Root: keine** (bewusst extern); s. o. Host-Paket | SOURCE+ADAPTER | `playwright.config.ts:1-5`; Status `?? tests/e2e/ugc-smoke.spec.ts` |
| **Python-Skripte** | `scripts/*.py`: **keine** (beide Trees). WT `U` `agent-harness/` (Python-CLI-Anything: `setup.py`, `cli_anything/ugcos/…`) | fehlt (kein `agent-harness/`, keine `.py` im Tree) | WT: `agent-harness/setup.py` — `cli-anything-ugcos`-Entry-Point (`click>=8.0.0`, `python>=3.10`) | WT-only: `click>=8.0.0` (setup.py) | Haupt-WT: SOURCE+ADAPTER (U) · kanon: NO_SOURCE | `git ls-tree HEAD/905 \| grep '\.py$'` = leer; `find . -name '*.py'` (3 Ebenen) nur `./agent-harness/setup.py` |
| **Pilots (`pilots/api-anything`)** | `C` `pilots/api-anything/{server,smoke}.mjs` (WT `smoke.mjs M`) | gleich committed | `pilots/api-anything/server.mjs` — MCP-/API-Anything-Pilotserver | `pilots/api-anything/package.json`: `api-anything 0.4.0`, `@modelcontextprotocol/sdk 1.32.2`, `undici 7.30.2`, `zod 4.6.7` | SOURCE+ADAPTER (Pilot) | `ls pilots/`; Package.json |
| **Shell-Skripte / Controller-CLI** | `C` `scripts/*.sh` (8), `scripts/master-execution-controller.mjs` u. a. | gleich (zzgl. 4 neue `scripts/*` in 905: `db-bootstrap-roles.mjs`, `generate-hf-contract-schemas.ts`, `hf-benchmark.mjs`, `verify-historical-upgrade.mjs`) | `scripts/master-execution-controller.mjs` — State/Claim-CLI; `scripts/services.sh`, `health-monitor.sh` | — (System-Tools) | SOURCE+ADAPTER | `git ls-tree scripts/` beide Trees |
| **GitHub / `gh`** | `C` `.github/workflows/{ci,owner-cockpit-acceptance,phase-j-monitor,phase-j-restore-drill}.yml` | gleich + `A package-02-db-upgrade-fixture.yml` | CI-YAML als Actions-Adapter; **`gh`-CLI: keine Verwendung gefunden** (`grep 'gh (pr\|release\|api)'` in workflows/scripts = leer) | — (GitHub-Plattform) | SOURCE_ONLY (CI) · `gh`: NO_SOURCE | `ls .github/workflows/`; Grep-Ergebnis |
| **Vercel** | `C` `vercel.json` (WT==HEAD): Rewrite `/api/* → ugc-os-backend.onrender.com`, `buildCommand: echo 'Static frontend…'`, `outputDirectory: public` | abweichend: Ziel `ugc-os-staging-backend.onrender.com` + `"git":{"deploymentEnabled":false}` | kein Vercel-Function-Code; nur Rewrite-Config auf **Render**-Backend (**STUB/Fassade**: statisches Frontend) | keine (kein `vercel`-Dep/Script im Root) | SOURCE_ONLY | `git show 905:vercel.json` vs. WT-`vercel.json` |
| **Docker / Compose / Infra** | HEAD/kanon-committed: **kein Dockerfile/Compose** (`ls-tree \| grep -i docker\|compose` = leer in beiden). WT `U` `docker-compose.agnes.yml` (Build-Kontext `../agnes-video-generator` extern) + `U` `infra/aws-render-worker/{README.md,worker-spec.json}` | fehlt (s. links) | Compose nur WT-Entwurf; `infra/` explizit `PREPARED_NOT_PROVISIONED` (keine AWS-Ressourcen/Credentials, „keine Kosten ausgelöst") | — | Haupt-WT: SOURCE_ONLY (Entwurf, **nicht provisioniert**) · kanon: NO_SOURCE | `cat docker-compose.agnes.yml`; `infra/aws-render-worker/worker-spec.json: status/absent[]` |
| **MCP / REA** | `C` `src/mcp-{client,registry,management,agent-policy,child-env,filesystem-sandbox,resource-limits,cgroup-limits}.ts`, `pilots/api-anything/` | gleich (`mcp-client.ts` nicht im Diff) | `src/mcp-client.ts` — `McpStdioClient` (Stdio-Transport, Protokoll `2025-06-18`); Registry-Allowlist `resolveMcpCapability` (**fail-closed** `MCP_CONNECTOR_NOT_ALLOWED/NOT_CONFIGURED`) | `@modelcontextprotocol/sdk 1.32.2` (Root + Pilot) | MCP: SOURCE+ADAPTER · **REA: NO_SOURCE** (kein REA-Code/Config im Repo; nur `.opencode/opencode.json.bak-*`, kein aktives `opencode.json` im Tree — REA ist Runtime-MCP dieses Audits, kein Repo-Adapter) | `grep export mcp-client.ts`; `git ls-tree .opencode` |

### 3.5 Domänen-Subsysteme, Skills, Voice

| Tool/Subsystem | Quellcode Haupt-WT | Quellcode kanonisch 905235e | Adapter? | Dependency deklariert? | Kategorie | Evidence |
|---|---|---|---|---|---|---|
| **Publishing** | `C` `src/publishing.ts` (WT ` M`), `C` `src/publishing-adapters.ts`, `account-publishing-credentials.ts`, `social-account-binding.ts` | abweichend (`publishing.ts M` HEAD..905, kanon. WT ebenfalls ` M`); Exports weitgehend gleich | `src/publishing.ts` — `PUBLISHING_CONTRACTS` (youtube/tiktok/instagram) + `publishing-adapters.ts` Live-Versuch; **STUB-Semantik:** ohne Credentials `NOT_CONFIGURED (503)`, mit Credentials ohne Opt-in `CREDENTIALS_ONLY→ADAPTER_NOT_IMPLEMENTED (501)`, Live nur bei `PUBLISHING_LIVE_ADAPTERS` | keine (OAuth-Env-Credentials extern) | SOURCE+ADAPTER (**bewusst nicht-live/fail-closed**) | `publishing.ts:25-26,426,1218-1219,1420-1427` |
| **Financial Engine** (+Cross-Business/Revenue) | HEAD `—`; WT `U` `financial-engine.ts`, `cross-business-margin.ts`, `revenue-read-model.ts` (alle **WT==905**), `U` `budget-enforcement.ts` (64 Z., WT-only, „simulated/free… never spends real money"), Routen `/api/financial/{report,adjustment,worklog}` in WT-`index.ts` | committed: Engine + Margin + Read-Model, Migrationen `cross_business_revenue/-cost_buckets`, `budget_reservations`, `financial_engine_completion`; Routen inkl. Worklog-STOP-Guard (S04-02) | `src/financial-engine.ts` — `getFinancialReport/recordAdjustment/recordWorkLog`, `Money{KNOWN‖UNKNOWN}` (kein FX-Raten = `UNKNOWN_CURRENCY_NO_FX` fail-closed in WT-Budget-Modul) | keine | SOURCE+ADAPTER (hauptsächlich DB-intern) | Hash WT==905; `git diff HEAD..905 A src/financial-engine.ts` etc. |
| **Affiliate** (Subsystem) | `C` `src/affiliate.ts` (WT==HEAD), `C` `affiliate-webhook.ts` | abweichend: `affiliate.ts M`; kanon. Tests `affiliate-{click-dedupe,conversion-dedupe,reconciliation,improvement-hardening}.test.ts` neu | `src/affiliate.ts` — `summarizeAttribution/summarizePayouts/appendUtm/affiliateCommissionCents` (reine Logik, kein externer Adapter) | keine | SOURCE_ONLY | `grep export affiliate.ts`; Diff-Name-Status HEAD..905 |
| **Creator / Content-Production** (Subsystem) | `C` `src/content-production.ts`, `src/youtube.ts`, `youtube-account-{binding,identity}.ts` | gleich (keine dieser Dateien im HEAD..905-Diff) | `youtube.ts` s. klassifizierte Exports; kein dedizierter externer Creator-Provider-Adapter in `src/` | keine | SOURCE_ONLY | `ls-tree` beide Trees identisch für diese Pfade |
| **KDP** (Subsystem) | kein `src/*kdp*`; nur Kategorie-Flag: `remotion-templates.ts:45` Template `book-trailer (category:'kdp')` (`U`, WT==905) + WT-only `my-video/src/templates/BookTrailer.tsx` | kein `src/*kdp*`; gleiches Template-Flag in committed `remotion-templates.ts`; `my-video/` fehlt ⇒ BookTrailer-Composition kanon. **nicht vorhanden** | — (kein KDP-Adapter/API) | keine | **NO_SOURCE** (nur Template-Kategorie als Etikett) | `grep -i kdp src/` = 1 Treffer (Template) |
| **Skills — Registry/Runtime-Kern** | `C` `src/skill-{registry,runtime,evaluation,versioning,bulk-evaluation}.ts`, `C` `skills/ugc-agent-skills.json` | gleich | `skill-runtime.ts` — Laufzeit-Konsum der Registry | keine | SOURCE+ADAPTER (intern) | `ls-tree skills/` |
| **Skills — WT-Simulated-Lib** (`voice, avatar, translation, compliance, rights-management, cli-anything-*, fullstack-contract-check, master-execution*, …` ~22 Dirs) | `U` sämtlich (`?? skills/<name>/SKILL.md`); davon `voice/avatar/translation/compliance/rights-management` = identisches **16-Zeilen-Template** `status: LOCAL_SIMULATED_ADAPTER`, Output `simulated=true`, Fehler `INVALID_INPUT/PROVIDER_NOT_CONFIGURED/BUDGET_UNKNOWN → fail closed` (**STUB**); `cli-anything-ugcos/SKILL.md` 90 Z. (echte Harness-Beschreibung, Python) ist die Ausnahme | **fehlt komplett** (905 hat nur `skills/agnes-video/` + `skills/hyperframes/` + `ugc-agent-skills.json`) | nur `SKILL.md`-Markdown, kein ausführbarer Adapter-Code (Ausnahme CLI-Anything-Python in `agent-harness/`, WT-only) | — | Haupt-WT: SOURCE_ONLY (**STUBs**) · kanon: NO_SOURCE | `grep -l LOCAL_SIMULATED_ADAPTER skills/*/SKILL.md` = 5+; `wc -l` je 16 |
| **Skills — HyperFrames-Lib** | `—` | committed: `skills/hyperframes/{animation,asset-processing,audio-subtitles,error-diagnosis,quality-check,recovery,render-optimization,storyboard-scene-planning,video-composition}/` + verschachtelt `skills/hyperframes/skills/*` (9), je `SKILL.md`+`manifest.json`, `registry.json`, 3 Schemas | Manifest-/Skill-Beschreibungen (von `hyperframes-*`-Code konsumiert), kein eigener Code | — | kanon: SOURCE_ONLY · Haupt: NO_SOURCE | `git ls-tree 905 skills/hyperframes/` |
| **Skills — Agnes** | `—` (kein `skills/agnes-video/`) | committed `skills/agnes-video/SKILL.md` („Use the internal Agnes adapter only after owner approval… do not submit live jobs" bis Ownership/Worker-Enforcement) | Markdown-Anweisung, kein Code | — | kanon: SOURCE_ONLY (Anweisungs-Stub) · Haupt: NO_SOURCE | `git show 905:skills/agnes-video/SKILL.md` |
| **Voice / Avatar / TTS** | **kein lokaler Engine-Code in `src/`/`lib/`** (`grep tts/avatar` = nur ClipForge-Proxy-Pfad + TikTok-`avatar_url`-Feldname). WT: `U` `skills/{voice,avatar}/SKILL.md` (Simulated-Stubs), `U` `clipforge-adapter.ts: listVoices()→GET /api/tts/free`, WT-`index.ts` Allowlist-Regex `/^\/api\/tts\/free$/` (Proxy, keine lokale TTS) | **fehlt vollständig** (kein Adapter, keine Skills, kein TTS-Pfad) | — lokal; externer ClipForge-Proxy nur WT | keine | **NO_SOURCE** (lokal) — Aussage „Voice/Avatar vorhanden" wäre falsch; vorhanden sind nur Simulated-Skill-Etiketten + ein externer Proxy-Pfad | `grep -rn -i 'tts\|voice.clone\|elevenlabs' src/lib` |

### 3.6 Inventar-Evidenz (kein Tool, aber auftragsbezogen geprüft)

- `docs/integrations/` (`AGNES_/REMOTION_COMPLETION_REPORT.md`, `remotion-mission-import.json`):
  WT-only `??`, kanon. HEAD fehlt. Die Berichte selbst markieren Remotion als
  *„PARTIAL / NOT COMPLETE (no fake PASS)"* und Agnes-Live-Generierung als *BLOCKED*
  (kein autorisierter Free-Provider) — deckt sich mit der Adapter-Lage oben.
- `docs/completion/PROVIDER_INVENTORY_20261213.json`: **vorhanden, aber `??` untracked**
  im Haupt-WT, in 905 **nicht enthalten** (905 hat nur die 7 committed `docs/completion/*`-Altdateien).
  Inhaltlich: Provider `youtube_google`, `tiktok`, `instagram_meta`, `ollama_cloud` … mit
  `status:"NOT_CONFIGURED"`, `credentialsPresent:false`, `externallyVerified:false` — also
  Inventar-Evidenz für *nicht* konfigurierte Provider, kein funktionsfähiger Adapter.
- `scripts/free-models.json`: `C` in beiden Trees, identisch (s. Ollama-Zeile).

## 4. Dependencies — deklariert vs. real vorhanden

Root-`package.json` (committed, beide Trees identisch in Deps):
`@modelcontextprotocol/sdk 1.32.2`, `@fastify/cors ^11.3.1`, `@fastify/helmet ^13.2.0`,
`@fastify/rate-limit ^11.2.1`, `@prisma/{adapter-pg,client} ^7.10.1`, `prisma ^7.10.1`,
`fastify ^5.0.0`, `bcryptjs ^3.0.3`, `dotenv ^16.4.5`, `jose ^6.2.13`, `undici ^7.30.2`,
`zod ^4.6.7`; dev: `typescript ^5.6.0`, `tsx ^4.19.0`, `vitest ^5.0.5`, `eslint ^9.0.0`, `vite ^8.3.5`.

**Nicht im Root deklariert, aber codeabhängig:**

| Abhängigkeit | Genutzt von | Deklariert in | Fehlt in |
|---|---|---|---|
| `remotion 4.0.549` (+`@remotion/cli`) | `remotion-render.ts` (spawn), `my-video/` | nur `my-video/package.json` (WT-only) | Root (beide), 905-Tree (ganz) |
| `hyperframes`-Binary | `hyperframes-render/runtime` (kanon) | nirgends (`runtime-manifest.local-crostini.json` pinnt extern) | Root (beide) |
| `playwright ^1.65.1` | `playwright.config.ts`, `browser-runtime-host` | `browser-runtime-host/package.json` | Root (beide) |
| `ffmpeg/ffprobe/whisper/bwrap/prlimit/chromium` | Medien-/HyperFrames-/Remotion-Pfade | nirgends (System-Binaries, Env-Pfade) | Root (beide) |
| `click>=8.0.0` (Python) | `agent-harness/` | `agent-harness/setup.py` (WT-only) | 905-Tree (ganz) |
| `api-anything 0.4.0` | `pilots/api-anything` | `pilots/api-anything/package.json` | Root (beide, isoliert im Pilot — ok) |

Script-Differenz committed (klein, aber belegbar): 905 trägt `contracts:hyperframes:generate`
und **nicht** `verify:c01-c18`/`verify:role-matrix`/`verify:responsive`/`runner` aus
Haupt-HEAD — beide **WTs** haben diese 4 Scripts dirty wieder hinzugefügt. Kein Dep-Unterschied.

## 5. Widersprüche Haupt-WT vs. kanonisch (Kern des Audits)

- **W-1 ClipForge-Doppelwahrheit:** WT = HTTP-Proxy-Adapter (`127.0.0.1:3000`, 178 Z.,
  `index.ts`-verdrahtet, inkl. `provider-router.ts` Agnes↔ClipForge-Auswahl und
  `remotion-adapters.ts`-Bridges — alle WT-only). Kanon = Health-Probe (31 Z.) +
  Policy/Draft/Approval, **nicht** in `index.ts` verdrahtet. Übernahme des einen
  streicht faktisch das andere; beides gleichzeitig ist ohne Vereinheitlichung
  ein Zwei-Adapter-Konflikt am selben Providernamen.
- **W-2 Remotion-Vollständigkeit:** Kanon committed Backend, dem das allowlistete
  Projekt `my-video/` fehlt; Haupt-WT hat `my-video/` (untracked, inkl. License-/
  `node_modules`-Ballast) **und** eine ältere `remotion-render.ts`-Fassung.
  „Kanonisch übernehmen" ohne `my-video/` erzeugt einen toten Renderpfad;
  „`my-video/` übernehmen" ohne kanon. Render-Fassung verliert dessen Härtung
  (sha256-Output-Registrierung, Kill-Switch-TX-Prüfung, `sourceMediaName`-Rights-Erbe).
- **W-3 HyperFrames-Asymmetrie:** Kanon-only funktionsarchitektonisch vollständig
  (Source+Sandbox+Manifest+Contracts+Skills+Tests), aber Binary-extern und
  im Haupt-WT spurlos abwesend. Jede Haupt-Aussage „HyperFrames vorhanden" ist
  ohne explizite 905-Übernahme falsch.
- **W-4 Prisma-Schema-Drift in 3 Richtungen:** Haupt-HEAD (Basis) → 905 (+10 Models:
  `BudgetReservation, CostBucket, FxRate, GenerationJob, MediaReservation,
  RevenueAdjustment, RevenueEvent, VideoProject, VideoScene, WorkLog`; +15 Migrations)
  vs. Haupt-WT-Schema (` M`, +`MediaBufferQuota` gegenüber 905, nur 8 der 15 neuen
  Migrations untracked). WT-Schema ist weder HEAD- noch 905-Stand.
- **W-5 `vercel.json`-Zielhost-Drift:** Haupt=`ugc-os-backend`, kanon=
  `ugc-os-staging-backend` (+`deploymentEnabled:false`). Gleicher Dateiname,
  verschiedene Live-Ziele — Merge braucht explizite Host-Entscheidung.
- **W-6 Agnes-Doppeladapter kanonisch:** `agnes-video-service.ts` (Studio-Routen,
  beide Trees WT/kanon identisch) **und** `src/video/agnes.ts` (Free-Preset-Worker,
  nur kanon). WT kennt nur den ersten. Kanon benennt selbst, dass bis zu
  Ownership-/Worker-Enforcement keine Live-Jobs abgesetzt werden dürfen → beide
  Adapter sind gated, keiner „live verifiziert" (`liveVerified:false`).
- **W-7 Skills-Inkompatibilität:** WT = ~22 uncommitted Markdown-Skills, davon die
  geprüften Domänen-Skills identische 16-Zeilen-Simulated-Stubs (kein Code).
  Kanon = keine davon, stattdessen HyperFrames-Bibliothek + Agnes-Anweisung.
  „Skills vorhanden" (WT) und „Skills committed" (kanon) meinen disjunkte Mengen.
- **W-8 Dirty-Grad des Kanons:** Der als Referenz dienende Kanon-Worktree ist selbst
  zu 183 Einträgen dirty (u. a. `src/hyperframes-render.ts`, `financial-engine.ts`,
  `browser-gateway.ts`, `publishing.ts`, `remotion-render.ts` im WT modifiziert).
  Dieser Audit vergleicht daher strikt **905-committed**, nicht den Kanon-WT.
  Ungeklärte Kanon-WT-Deltas sind ein Restrisiko für jede „kanonisch = fertig"-Aussage.

## 6. Was *nicht* als Befund gewertet wurde

- Umgebungs-Binaries (`ffmpeg`, `whisper`, `hyperframes`, `bwrap`, `chromium` auf dem
  Audit-Host) wurden auftragsgemäß **nicht** geprüft (kein Ausführen). Existenz der
  Adapter-Dateien ist daher eine *Quellcode*-Aussage, keine Laufzeitgarantie.
- `node_modules/`-Präsenz (z. B. `my-video/`, `browser-runtime-host/`) wurde nur als
  WT-Beleg notiert, nicht als committed Evidenz.
- Die `.mece/tool-audit-cell-A-git-worktrees.md` (Zelle A) wurde als Vorgabe-Grundlage
  genutzt (905 = f5025c5+32) und stichprobenartig (`rev-list`/`merge-base`) bestätigt,
  nicht eigenständig auditiert.

## 7. Blocker / offene Punkte (für den Orchestrator)

1. **B-1 (Remotion-Self-Containment):** Entscheidung nötig, ob `my-video/` (untracked,
   `node_modules`-haltig, Root-Dep fehlt) in den kanonischen Bestand überführt wird —
   sonst ist der committed Remotion-Renderpfad in 905 ein nicht ausführbarer Stub.
2. **B-2 (ClipForge-Vereinheitlichung):** WT-Proxy-Adapter vs. kanon. Health/Policy —
   eine Generation muss als führend erklärt werden; parallele Koexistenz widerspricht
   der MECE-Vorgabe (duplikatfreie Architektur).
3. **B-3 (HyperFrames-Binary):** Kein deklariertes Dependency-Artefakt; Verfügbarkeit/
   Pinning des `hyperframes`-Binaries (und `bwrap/prlimit`) im Zielruntime bleibt zu
   belegen (außerhalb Read-only).
4. **B-4 (Kanon-WT-Dirty 183):** Die uncommitted Änderungen im Kanon-Worktree sind
   nicht Gegenstand von 905, können aber Entscheidungen (v. a. `hyperframes-render`,
   `financial-engine`, `publishing`) fachlich überholen. Vor Übernahme: Kanon-WT
   inventarisieren oder verwerfen (nicht: blind mitbewegen).
5. **B-5 (Schema-Drift W-4):** `MediaBufferQuota` (nur Haupt-WT-Schema) vs. 905-Modellmenge
   — Migrationspfad vor jeder Übernahme als Gesamtdelta planen, keine Teil-Migration.
6. Kein Blocker für *diesen* Audit: alle geforderten Tool-Klassen waren per
   `ls-tree/show/grep` belegbar; keine Secrets gelesen oder ausgegeben.

## 8. Evidence-Index (alle lesend erhoben)

- HEADs/Counts: `git rev-parse HEAD` (5e8f8a4) · `git status --porcelain | wc -l` (300)
  · Kanon `905235e`, 183 dirty · `rev-list --count f5025c5..905` = 32 ·
  `merge-base --is-ancestor 905 origin/main` = nein.
- Tree-Vergleiche: `git ls-tree -r HEAD` (724) vs. `905` (908) · `comm -23/-13` ·
  `git diff --name-status HEAD..905` (232 Dateien, +69.186/−351).
- Hash-Gleichheit WT↔905: `git hash-object` vs. `git rev-parse 905:<pfad>` für
  `agnes*`, `financial-engine`, `cross-business-margin`, `revenue-read-model`,
  `remotion-templates`, `media-buffer-*` (gleich) und `remotion-render`,
  `browser-gateway`, `publishing`, `index`, `prisma/schema` (abweichend).
- Adapter-Oberflächen: `grep '^export'` auf `ollama`, `transcription`, `browser-gateway`,
  `publishing(-adapters)`, `media-*`, `video/*`, `mcp-*`, `financial-engine`,
  `remotion-*`, `clipforge-adapter`, `provider-router`, `agnes*`; `git show 905:<pfad>`
  analog für `hyperframes-*`, `clipforge*`, `remotion-render`, `video/agnes`.
- Dep-/Config-Belege: `package.json` (beide committed + WT-Diffs), `my-video/package.json`,
  `browser-runtime-host/package.json`, `pilots/api-anything/package.json`,
  `playwright.config.ts`, `vercel.json` (WT vs. 905), `docker-compose.agnes.yml`,
  `infra/aws-render-worker/*`, `docs/completion/PROVIDER_INVENTORY_20261213.json`,
  `skills/*/SKILL.md` (Stichprobe Template-Identität + `LOCAL_SIMULATED_ADAPTER`-Grep).

---
*Zelle B — Ende. Keine Codeänderung, kein Testlauf, keine Countdown-Buchung in MASTER-State.*

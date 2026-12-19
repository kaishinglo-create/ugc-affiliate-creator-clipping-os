# HF-01 Cell D – Free-only, Kostenfallen, externe Dienste/Konten

- **Task-ID:** HF-01-D
- **Teil-Urteil Cell D:** **PASS-WITH-CONDITIONS (nur lokale Pfade) / BLOCK (Cloud-, Account-, Paid- und Unknown-Cost-Pfade)**
- **UGC-OS-Basis (Worktree-HEAD):** `f5025c57ac068ea0a77720d1382e4be44bf04e7d`
- **Isolierter Audit-Worktree:** `/tmp/opencode/hf01-hyperframes`, Branch `audit/hf-01-hyperframes-security`
- **Geprüfter Upstream-Pin:** `a8f4367677039bba860f8a01b99f10af356b3a24`
- **Read-only-Upstream-Klon:** `/tmp/opencode/hf01-upstream-d` (detached HEAD am Pin, nicht verändert)
- **Audit-Zeitfenster (UTC):** 2026-12-15 (Pin-/Repo-Prüfung begann 2026-12-15T21:14:52Z; Abschluss der statischen Verifikation 2026-12-15T21:41:54Z)
- **Methode:** ausschließlich statische, read-only Analyse am Pin plus Git-/API-Verifikation.
  **Kein** `npm install`, **kein** `npx hyperframes`, **kein** Installieren/Ausführen von
  Upstream-Code, kein Rendering, keine Tests, keine Account-Erstellung, kein Login, kein
  Upload, keine Browser-Steuerung, keine Datenbank, keine externen Live-Aktionen, keine
  kostenpflichtigen Dienste. `gh api`/Clone dienten nur der Pin-Verifikation.
- **Marker:** **[FAKT]** = durch Datei/Zeile am Pin oder Kommandoausgabe belegt.
  **[ANNAHME/INTERPRETATION]** = Einordnung ohne Ausführung. **[OFFEN/BLOCK]** = nicht
  belegbar/wechselnd/extern → fail-closed BLOCK.
- **Abgrenzung:** Lizenz-/Provenienzfragen sind Cell A; Netzwerk-/Filesystem-Härtung
  cross-ref Cell C. Dieses Dokument klassifiziert ausschließlich **Kosten, Accounts,
  Budgetgrenzen und Paid-Fallbacks**.
- **Geheimnisschutz:** Der in Studio/CLI eingebettete öffentliche PostHog-Ingest-Key wird
  hier **nicht ausgedruckt** (redigiert als `<redacted-posthog-key>`). Referenzen nennen nur
  Datei/Zeile.

---

## 0. Klassifikationslegende

| Klasse | Bedeutung | HF-02-Freigabe |
|---|---|---|
| `FREE-LOCAL` | Läuft auf eigener Hardware, kein Account, keine API-/Kredit-/Plan-Abrechnung. Eigene CPU/RAM/Strom/Storage sind keine Fremdkosten. | Nur mit den Bedingungen aus §5/§6 |
| `FREE-LOCAL-CONDITIONAL` | Lokal und ohne Bezahlung, aber mit Nebenwirkung: Telemetrie/Update default aktiv, Erst-Downloads von Modellen/Paketen, Remote-CDN/Font-Fetches zur Compile-/Renderzeit, optionaler Skill-/Registry-Fetch. | Nur mit Opt-outs + Offline-/Mirror-/Pre-Provisionierung |
| `EXTERNAL-FREE` | Externer Dienst ohne Account/Bezahlung (z. B. Openverse/theSVG/GitHub-Avatar/Favicon), aber Live-Netz, Verfügbarkeit, Terms, Rate-Limits und Asset-Lizenz nicht durch Repo garantiert. | Nicht default verdrahten; nur nach separater Freigabe; Kostenrisiko nicht null belegt |
| `ACCOUNT-FREE-EXTERNAL` | Externer Dienst mit (teilweise kostenlosem) Account, Login, Upload oder externer Verarbeitung. | **BLOCK** für HF-02 |
| `PAID` | Explizit abgerechnet: Credits, Abo, API-Balance, Cloud-Infrastruktur-Rechnung. | **BLOCK** für HF-02 |
| `UNKNOWN-COST` | Kosten nicht aus Repo/Pin beweisbar null, serverseitig festgelegt, beta/änderlich oder außerhalb des Repos (App-Binary/externe Anbieter). | **BLOCK** (fail-closed) |

**Kernregel:** Unbekannte Kosten ⇒ **BLOCK**. Website-Marketing/README-Zahlen sind **kein**
Kostenbeweis; maßgeblich sind Code/Doku am Pin. Kosten der lokalen Hardware (CPU, RAM,
Speicher, Strom) werden nicht als „Paid Service“ gewertet, aber Laufzeit-/Offline-Risiken
werden dokumentiert.

---

## 1. Basis, Pin und Befehle mit Exit Codes

### 1.1 Pin- und Basis-Verifikation

| Kommando | Exit Code | Ergebnis / Beleg |
|---|---|---|
| `gh api repos/heygen-com/hyperframes/commits/a8f4367677039bba860f8a01b99f10af356b3a24` | 0 | Commit existiert; Datum `2026-12-15T21:14:52Z`; Pin festgeschrieben in `/tmp/opencode/hf01-cell-d-tmp/pin.txt` |
| `git -C /tmp/opencode/hf01-upstream-d rev-parse HEAD` | 0 | `a8f4367677039bba860f8a01b99f10af356b3a24` |
| `git -C /tmp/opencode/hf01-upstream-d status --short` | 0 | leer (Klon unverändert am Pin) |
| `git -C /tmp/opencode/hf01-hyperframes rev-parse HEAD` | 0 | `f5025c57ac068ea0a77720d1382e4be44bf04e7d` (`worktree_base.txt`) |
| `git -C /tmp/opencode/hf01-hyperframes status --short` | 0 | vor Beginn: `?? docs/audit/` (Artefakte einer anderen Zelle; unangetastet) |
| `date -u +%Y-%m-%dT%H:%M:%SZ` | 0 | `2026-12-15T21:41:54Z` |

### 1.2 Statische Suchbefehle (finale Verifikation)

Alle Läufe im read-only Klon `/tmp/opencode/hf01-upstream-d`; Ausgaben unter
`/tmp/opencode/hf01-cell-d-tmp/`.

| Suchbegriff-/Kommandozweck | Exit Code | Ergebnis | Evidenzdatei |
|---|---|---|---|
| Crash-/Error-Reporting-Vendoren (`grep -RIlE … 'sentry\|datadog\|bugsnag\|rollbar\|newrelic\|crashlytics'` über TS/TSX/JS/MJS/JSON ohne Lockfiles) | 0 | 9 Dateitreffer, davon ausschließlich unbeabsichtigte Substring-Treffer (z. B. `scrollbar`/`--hide-scrollbars` in Fixtures/Tests); Wortgrenzen-Prüfung: 1 Kommentar `Datadog` in `packages/producer/src/services/htmlCompiler.ts:862`, **keine** SDK-Nutzung | `final-crash-vendors.txt`, `final-crash-vendors-refined.txt` |
| Gleiche Vendoren in `package.json` (`grep -RIlE … --include='package.json'`) | 1 | 0 Treffer → keine Sentry/Datadog/Bugsnag/Rollbar/NewRelic/Crashlytics-Abhängigkeit | `final-crash-vendors-deps.txt` |
| Telemetrie/Opt-outs (`HYPERFRAMES_NO_TELEMETRY\|DO_NOT_TRACK\|telemetryEnabled\|posthog\|__HF_CLI_TELEMETRY_DISABLED\|VITE_HYPERFRAMES_NO_TELEMETRY\|hyperframes-studio:telemetryDisabled\|hf-studio-telemetry-opt-out`) | 0 | 248 Treffer | `final-telemetry-optout.txt` |
| Remote-URLs in `packages`/`docs`/`README.md` (`grep -RhoE 'https?://…'`) | 0 | 23.917 Treffer, 498 eindeutige Hosts | `final-remote-urls.txt`, `final-remote-hosts.txt` |
| Monetarisierung/Watermark (`watermark\|checkout.stripe.com\|billing\|credits\|paid\|subscription\|upgrade` in definierten Kosten-/Share-/Plan-Dateien) | 0 | 72 Treffer | `final-monetization.txt` |
| Kostenaussagen in Docs (`billing enabled\|is billed\|billed at\|not included on Free\|Use AWS billing data\|paid step\|Cost \|`) | 0 | 12 Treffer | `final-cost-statements.txt` |
| PostHog-Paketabhängigkeit (`grep -RInE 'posthog' --include='package.json' packages/*/package.json`) | 1 | 0 Treffer; PostHog wird direkt per HTTP/`fetch`/`sendBeacon` angesprochen, kein SDK | `final-posthog-deps.txt` |
| Opt-out-/Update-/Mirror-Variablen in Docs/Code (`HYPERFRAMES_NO_UPDATE_CHECK`, `HYPERFRAMES_NO_AUTO_INSTALL`, `HYPERFRAMES_SKIP_SKILLS`, `HYPERFRAMES_GSAP_BASE_URL`, `HYPERFRAMES_FONT_CACHE_DIR`, `HYPERFRAMES_FONT_SEED_CACHE_DIR`, `HYPERFRAMES_NO_OPTIONAL_INSTALL`) | 0 | Treffer mit Zeilenrefs in `docs/packages/cli.mdx`, `packages/studio-server/src/routes/preview.ts`, `packages/producer/src/services/htmlCompiler.ts` | im Dokument zitiert |
| Gezielte `sed`/`grep -n`-Leseoperationen auf Quell-/Doku-Dateien | jeweils 0 | Zeilenbelege in §2 | im Dokument zitiert |
| Ursprüngliche Suchläufe (Vorlauf) | Telemetrie 0 (123 Zeilen), Remote-Hosts 0 (379 Zeilen), Monetarisierung 0 (41), Kostenaussagen 0 (10), Crash-Vendoren 1 (0 Treffer) | gleiche Semantik, engere Muster | `telemetry_and_optouts.txt`, `remote_hosts.txt`, `monetization_hints.txt`, `cost_statements.txt`, `crash_vendors.txt` |

### 1.3 Suchbegriffe (Semantik)

- **Kosten/Abrechnung:** `billed`, `billing`, `credits`, `subscription`, `plan`, `paid`,
  `upgrade`, `pricing`, `Stripe`, `checkout.stripe.com`, `credit-limit`, `usage/quota`, `balance`.
- **Accounts/Upload:** `auth login`, `sign in`, `HEYGEN_API_KEY`, `upload`, `share`, `publish`,
  `claim token`, `file-issue`, `mcp.heygen.com`.
- **Telemetrie/Opt-out:** `posthog`, `telemetryEnabled`, `HYPERFRAMES_NO_TELEMETRY`,
  `DO_NOT_TRACK`, `hyperframes-studio:telemetryDisabled`, `hf-studio-telemetry-opt-out`,
  `VITE_HYPERFRAMES_NO_TELEMETRY`, `__HF_CLI_TELEMETRY_DISABLED`, `telemetry disable/enable/status`.
- **Update-/Netzwerk-Nebenwirkungen:** `registry.npmjs.org`, `raw.githubusercontent.com`,
  `cdn.jsdelivr.net`, `fonts.googleapis.com`, `static.heygen.ai`, `PRODUCER_RESTRICT_PAGE_NETWORK`,
  `HYPERFRAMES_NO_UPDATE_CHECK`, `HYPERFRAMES_NO_AUTO_INSTALL`, `HYPERFRAMES_SKIP_SKILLS`,
  `HYPERFRAMES_GSAP_BASE_URL`, `HYPERFRAMES_FONT_CACHE_DIR`, `HYPERFRAMES_FONT_SEED_CACHE_DIR`,
  `HYPERFRAMES_NO_OPTIONAL_INSTALL`.
- **Externe Infrastruktur:** `AWS`, `Lambda`, `Step Functions`, `Google Cloud`, `billing enabled`,
  `Vercel Sandbox`, `Cloudflare Containers`, `Workers Paid`, `Modal`, `MCP`.
- **Paid Media/Audio:** `HeyGen`, `ElevenLabs`, `Gemini`, `OpenRouter`, `codex`, `Avatar 6`,
  `3000 credits`, `/v3/audio/stems`, `/v3/audio/analysis`, `quality best`.
- **Crash-Vendoren:** `sentry`, `datadog`, `bugsnag`, `rollbar`, `newrelic`, `crashlytics`.
- **Watermark:** `watermark`, `enable_watermark`, `renderProvenance`.

---

## 2. Evidenz am Pin (Datei/Zeile)

### 2.1 Lokaler Free-/Accountless-Kern [FAKT]

| Thema | Evidenz am Pin |
|---|---|
| Rahmen/CLI/Skills Apache-2.0; lokales Rendern kostenlos & ohne Account; HeyGen-hosted Features über eigene Accounts | `docs/faq.mdx:11-25` (insb. `L11-17`), `docs/faq.mdx:62-68` |
| Lokal ohne Account; Sign-in nur für HeyGen-Voice/Music, Managed Cloud, Hosted MCP, Review-Link | `docs/guides/authentication.mdx:6-11`, `:46-47` |
| Render, Preview, Kokoro-Voices, On-Device-Background-Removal, gebündelte SFX lokal kostenlos; Studio-App „free with a free HeyGen account“; HeyGen-Voices/Avatars/Clips = HeyGen-Credits | `docs/guides/free-agents.mdx:44-50` |
| `preview` = lokaler Preview-Server mit eingebettetem Studio-Bundle (npx), kein Account; Preview-Host-Allowlist | `docs/packages/cli.mdx:1169-1250` |
| Lokale Studio-Export-Queue im Browser-Editor | `docs/studio/export.mdx:1-40` |
| `tts` = lokales Kokoro-82M, kein API-Key, nichts verlässt die Maschine | `docs/packages/cli.mdx:625-664` |
| `transcribe` = lokal (Parakeet/whisper.cpp), Modelle separat zu installieren | `docs/packages/cli.mdx:538-594` |
| `audio` default/`fast` und `--layer` = lokal, keine Credential-Nutzung; nur `--quality best` lädt hoch | `docs/packages/cli.mdx:883-1030`, `:1030-1134` |
| `media-use`: Openverse/theSVG/GitHub/Favicons/local generators kostenlos; HeyGen-Quellen extern/account-/billing-abhängig; `--local-only`/`--provider kokoro` bleiben frei | `docs/packages/cli.mdx:774-883` (insb. `:861-880`) |
| `media-use` lokale Voice free/private default; HeyGen TTS kostet Wallet-Credits | `packages/cli/src/media-use/lib/tts-local-provider.mjs:10-16` |
| `remove-background` = lokales u2net (Apache-2.0, ~168 MB ONNX), Erst-Download + optionaler `onnxruntime-node`-Install; `HYPERFRAMES_NO_OPTIONAL_INSTALL=1` verhindert Installationen | `docs/packages/cli.mdx:664-727` (insb. `:700-717`) |
| `templates list` offline/ohne Sign-in; `templates pull` = Pro-Account (Pull kostet 0 Credits) | `docs/packages/cli.mdx:3080-3108` |

### 2.2 Cloud-Render, Billing, Credits, Stripe [FAKT]

| Thema | Evidenz am Pin |
|---|---|
| Cloud-Render braucht Sign-in; Projekt-Upload, 200 MB Cap, `--dry-run`; **4K wird mit 1.5× abgerechnet** | `docs/deploy/cloud.mdx:1-75` (insb. `:7-17`, `:55-59`) |
| Cloud-Render-Fluss: ZIP → `POST /v3/assets/direct-uploads` → S3-PUT → `/complete` → `POST /v3/hyperframes/renders` → Poll → signed `video_url` | `packages/cli/src/commands/cloud/render.ts:1-28` |
| Cloud-Client-Endpunkte u. a. `/v3/hyperframes/renders`, `/v3/assets/*`, `/v3/images`, `/v3/videos`, `/v3/voices/speech`, `/v3/audio/music`, `/v3/background-removals` | `packages/cli/src/cloud/_gen/client.ts` (Endpunkte) |
| Cloud-Auth nutzt gespeicherte Credentials/OAuth-Refresh | `packages/cli/src/cloud/auth.ts:1-45` |
| `cloud` Subcommands `render/list/get/delete`, Credential aus `auth login`, API-Base default `https://api.heygen.com` | `packages/cli/src/commands/cloud.ts:35-65` |
| `billing` öffnet hyperframes.studio Plans/Credits/Manage-Seiten; Add-on-Credits separat | `docs/packages/cli.mdx:3052-3079` |
| Billing-API `/v1/payment/hyperframes/subscription` liest Plan/Credits; `/plans` liest Pro-Preis/Add-on (Cents); Checkout nur über `https://checkout.stripe.com` | `packages/cli/src/heygen/plan.ts:43-68`, `:145-220` (Stripe-Check `:209-216`), Checkout-Route `:285-300` |
| `billing` Command | `packages/cli/src/commands/billing.ts:40-120` |
| Claude-Design-Pfad: Import/Enhance free; **Render ist der bezahlte Schritt**: Free 3 Renders/Monat, Paid 20 Credits pro gerenderte Minute | `docs/guides/claude-design-send-to-hyperframes.md:32-34` |
| Studio-App-Export: „This Mac“ unlimited/free auf jedem Plan; Cloud nicht in Free enthalten; Pro unlimited Cloud; API-Key-Abrechnung pro Minute, 4K ca. 2×; Projekt wird zu HeyGen hochgeladen | `docs/studio-app/export.mdx:22-40` |
| README-Marketingzahlen (z. B. Credits/Preis) sind **kein** Abrechnungsbeweis und werden hier nicht als Freigabe gewertet | `README.md` (Marketing, cross-ref) |

### 2.3 Studio-App vs. Browser-Editor, Share/Publish/Feedback [FAKT]

| Thema | Evidenz am Pin |
|---|---|
| Studio-App (Desktop) Download, benötigt **free HeyGen account** Sign-in; App aktualisiert sich selbst | `docs/studio-app/index.mdx:4`, `:14-15`, `:104-112` |
| Studio-App Agent-Kosten: Claude Code „Billed by Anthropic“, Codex „Billed by OpenAI“, Grok „Billed by xAI“, Antigravity „Billed by Google“, Copilot „Billed by GitHub“, OpenCode Free | `docs/studio-app/connect-your-agent.mdx:11-21` |
| Studio-App Reference-Video: Pro-Feature, HeyGen verarbeitet Video, Pro-Credits oder HeyGen-API-Key zahlen | `docs/studio-app/reference-video.mdx:25-30` |
| Studio-App AI-Video-Clips: Preis im Formular, Abbuchung aus HyperFrames-Plan oder HeyGen-API-Credits; „Out of API credits“ | `docs/studio-app/video-clips.mdx:66-73` |
| Lokaler Browser-Studio-Share: Sign-in nötig, rendert und lädt Projekt hoch; Free-Workspace 5 Shared Projects; editiertes Quellprojekt nur mit `--include-source`/Pro | `docs/guides/export-and-share.mdx:185-230` |
| `share` CLI: Sign-in Voraussetzung, API-Keys können keine Review-Projekte besitzen; Video-Upload; Free 5 Projekte; Team/Invite nur Paid; Source nur Pro; `--update` lädt hoch | `docs/packages/cli.mdx:3772-3845`; `docs/reference/share-status.mdx:24-26` |
| Free-Plan-Block für Team/Invite im Studio-Share-UI inkl. Upgrade-Hinweis | `packages/studio/src/components/share/ShareAudience.tsx:65`, `:84-120`; `packages/studio/src/components/share/QuickShareControls.tsx:175-220` |
| Local-Share-Bridge arbeitet über `/api/share/*` und Loopback-Studio; Credentials bleiben im CLI-Prozess | `packages/studio-server/src/localShare.ts:1-80`; `packages/studio/src/components/share/localShareClient.ts:85-110`, `:225-250` |
| `publish` ist deprecated für neue Projekte; zippt und lädt zum `hyperframes.studio`-URL; **auch signed-out** möglich (Claim-Token); `--update`/`--space` brauchen Sign-in | `docs/packages/cli.mdx:1295-1347`; `packages/cli/src/commands/publish.ts:1-120` |
| `feedback --file-issue`: lädt minimales Repro **öffentlich** hoch und öffnet GitHub-Issue-Entwurf; Telemetrie aus ⇒ Feedback wird nicht gesendet (sauberer Exit) | `docs/packages/cli.mdx:2820-2855`; `packages/cli/src/commands/feedback.ts:100-200` |
| Feedback/Telemetrie: pseudonym bis Sign-in, danach Account-Verknüpfung | `docs/packages/cli.mdx:2820-2905` |

### 2.4 Paid Media/Audio/Media-Use/Provider [FAKT]

| Thema | Evidenz am Pin |
|---|---|
| Free lokal (Kokoro, gebündelte SFX/Openverse, lokale Transkription) vs. HeyGen (Voices/Cloning, 10.000-Track-Katalog, Studio-App-Transkription) | `docs/guides/voice-and-audio.mdx:34-50` |
| `media-use resolve` Doku: „Signed in, a voice is HeyGen speech and an `--avatar-id` video is Avatar 6 (**3000 credits a minute**) … `--provider kokoro` or `--local-only` stays free“; `charged_credits` in Provenance | `packages/cli/src/commands/media-use.ts:113-147`; `packages/cli/src/media-use/resolve.mjs:150-180` |
| HeyGen-Quellen laufen über separates `heygen`-Executable; Server entscheidet Eligibility und Charges; API-Key = API-Key-Billing; `codex`-Image-Fallback nutzt ChatGPT-Subscription; Openverse/theSVG/GitHub/Favicons/local generators kostenlos | `docs/packages/cli.mdx:861-880` |
| Provider-Reihenfolge: Voice HeyGen→ElevenLabs→Kokoro; Music HeyGen→Lyria→MusicGen; SFX HeyGen→bundled; Capture-Descriptions OpenRouter→Gemini | `docs/guides/authentication.mdx:69-90` |
| `audio --quality best`: Upload zu HeyGen `/v3/audio/stems` (192 kb/s MP3) und `/v3/audio/analysis` (16 kHz WAV), „may bill your account“; default `local`/`fast` verlassen Maschine nicht; Credential-neutrale Single-Layer-Reads | `docs/packages/cli.mdx:883-1030` (insb. `:1018-1134`); `docs/packages/cli.mdx:1038-1085` |
| `capture` braucht direktes Internet/proxy, lädt Website-Assets; optionale AI-Bildbeschreibung über OpenRouter/Gemini-Keys (`--skip-vision` deaktiviert) | `docs/packages/cli.mdx:365-545` (insb. `:383-447`, `:495-520`) |
| `usage` liest Claude-Code/Codex/Grok-Subscription-Login und ruft deren Usage-Endpoint (kein Telemetrie, kein Update-Check; Status kann unknown sein) | `docs/packages/cli.mdx:3002-3050` |
| `figma` nutzt Figma REST API | `docs/packages/cli.mdx:3080-3108` |
| `events` = Telemetrie-Beacon | `docs/packages/cli.mdx:3080-3108` |

### 2.5 Externe Infrastruktur / Hosted / Templates [FAKT]

| Thema | Evidenz am Pin |
|---|---|
| AWS Lambda: AWS-Credentials + SAM CLI; Handler-ZIP wird als GitHub-Release-Asset geladen; S3/Step Functions/Lambda; **Kosten = GB-Sekunden + SFN; Schätzung exkludiert S3-Transfer; „Use AWS billing data for actual spend“** | `docs/deploy/aws-lambda.mdx:6-12`, `:43-50`, `:77`, `:134-136`, `:186-201` |
| AWS-Handler setzt `PRODUCER_RESTRICT_PAGE_NETWORK=true` als Default | `packages/aws-lambda/src/handler.ts:365-375` |
| Google Cloud Run: **Google-Cloud-Projekt mit aktiviertem Billing** Voraussetzung; Terraform/Cloud Build; speichert Bucket/Service-URL/Workflow | `docs/deploy/gcp-cloud-run.mdx:22-28`, `:43-47` |
| GCP-Kostenaccounting: explizite USD-Raten, **exkludiert GCS-Storage/Egress**, „not the authoritative total bill“ | `packages/gcp-cloud-run/src/sdk/costAccounting.ts:1-30`, `:47-65` |
| Hosted Templates: Vercel Sandbox/Blob; Cloudflare Container/R2 mit **Workers Paid Plan**; Modal Function/Volume; optionaler OpenRouter-Credential; vor öffentlichem Endpoint Auth/Cost-Controls ergänzen | `docs/guides/deploy.mdx:17-21`, `:48-53`, `:92-97` |
| Hosted MCP: **Beta**, Availability/Credits/Plan können sich ändern; Produktion `https://mcp.heygen.com/mcp/hyperframes/`; HeyGen-Account nötig; ChatGPT Business/Enterprise/Edu; Hosted Output, Billing kann sich unabhängig ändern | `docs/guides/mcp.mdx:12-15`, `:44-50`, `:72`, `:136-149` |
| Hosted Connector in FAQ beworben; verliert lokalen Projektordner/Studio | `docs/faq.mdx:42-47` |

### 2.6 Telemetrie, Update, Registry, CDN/Fonts, Netzwerk [FAKT]

| Thema | Evidenz am Pin |
|---|---|
| CLI-Telemetrie PostHog-Host `https://us.i.posthog.com`; öffentlicher Write-Only-Key eingebettet (hier redigiert) | `packages/cli/src/telemetry/transport.ts:13`; Key-Modul `packages/cli/src/telemetry/posthogKey.ts` (nicht ausgeben) |
| CLI-Telemetrie **default an**: `telemetryEnabled: true` | `packages/cli/src/telemetry/config.ts:626` (DEFAULT_CONFIG) |
| First-Run-Disclosure vor Tracking; pseudonyme ID; bei HeyGen-Sign-in werden E-Mail/Username verknüpft | `packages/cli/src/telemetry/client.ts:136-174` |
| Opt-out-Variablen `HYPERFRAMES_NO_TELEMETRY`, `DO_NOT_TRACK` mit Werten `1/true/yes/on` | `packages/cli/src/media-use/lib/telemetry-opt-out.mjs:3-4` |
| `telemetry disable/enable/status`; Status zeigt effektiven Zustand | `packages/cli/src/commands/telemetry.ts:90-165` |
| Telemetrie aus ⇒ auch Canary-Rollouts aus | `docs/packages/cli.mdx:2905-2918` |
| CLI→Studio-Identity: injiziert `window.__HF_CLI_TELEMETRY_DISABLED`, Distinct-ID/Bucket-Seed nur bei erlaubter Telemetrie; Canary-Decisions werden auch bei Telemetrie-aus injiziert | `packages/cli/src/server/telemetryIdentity.ts:1-40`, `:100-140` |
| Studio-Browser-Telemetrie: PostHog-Host `https://us.i.posthog.com` + öffentlicher Key (redigiert) | `packages/studio/src/telemetry/client.ts:15-17`; `packages/studio/src/utils/studioTelemetry.ts:11-12`; `packages/studio/src/telemetry/policy.ts:24` |
| Studio-Policy: erlaubt nur wenn Key konfiguriert, kein Build-Opt-out, nicht `__HF_CLI_TELEMETRY_DISABLED`, nicht Vite-Dev, nicht localStorage-Opt-out, nicht Legacy-Opt-out, nicht DNT=1; fail-closed bei Storage-Fehler | `packages/studio/src/telemetry/policy.ts:30-110` |
| Studio-Opt-out-Keys: `hyperframes-studio:telemetryDisabled` (`=1`), Legacy `hf-studio-telemetry-opt-out` (`=1`); Notice per console.info | `packages/studio/src/telemetry/config.ts:1-20`; `packages/studio/src/telemetry/client.ts:108-120` |
| Update-Check: `https://registry.npmjs.org/hyperframes/<channel>`; deaktiviert bei Dev/CI oder `HYPERFRAMES_NO_UPDATE_CHECK=1` | `packages/cli/src/utils/updateCheck.ts:28`, `:327-340` |
| Auto-Update: zusätzlich `HYPERFRAMES_NO_AUTO_INSTALL=1` / unattended/CI/npx; Guard in `isAutoInstallDisabled` | `packages/cli/src/utils/autoUpdate.ts:1-30`, `:45-65` |
| Skills-Freshness-Check prüft `github.com`; `HYPERFRAMES_SKIP_SKILLS=1` | `packages/cli/src/utils/skillsUpdateCheck.ts:35-55`, `:120-140` |
| CLI-Wiring: Telemetrie für fast alle Befehle (außer telemetry/events/usage/unknown), Update-/Skills-/Background-Checks für viele Befehle | `packages/cli/src/cli.ts:289-365` |
| Registry default `https://raw.githubusercontent.com/heygen-com/hyperframes/main/registry`; Asset-URLs nur HTTPS | `packages/cli/src/registry/remote.ts:36`, `:277-300` |
| `init` installiert standardmäßig fehlende Core-Skills von GitHub (außer `--skip-skills` / `HYPERFRAMES_SKIP_SKILLS=1`) | `docs/packages/cli.mdx:288-291`, `:271`; Code `packages/cli/src/commands/init.ts` (Skill-Install-Pfad) |
| `init --tailwind` nutzt jsDelivr `@tailwindcss/browser@4.2.4` | `packages/cli/src/commands/init.ts:110-112`, `:500-530` |
| Default-Templates laden GSAP von jsDelivr | `packages/cli/src/templates/blank/index.html:6`; `packages/cli/src/templates/from-file/index.html:6` |
| Core GSAP-CDN-Default `https://cdn.jsdelivr.net/npm`; Mirror via `HYPERFRAMES_GSAP_BASE_URL` | `packages/core/src/gsapCdn.ts:1-8`; `packages/producer/src/services/htmlCompiler.ts:1693-1723`, `:2677-2683`; `docs/packages/cli.mdx:1230-1250` |
| Google-Fonts-CSS-Fetch `https://fonts.googleapis.com/css2?family=…`; Cache-Override `HYPERFRAMES_FONT_CACHE_DIR`, Seed-Cache `HYPERFRAMES_FONT_SEED_CACHE_DIR` | `packages/core/src/fonts/deterministicFonts.ts:1283-1284`, `:1341-1345`, `:1948-1965` |
| Compile lädt Remote-Scripts/CSS/Backgrounds/Fonts mit Limits (u. a. 16 MiB Script, 32 Fetches, 60s Deadline, max 1000 Remote-Media) | `packages/producer/src/services/htmlCompiler.ts:745`, `:1691`, `:1759`, `:1777-1782`, `:2175-2228` |
| Render-Netzwerkrestriktion default **aus** (`PRODUCER_RESTRICT_PAGE_NETWORK` leer/aus = frei); `true/1/yes/on` einschränkend | `packages/engine/src/config.ts:1077-1090` |
| Claude-Design-Doku bestätigt: Runtime/GSAP/Shader werden zur Renderzeit vom jsDelivr CDN geladen („by design“) | `docs/guides/claude-design-send-to-hyperframes.md:48`, `:91` |
| Studio-Desktop-Card-Assets von `https://static.heygen.ai/...` | `packages/studio/src/components/desktop-card/cardMedia.ts:1-15` |
| Keine Crash-Reporting-SDKs (Sentry/Datadog/Bugsnag/Rollbar/NewRelic/Crashlytics) gefunden; einziger „Datadog“-Treffer ist ein Kommentar | `packages/producer/src/services/htmlCompiler.ts:862`; Grep-Ergebnisse §1.2 |

### 2.7 Watermark / Monetarisierungs-Hinweise [FAKT]

- Kein sichtbares Wasserzeichen im lokalen Engine-/Render-Code gefunden. Die Doku sagt:
  Container-Metadaten, „not a visible watermark, so no pixel of your video changes“
  (`docs/guides/rendering.mdx:276`), und `renderProvenance.ts` beschreibt „no visible
  watermark burned into the frames“ (`packages/engine/src/utils/renderProvenance.ts:12`).
- `enable_watermark?: boolean` existiert nur in generated Cloud-API-Typen
  (`packages/cli/src/cloud/_gen/types.ts:206`, `:274`, `:322`, `:350`); das ist eine
  Hosted-API-Fläche, kein lokaler Render-Zwang.
- Monetarisierung läuft über Billing/Credits/Pläne/Paid-Features (siehe §2.2–§2.5), nicht
  über ein lokales Wasserzeichen. Für lokale Pfade kein verstecktes Wasserzeichen-Trap belegt.

---

## 3. Entscheidungsmatrix (Pfad für Pfad)

Spalte **HF-02**: `OK-COND` = nur unter §4/§5-Bedingungen verdrahten; `BLOCK` = nicht
verdrahten (Kosten/Account/extern/unbekannt). Alle Pfade sind am Pin statisch geprüft, nicht
ausgeführt.

### 3.1 Lokale Kernpfade

| Pfad / Kommando | Account/Token | Externe Aktion | Klasse / Kosten | Evidenz | HF-02 |
|---|---|---|---|---|---|
| `render` (lokal, Browser/CLI) | Nein | Kann CDN/Fonts/Remote-Assets zur Compile-Zeit holen (by design) | `FREE-LOCAL-CONDITIONAL` | `docs/faq.mdx:11-25`, `docs/guides/free-agents.mdx:44-50`, `docs/guides/claude-design-send-to-hyperframes.md:48` | OK-COND mit Offline-/Mirror-/Opt-out-Bedingungen |
| `preview` (embedded/lokales Studio) | Nein | Lokaler Server; Browser kann Remote-Assets/Telemetrie senden | `FREE-LOCAL-CONDITIONAL` | `docs/packages/cli.mdx:1169-1250` | OK-COND mit Telemetrie-Opt-outs und Asset-/Host-Beschränkung |
| Browser-Editor Export/Render-Queue | Nein (lokal) | Lokale Renderqueue; Remote-Assets möglich | `FREE-LOCAL-CONDITIONAL` | `docs/studio/export.mdx:1-40` | OK-COND (nur lokaler Export, kein Share/Cloud) |
| `check`, `lint`, `snapshot`, `present`, `play` | Nein | Update-/Telemetrie-Checks global default an | `FREE-LOCAL-CONDITIONAL` | `cli.ts:289-365`, `telemetry/config.ts:626` | OK-COND mit Opt-outs |
| `beats`, `normalize-audio`, `media-treatment`, `media-use candidates/adopt/stats/doctor` | Nein | `doctor` prüft lokale Tools/Änderungen; globale Checks default an | `FREE-LOCAL-CONDITIONAL` | `docs/packages/cli.mdx:974-1015` (media-use), `:900-985` (audio/beats) | OK-COND mit Opt-outs |
| `tts` (Kokoro-82M) | Nein | Erstnutzung evtl. Modellabhängigkeit; nichts verlässt Maschine nach Doku | `FREE-LOCAL-CONDITIONAL` | `docs/packages/cli.mdx:625-664`, `docs/guides/free-agents.mdx:44-50` | OK-COND (Modell vorprovisionieren, Opt-outs) |
| `transcribe` (Parakeet/whisper.cpp) | Nein | Modellinstallation/-download separat (`models install`) | `FREE-LOCAL-CONDITIONAL` | `docs/packages/cli.mdx:538-594` | OK-COND (nur lokale Modelle, keine Cloud-Whisper-API) |
| `remove-background` (u2net) | Nein | Erst-Download ~168 MB + optionaler npm-Paket-Install | `FREE-LOCAL-CONDITIONAL` | `docs/packages/cli.mdx:664-727` | OK-COND mit `HYPERFRAMES_NO_OPTIONAL_INSTALL=1` + vorinstalliertem Modell/Paket |
| `audio` default/`fast` + `--layer` | Nein | Nichts verlässt Maschine | `FREE-LOCAL` | `docs/packages/cli.mdx:883-1030` | OK-COND |
| `audio --quality best` / `api`-Provider | HeyGen-Credential | Upload zu `/v3/audio/stems`, `/v3/audio/analysis`; „may bill“ | `PAID`/`UNKNOWN-COST` | `docs/packages/cli.mdx:1018-1134` | **BLOCK** |
| `media-use --local-only` / `--provider kokoro` / bundled/library/caches | Nein | Kein Netzwerkprovider | `FREE-LOCAL-CONDITIONAL` | `docs/packages/cli.mdx:774-883`, `resolve.mjs:480-495` | OK-COND (forced `--local-only`) |
| `media-use` default (signed in) / HeyGen voice / `--avatar-id` video | HeyGen-Credential | HeyGen TTS/Credits bzw. Avatar 6 **3000 credits/min** | `PAID` | `media-use.ts:113-147`, `resolve.mjs:160-173`, `tts-local-provider.mjs:10-16` | **BLOCK** |
| `media-use voices` / `avatars` | HeyGen-Account | Account-Katalogabruf | `ACCOUNT-FREE-EXTERNAL`/`PAID`-abhängig | `docs/packages/cli.mdx:797-804` | **BLOCK** |
| `media-use` `codex`-Image-Fallback | ChatGPT-/Codex-Account | Nutzt ChatGPT-Subscription | `PAID`/`ACCOUNT` | `docs/packages/cli.mdx:861-880` | **BLOCK** |
| `media-use` Openverse/theSVG/GitHub/Favicon/`--from <public URL>` | Nein (laut Doku) | Live-Netz, Terms/Lizenz/Rate-Limit extern | `EXTERNAL-FREE` | `docs/packages/cli.mdx:861-880`, `:830-860` | **BLOCK** für Default-Verdrahtung (nur genehmigte lokale Assets) |
| `init` | Nein | Lädt default Skills von GitHub; Templates nutzen jsDelivr GSAP; `--tailwind` jsDelivr | `FREE-LOCAL-CONDITIONAL` | `docs/packages/cli.mdx:288-291`, `init.ts:110-112`, Templates `:6` | OK-COND mit `--skip-skills`, `HYPERFRAMES_SKIP_SKILLS=1`, vendored Assets |
| `add`, `catalog` (default Netz) | Nein | Registry-Fetch raw.githubusercontent.com/CDN; `--on-device` 33 MB Download | `EXTERNAL-FREE` | `registry/remote.ts:36`, `:277-300`, `docs/packages/cli.mdx:293-363` | Nicht default; **BLOCK** ohne lokale/vendored Registry-Freigabe |
| `catalog --on-device` | Nein | 33 MB Modell-Download | `EXTERNAL-FREE`/`CONDITIONAL` | `docs/packages/cli.mdx:360-363` | **BLOCK** (Download) / nur vorprovisioniert |
| `templates list` | Nein | Offline | `FREE-LOCAL` | `docs/packages/cli.mdx:3080-3108` | OK-COND |
| `templates pull` | Pro-Account | Account-Gate (0 Credits Pull) | `ACCOUNT-FREE-EXTERNAL` | `docs/packages/cli.mdx:3080-3108` | **BLOCK** |
| `capture --local-file` (mit `--skip-vision`) | Nein | Loopback-Server; kann referenzierte Remote-Assets fetchen; optional `.env`-Vision-Keys | `FREE-LOCAL-CONDITIONAL`/`EXTERNAL` | `docs/packages/cli.mdx:495-535`, `:365-447` | Nur mit vollständig lokalen Assets + Egress-Block; sonst **BLOCK** |
| `capture <URL>` / Vision-Captioning | Optional OpenRouter/Gemini-Key | Live-Website-Crawl extern; Vision-API potenziell kostenpflichtig | `EXTERNAL`/`PAID`/`UNKNOWN-COST` | `docs/packages/cli.mdx:365-520` | **BLOCK** |
| `figma` | Figma-Token/extern | Figma REST API | `ACCOUNT-FREE-EXTERNAL`/Terms | `docs/packages/cli.mdx:3080-3108` | **BLOCK** |
| `usage` | Claude/Codex/Grok-Login | Ruft Provider-Usage-Endpoint | `ACCOUNT-FREE-EXTERNAL` | `docs/packages/cli.mdx:3002-3050` | **BLOCK** |
| `telemetry status` / `telemetry disable` | Nein | Lokale Config; `disable` schreibt Opt-out | `FREE-LOCAL` | `telemetry.ts:90-165` | OK (disable/status; `enable` **BLOCK**) |
| `events`, `feedback` (Rating/Comment), `feedback --file-issue` | Nein/HeyGen optional | Sendet Telemetrie/Feedback bzw. lädt Repro öffentlich hoch + GitHub-Issue | `EXTERNAL`/`UNKNOWN-COST` | `docs/packages/cli.mdx:2820-2855`, `feedback.ts:100-200` | **BLOCK** (keine Telemetrie-/Upload-Aufrufe verdrahten) |
| Update-/Auto-Install-/Skills-/Background-Checks | Nein | Kontaktiert npm registry / GitHub; Auto-Install kann Prozess spawnen | `FREE-LOCAL-CONDITIONAL` | `updateCheck.ts:28`, `:327-340`, `autoUpdate.ts:1-30`, `:45-65`, `skillsUpdateCheck.ts:35-55` | Nur mit `HYPERFRAMES_NO_UPDATE_CHECK=1`, `HYPERFRAMES_NO_AUTO_INSTALL=1`, `HYPERFRAMES_SKIP_SKILLS=1` |

### 3.2 Cloud-, Account-, Share- und Paid-Pfade

| Pfad / Kommando | Account/Token | Externe Aktion | Klasse / Kosten | Evidenz | HF-02 |
|---|---|---|---|---|---|
| `cloud render` | HeyGen-Credential/OAuth | Projekt-Upload, Render auf HeyGen-Cloud, Download | `PAID`/`UNKNOWN-COST` (nur 4K 1.5× belegt; exakter Credit-/Preis pro Render nicht im Repo fixiert) | `docs/deploy/cloud.mdx:1-75`, `cloud/render.ts:1-28`, `claude-design…md:34` | **BLOCK** |
| `cloud list/get/delete` | HeyGen-Credential | Account-Renders abrufen/löschen | `ACCOUNT-FREE-EXTERNAL` | `commands/cloud.ts:35-65` | **BLOCK** |
| `billing` (subscribe/add-credits/manage) | HeyGen-Credential | Öffnet Pricing/Stripe-Checkout/Billing | `PAID` | `docs/packages/cli.mdx:3052-3079`, `plan.ts:43-68`, `:209-216` | **BLOCK** |
| `auth login` / `auth status` / `auth logout` | OAuth/API-Key | Browser/Device-Login, Identity-Verifikation `/v3/users/me` | `ACCOUNT-FREE-EXTERNAL` | `docs/guides/authentication.mdx:12-47`, `cloud/auth.ts:1-45` | **BLOCK** |
| `share` (CLI) / Studio-Share | Sign-in (API-Keys nicht ausreichend) | Rendert + lädt Video/Projekt auf Review-Service; Free-Limit 5 | `ACCOUNT-FREE-EXTERNAL`/`PAID` (Team/Invite/Source Pro) | `docs/packages/cli.mdx:3772-3845`, `export-and-share.mdx:185-230` | **BLOCK** |
| `publish` (deprecated) | Signed-out möglich (Claim-Token); Update/Space Sign-in | ZIP-Upload auf `hyperframes.studio` öffentliche URL | `EXTERNAL`/`UNKNOWN-COST` (Storage/Terms/Quota nicht im Repo) | `docs/packages/cli.mdx:1295-1347`, `publish.ts:1-120` | **BLOCK** |
| Studio-App (Desktop) Download/Start | Free HeyGen Account | Self-Update, App-Binary außerhalb Repo | `UNKNOWN-COST`/`ACCOUNT` | `docs/studio-app/index.mdx:4`, `:14-15`, `:104-112` | **BLOCK** |
| Studio-App Cloud-Export | HeyGen Account/API-Key | Projekt-Upload, Cloud-Render; Free nicht enthalten, Pro unlimited, API-Key pro Minute, 4K ~2× | `PAID`/`UNKNOWN-COST` | `docs/studio-app/export.mdx:22-40` | **BLOCK** |
| Studio-App Reference-Video | Pro/HeyGen-API-Key | Video-Analyse durch HeyGen | `PAID` | `docs/studio-app/reference-video.mdx:25-30` | **BLOCK** |
| Studio-App Video-Clips | HeyGen Plan/API-Credits | Generiert Clips | `PAID` | `docs/studio-app/video-clips.mdx:66-73` | **BLOCK** |
| Studio-App Agent-Chats | Claude/Codex/Grok/Google/GitHub/OpenCode | Externe Agent-Abos | `PAID` (außer OpenCode Free; aber externe App) | `docs/studio-app/connect-your-agent.mdx:11-21` | **BLOCK** |
| Hosted MCP-Connector (`mcp.heygen.com`) | HeyGen Account | Hosted Render/Create; Beta, Credits/Pläne änderbar | `UNKNOWN-COST`/`PAID` | `docs/guides/mcp.mdx:12-15`, `:44-50`, `:136-149` | **BLOCK** |
| Chat-Connectors (Claude.ai/ChatGPT etc.) | Chat-Abo + HeyGen | Hosted Connector | `PAID`/`UNKNOWN-COST` | `docs/guides/mcp.mdx:65-78`, `:136-149` | **BLOCK** |

### 3.3 Externe Infrastruktur / Deploy-Pfade

| Pfad / Kommando | Account/Token | Externe Aktion | Klasse / Kosten | Evidenz | HF-02 |
|---|---|---|---|---|---|
| `lambda deploy/render/destroy/progress` | AWS-Credentials | SAM/CloudFormation, GitHub-Release-ZIP-Download, S3/Step Functions/Lambda | `PAID` (GB-Sekunden + SFN; S3-Transfer nicht enthalten) | `docs/deploy/aws-lambda.mdx:6-12`, `:43-50`, `:186-201` | **BLOCK** |
| `cloudrun deploy` usw. | GCP-Projekt mit **Billing enabled**, `gcloud`, Terraform | Cloud Build, Cloud Run, Workflows, GCS | `PAID` (Kostenschätzung nicht autoritativ; GCS/Egress ausgenommen) | `docs/deploy/gcp-cloud-run.mdx:22-28`, `:43-47`; `costAccounting.ts:1-30`, `:47-65` | **BLOCK** |
| Vercel-Template | Vercel-Account | Vercel Sandbox + Blob | `PAID`/`UNKNOWN-COST` | `docs/guides/deploy.mdx:17-21`, `:34-40`, `:92-97` | **BLOCK** |
| Cloudflare-Template | Cloudflare Workers **Paid Plan** | Container + R2; optional OpenRouter | `PAID` | `docs/guides/deploy.mdx:17-21`, `:48-53` | **BLOCK** |
| Modal-Template | Modal-Account | Modal Function/Volume | `PAID`/`UNKNOWN-COST` | `docs/guides/deploy.mdx:17-21`, `:55-66` | **BLOCK** |

### 3.4 Netzwerk-/Assets-/Telemetrie-Nebenwirkungen (global)

| Pfad | Wirkung | Klasse | HF-02-Bedingung |
|---|---|---|---|
| Standard-CLI-Telemetrie | Sendet Nutzungsereignisse an `us.i.posthog.com`; bei Sign-in Account-Verknüpfung | `FREE-LOCAL-CONDITIONAL` (kein Monetary Cost belegt, aber externe Übertragung) | `HYPERFRAMES_NO_TELEMETRY=1` **und** `DO_NOT_TRACK=1` (Werte exakt `1`/`true`/`yes`/`on`) setzen; kein Sign-in/Key hinterlegen |
| Studio-Browser-Telemetrie | PostHog via `fetch`/`sendBeacon`; eigener localStorage-Opt-out; CLI injiziert Disabled-Flag bei CLI-Opt-out | `FREE-LOCAL-CONDITIONAL` | CLI-Opt-outs + `localStorage.setItem('hyperframes-studio:telemetryDisabled','1')` bzw. Build mit `VITE_HYPERFRAMES_NO_TELEMETRY=1` |
| Canary-Rollouts | Bei Telemetrie-aus opt-out; sonst mögliche Feature-Buckets | `FREE-LOCAL-CONDITIONAL` | Durch Telemetrie-Opt-out abgedeckt; CLI injiziert Decisions auch bei Telemetrie-aus |
| CLI-Update-Check / Auto-Update / Skills-Check | HTTP zu npm registry/GitHub; Auto-Update kann Installer spawnen | `FREE-LOCAL-CONDITIONAL` | `HYPERFRAMES_NO_UPDATE_CHECK=1`, `HYPERFRAMES_NO_AUTO_INSTALL=1`, `HYPERFRAMES_SKIP_SKILLS=1` |
| Registry/Template/Fonts/GSAP Remote-Fetches | Compile-/Renderzeit-Fetches: jsDelivr, fonts.googleapis.com, raw.githubusercontent.com, static.heygen.ai, öffentliche Medien-URLs | `EXTERNAL-FREE`/`CONDITIONAL` (kein Paid-Tarif belegt, aber Egress/Offline/Determinismus/Lizenz) | Assets vendoren; `HYPERFRAMES_GSAP_BASE_URL` auf lokalen Mirror; Font-Cache (`HYPERFRAMES_FONT_CACHE_DIR`/`HYPERFRAMES_FONT_SEED_CACHE_DIR`) vorsäen; `PRODUCER_RESTRICT_PAGE_NETWORK=true` plus Egress-Kontrolle; keine öffentlichen URLs |
| Erst-Downloads/optional Install | Modelle/Pakete (u2net, onnxruntime-node, Whisper/Parakeet, Kokoro, 33 MB Katalogmodell) | `FREE-LOCAL-CONDITIONAL` (kein Paid-Tarif, aber externer Download/Lizenz/Supply-Chain) | Vorprovisionieren; `HYPERFRAMES_NO_OPTIONAL_INSTALL=1`; keine Downloads in Produktion |

---

## 4. Unbekannte Kosten / nicht belegbare Annahmen (fail-closed BLOCKs)

Jeder Punkt unten ist ein **BLOCK** im Sinne von „unknown cost ⇒ block“ oder
„nicht-repo-belegbare Abrechnung ⇒ block“. Auch wenn ein Pfad laut Doku „kostenlos“
erscheint, wird er ohne explizite Owner-Freigabe nicht in HF-02 verdrahtet.

| ID | Unknown / BLOCK-Begründung | Belegte Teilfakten | Pflichtverhalten HF-02 |
|---|---|---|---|
| U-01 | **Cloud-Render-Preis pro Lauf nicht aus Repo bestimmbar.** Belegt ist nur „4K is billed at 1.5×“; die Claude-Design-Doku nennt 3 Free-Renders/Monat und 20 Credits/Minute als Paid-Pfad (hosted), die genaue Zuordnung/Änderbarkeit der Credit-Kosten ist serverseitig. | `docs/deploy/cloud.mdx:57`, `docs/guides/claude-design-send-to-hyperframes.md:34`, `packages/cli/src/heygen/plan.ts:43-68` | `cloud *` **nicht verdrahten**; kein `--allow-paid`-Fallback |
| U-02 | **Studio-App-Binary/Source nicht im Repo** (nur Docs/Demo-Assets). Interne Zahlungsschranken, Cloud-Defaults, Telemetrie und Update-Verhalten der Desktop-App sind nicht auditierbar. | `docs/studio-app/index.mdx`, `docs/studio-app/export.mdx`, `docs/studio-app/connect-your-agent.mdx` | Studio-App weder starten noch verdrahten; nur Browser-/CLI-Pfade |
| U-03 | **Hosted MCP/Connector-Kosten und Plananforderungen sind ausdrücklich änderbar** (Beta). Credits/Pläne können sich unabhängig ändern. | `docs/guides/mcp.mdx:12-15`, `:141-143` | Hosted MCP/chat-connector **nicht verdrahten** |
| U-04 | **`publish`- und `feedback --file-issue`-Uploads** auf öffentliche `hyperframes.studio`-URLs: Terms, Quota, Retention, Missbrauchs-/Kostenfolgen nicht im Repo fixiert; signed-out Upload möglich. | `docs/packages/cli.mdx:1305-1347`, `:2820-2855`, `feedback.ts:100-200` | Beide **BLOCK**; kein Upload |
| U-05 | **Share/Review-Service**: Free-Limit 5 Projekte, Team/Invite/Source Pro belegt; externe Speicher-/Retention-/Kostenbedingungen und Live-Upload nicht näher belegt. Zudem Account-/Upload-Aktion. | `docs/packages/cli.mdx:3772-3845`, `docs/reference/share-status.mdx:24-26` | `share` und lokaler Studio-Share **BLOCK** |
| U-06 | **HeyGen-Medienabrechnung**: Server entscheidet Eligibility/Charges; Voice/Video/Avatar-Credits (Avatar 6 3000 credits/min) und Audio-`best`-Uploads „may bill“. Exakte Preis-/Credit-Abbuchung je Aufruf nicht vollständig im Repo fixiert. | `docs/packages/cli.mdx:861-880`, `:1018-1134`, `media-use.ts:113-147`, `resolve.mjs:160-173` | `media-use` nur mit `--local-only`/explizitem lokalem Provider; `audio` niemals `--quality best`; keine HeyGen-Credentials |
| U-07 | **Externe AI-/Medienanbieter** (HeyGen, ElevenLabs, Gemini/Google, OpenRouter, Codex/ChatGPT, Claude/Anthropic, Grok/xAI, Copilot/GitHub, Antigravity/Google): Preise, Kontingente und Accountabhängigkeit liegen außerhalb des Repos. | `docs/guides/authentication.mdx:69-90`, `docs/guides/media-use`-Doku `:861-880`, `docs/studio-app/connect-your-agent.mdx:11-21` | Keine Provider-Keys/Logins (`HEYGEN_API_KEY`, `HYPERFRAMES_API_KEY`, `ELEVENLABS_API_KEY`, `GEMINI_API_KEY`, `GOOGLE_API_KEY`, `OPENROUTER_API_KEY`), keine `.env`-Keys, keine gespeicherten Credentials im Runtime-Kontext |
| U-08 | **AWS-/GCP-/Vercel-/Cloudflare-/Modal-Rechnungen** sind extern und teils explizit nicht vollständig: AWS-Schätzung exkludiert S3-Transfer, GCP-Accounting exkludiert GCS/Egress und ist „not authoritative“, Cloudflare Containers erfordern Workers Paid. | `docs/deploy/aws-lambda.mdx:186-201`, `costAccounting.ts:47-65`, `docs/guides/deploy.mdx:48-53` | Alle Deploy-/Infra-Pfade **BLOCK** |
| U-09 | **Erst-Downloads/optionale Installationen** (Modelle/Pakete/Skills/Registry/On-Device-Katalog) haben keinen ausgewiesenen Paid-Tarif, sind aber externe Downloads mit unbekannter Verfügbarkeit/Lizenz/Supply-Chain und können ohne Netz fehlschlagen. | `docs/packages/cli.mdx:664-727`, `:538-594`, `:360-363`, `init`-Skill-Install | Vorprovisionierung + `HYPERFRAMES_NO_OPTIONAL_INSTALL=1` + `--skip-skills`/`HYPERFRAMES_SKIP_SKILLS=1`; kein Auto-Download |
| U-10 | **Externe „freie“ Asset-Quellen** (Openverse, theSVG, GitHub-Orgs, Favicons, beliebige `--from`-URLs) sind ohne Account/Bezahlung dokumentiert, aber Terms, Rate-Limits, Verfügbarkeit und Asset-Lizenzen sind extern/unklar. | `docs/packages/cli.mdx:861-880` | Nicht default verdrahten; nur lokale/geprüfte Assets; sonst **BLOCK** |
| U-11 | **`capture` von Live-Websites** ist externe Live-Aktion; optionale Vision-Provider (OpenRouter/Gemini) können Paid-Keys nutzen. | `docs/packages/cli.mdx:365-520` | `capture <URL>` und Vision **BLOCK**; maximal `--local-file` mit vollständig lokalen Assets + `--skip-vision` |
| U-12 | **Telemetrie-/Canary-/Update-Standardverhalten** ist external-by-default (PostHog, npm, GitHub) und kann ohne Opt-out Daten senden bzw. Prozesse starten; genaue PostHog-Verarbeitung/Terms liegen extern. | `telemetry/config.ts:626`, `transport.ts:13`, `updateCheck.ts:28`, `autoUpdate.ts:1-30` | Alle Opt-out-Env-Variablen setzen; Studio-localStorage-Opt-out; keine Netzfreigabe ohne Freigabe |
| U-13 | **Remote-Asset-Fetches zur Compile-/Renderzeit** (jsDelivr, Google Fonts, Registry, static.heygen.ai, öffentliche Medien-URLs) sind kostenseitig nicht als Paid-Tarif belegt, aber extern, offline-instabil, lizenz-/supply-chain-abhängig und können Inhalte zur Laufzeit verändern. | `htmlCompiler.ts:745`, `:1691`, `:2175-2228`, `deterministicFonts.ts:1957`, `gsapCdn.ts:2`, `docs/guides/claude-design-send-to-hyperframes.md:48` | Assets/Fonts/GSAP vendoren/mirror; Egress blockieren; `PRODUCER_RESTRICT_PAGE_NETWORK=true`; Cache-Verzeichnisse vorsäen |
| U-14 | **Account-nahe Lese-Kommandos** (`usage`, `figma`, `auth status`) lösen externe Credential-/API-Zugriffe aus; monetäre Kosten nicht belegt, aber Account-/Credential-Nutzung außerhalb Free-only-local. | `docs/packages/cli.mdx:3002-3050`, `:3080-3108`, `docs/guides/authentication.mdx:12-47` | **BLOCK** für HF-02 |

**Fail-closed-Regel für HF-02:** Jede nicht in §3 als `FREE-LOCAL`/`FREE-LOCAL-CONDITIONAL`
belegte Fläche – insbesondere jede Cloud-, Account-, Upload-, Billing-, Provider-, Deploy-,
Hosted- oder Remote-Asset-Fläche – ist **BLOCK**, solange keine explizite Owner-Entscheidung
und ein dokumentierter Kosten-/Budgetnachweis vorliegen.

---

## 5. Was HF-02 ausdrücklich NICHT verdrahten darf (Do-Not-Wire-Liste)

1. **Cloud-Render & Billing:** `hyperframes cloud render|list|get|delete`, `hyperframes billing`
   (subscribe/add-credits/manage), `HEYGEN_PLANS_URL`/`HYPERFRAMES_PLANS_URL`/`CREDITS_URL`/`BILLING_URL`,
   `checkout.stripe.com`/Checkout-Routen, alle `/v1/payment/hyperframes/*`-Aufrufe.
2. **Auth/Account:** `auth login`, `auth status`, `auth logout`, OAuth-/Device-Flow, API-Key-Login
   oder -Nutzung, gespeicherte `~/.hyperframes/credentials`, `HEYGEN_API_KEY`/`HYPERFRAMES_API_KEY`
   oder Projekt-`.env`-Keys; Host-`HEYGEN_API_BASE`/`HEYGEN_ACCESS_TOKEN`-Injektion.
3. **Share/Review:** `hyperframes share` (alle Unterbefehle inkl. `--status`/`--update`/`--manage`),
   lokaler Studio-Share-Button/`/api/share/*`-Flow, Review-Links, Team-/Invite-/Source-Uploads,
   `HYPERFRAMES_REVIEW_UPLOAD_ORIGINS`.
4. **Publish/Feedback-Upload:** `hyperframes publish` (auch signed-out `--yes`/Claim-Token),
   `--update`/`--space`, `feedback --file-issue`, `publishProjectArchive`, öffentliche
   `hyperframes.studio`-URLs, GitHub-Issue-Draft.
5. **Telemetrie/Feedback/Events/Canary:** `hyperframes events`, `feedback --rating/--comment`,
   PostHog-Transporte (CLI/Studio), `telemetry enable`, Canary-Enrollment-Telemetrie; keine
   Daten an `us.i.posthog.com` senden. (Nur lokales `telemetry disable`/`status` als Setup-Schritt.)
6. **Paid Media/Medien-Provider:** `media-use` ohne `--local-only` bzw. ohne explizit lokalen
   Provider; niemals `media-use voices`, `avatars`, HeyGen-TTS, Avatar-Video (3000 credits/min),
   `--provider heygen`, `codex`-Image-Fallback, HeyGen-Asset-/Music-Catalog-Suche, `media-use`
   mit `--from <public URL>`; keine `HEYGEN_API_KEY`/`ELEVENLABS_API_KEY`/`GEMINI_API_KEY`/
   `GOOGLE_API_KEY`/`OPENROUTER_API_KEY`-Nutzung; keine OpenAI/Groq/Cloud-Whisper-API.
7. **Paid Audio:** `audio --quality best`, `audio` mit `api`-/Stems-Provider, Uploads zu
   `/v3/audio/stems` oder `/v3/audio/analysis`; nur default `local`, `fast` und Single-Layer
   (`--layer`) ohne Credential.
8. **Site-Capture/Vision:** `capture <URL>` (Live-Website-Crawl), `capture --video`,
   Capture-Vision (`OPENROUTER_API_KEY`/`GEMINI_API_KEY`), `--local-file` nur nach separater
   Freigabe und ausschließlich mit vollständig lokalen Assets + `--skip-vision` + Egress-Kontrolle.
9. **Pro-Pfade:** `templates pull` (Pro-Account), `--include-source`/Source-Upload,
   Pro-Sharing-Audiences (`team`/`invite`), Studio-App Pro-Features.
10. **Externe APIs/Credentials:** `figma`, `usage`, `events`, `auth status`;
    keine Figma-/Claude-/Codex-/Grok-Logins lesen.
11. **Deploy/Infra:** `lambda deploy|render|render-batch|destroy|progress`,
    `cloudrun deploy` und alle `@hyperframes/gcp-cloud-run`-/AWS-Adapter-Pfade,
    Vercel-Template (Sandbox/Blob), Cloudflare-Template (Container/R2/Workers Paid),
    Modal-Template; keine Hosted-Render-Endpunkte.
12. **Desktop/Studio-App/Hosted MCP:** Studio-App-Download/Start/Self-Update,
    Studio-App Cloud-Export/Pro-Reference/AI-Video-Clips/Agent-Abos,
    Hosted-MCP-Connector `https://mcp.heygen.com/mcp/hyperframes/` und Chat-Connectors
    (Claude.ai/ChatGPT etc.).
13. **Remote-Asset-/Registry-/Update-Fetches in Produktion:** `add`/`catalog` default Netz,
    Registry `raw.githubusercontent.com`, jsDelivr (`gsap`, `@tailwindcss/browser`),
    Google Fonts, `static.heygen.ai`, beliebige öffentliche Medien-URLs in Kompositionen;
    keine Auto-Updates, Auto-Installs, Skill-Installationen oder optionalen Paketdownloads.
14. **Unbekannte Kosten:** jede Fläche, deren Kosten nicht aus Repo/Doku am Pin bewiesen null
    sind (siehe §4), einschließlich jedes neuen/unbekannten Provider- oder Hosted-Pfads.

**Zusätzlich darf HF-02 keine Funktion anbieten, die still auf einen Paid-Fallback wechselt**
(z. B. „wenn kein lokaler Provider: nimm HeyGen“ – `media-use`-Default-Tabelle,
`audio`-Provider-Ladder, `capture`-Vision, `share`-Upgrade). Jede Verdrahtung muss lokal-only
erzwingen und bei fehlender lokaler Möglichkeit fail-closed fehlschlagen (kein automatischer
Netz-/Account-Fallback).

---

## 6. Erlaubte lokale Pfade für HF-02 (nur mit Bedingungen)

HF-02 darf ausschließlich die folgenden lokalen, accountlosen Pfade verdrahten – und nur,
wenn alle Bedingungen gleichzeitig erfüllt sind:

**Erlaubte Kernpfade (conditional):**
- lokales `render`, `preview` (embedded/local Studio), lokaler Browser-Editor-Export,
  `check`, `lint`, `snapshot`, `present`, `play`, `beats`, `normalize-audio`,
  `media-treatment`, `templates list` (offline),
  `media-use --local-only` bzw. expliziter lokaler Provider (`--provider kokoro`, bundled SFX),
  `audio` default/`fast` + `--layer`, `tts`, `transcribe`, `remove-background`
  (nur mit vorprovisionierten Modellen/Paketen), `capture --local-file --skip-vision`
  (nur mit vollständig lokalen Assets + Egress-Block).

**Pflicht-Opt-outs/Umgebung (exakt):**
- `HYPERFRAMES_NO_TELEMETRY=1` **und** `DO_NOT_TRACK=1`
  (erlaubte Werte `1`, `true`, `yes`, `on`; Code `telemetry-opt-out.mjs:3-4`).
- `HYPERFRAMES_NO_UPDATE_CHECK=1` (Code prüft exakt `"1"`).
- `HYPERFRAMES_NO_AUTO_INSTALL=1` (Code prüft exakt `"1"`).
- `HYPERFRAMES_SKIP_SKILLS=1` bzw. `init --skip-skills`.
- `HYPERFRAMES_NO_OPTIONAL_INSTALL=1` (verhindert `onnxruntime-node`/`@google/genai`/`sharp`-Erstinstallation; benötigte Pakete vorprovisionieren).
- Für Browser-Studio: `localStorage.setItem('hyperframes-studio:telemetryDisabled','1')`
  (und Legacy `hf-studio-telemetry-opt-out=1`), Build mit `VITE_HYPERFRAMES_NO_TELEMETRY=1`;
  `window.__HF_CLI_TELEMETRY_DISABLED` wird bei CLI-Opt-out injiziert.
- Keine Provider-/HeyGen-Keys in Env oder `.env`:
  `HEYGEN_API_KEY`, `HEYGEN_ACCESS_TOKEN`, `HEYGEN_API_BASE`, `HYPERFRAMES_API_KEY`,
  `ELEVENLABS_API_KEY`, `GEMINI_API_KEY`, `GOOGLE_API_KEY`, `OPENROUTER_API_KEY`,
  `GOOGLE_APPLICATION_CREDENTIALS`/`GCS_CREDS`, keine gespeicherten
  `~/.hyperframes/credentials` (isolierter `HYPERFRAMES_CONFIG_DIR` empfohlen).
- Offline-/Determinismus-Bedingungen:
  - `PRODUCER_RESTRICT_PAGE_NETWORK=true` **plus** externe Egress-Kontrolle (die Variable
    beschränkt auf eigene/öffentliche Adressen, ist also kein vollständiger Offline-Schutz;
    Default in `engine/src/config.ts:1077-1090` ist aus).
  - `HYPERFRAMES_GSAP_BASE_URL` auf lokalen/gespiegelten NPM-Mirror;
  - `HYPERFRAMES_FONT_CACHE_DIR` und `HYPERFRAMES_FONT_SEED_CACHE_DIR` vorsäen;
  - Assets/GSAP/Schriften im Projekt vendoren; keine öffentlichen URLs;
  - kein `.env`-Einzug für Capture/Vision (`HYPERFRAMES_NO_CAPTURE_DOTENV=1` falls Capture
    überhaupt freigegeben wird).
- Kein Aufruf von `telemetry enable`, `auth *`, `cloud *`, `billing`, `share`, `publish`,
  `feedback`, `events`, `figma`, `usage`, `templates pull`, `lambda *`, `cloudrun *`,
  Deploy-Templates oder Studio-App.

**Wichtig:** Selbst diese lokalen Pfade sind nur `PASS-WITH-CONDITIONS`, weil ohne die
Opt-outs Telemetrie/Update standardmäßig nach außen gehen und Render/Init Remote-CDN/Assets
fetschen können.

---

## 7. Teil-Urteil Cell D

### 7.1 Lokale Free-/Accountless-Pfade: **PASS-WITH-CONDITIONS**

- Der lokale Kern (Rendering, Preview, Browser-Editor-lokaler Export, Check/Lint/Snapshot,
  Kokoro-TTS, lokale Transkription, lokales Background-Removal, gebündelte SFX,
  `media-use --local-only`/lokale Provider, `audio` default/`fast`/Single-Layer) ist am Pin
  als **kostenlos und ohne Account** dokumentiert und implementiert
  (`docs/faq.mdx:11-25`, `docs/guides/free-agents.mdx:44-50`,
  `docs/guides/authentication.mdx:6-11`, `docs/packages/cli.mdx:625-727`, `:883-1134`).
- **Bedingungen:** Telemetrie/Update/Auto-Install/Skills/Optional-Install müssen explizit
  deaktiviert werden; Remote-CDN/-Fonts/-Assets müssen vendored/gespiegelt und netzwerkseitig
  kontrolliert werden; Erst-Downloads vorprovisionieren; keine Credentials im Kontext;
  `media-use` nur mit erzwungenem `--local-only`/lokalem Provider; `audio` niemals `best`.
- **Keine** Ausführung/Test-Verifikation dieses Verhaltens in HF-01-D (verboten); Beleg ist
  statisch am Pin. Daher verbleibt ein Restrisiko für Doku-Code-Drift und Laufzeitumgebung
  (z. B. unerwarteter Remote-Fetch).

### 7.2 Cloud-, Account-, Paid- und Unknown-Cost-Pfade: **BLOCK**

- Alle Cloud-Render-, Billing-, Auth-, Share/Review-, Publish-, Feedback-Upload-, Paid-Media-,
  HeyGen-Voice/Avatar-, Audio-`best`-, Capture-URL/Vision-, Figma-, Usage-, Templates-Pull-,
  AWS/GCP/Vercel/Cloudflare/Modal-Deploy-, Studio-App-, Hosted-MCP- und Chat-Connector-Pfade
  sind **BLOCK** für HF-02.
- Die Abrechnung ist teils explizit kostenpflichtig (Credits, Pläne, API-Balance,
  Cloud-Infrastruktur), teils nicht aus dem Repo bestimmbar (Cloud-Render-Preis pro Lauf,
  Studio-App-Binary, Hosted-MCP-Beta, Publish-/Feedback-Upload-Terms, externe Provider-Tarife).
  **Unbekannte Kosten ⇒ BLOCK.**
- Es wurde **kein** Paid-Fallback erfunden oder freigegeben; die Fail-closed-Regel aus §4 gilt.

### 7.3 Gesamturteil

**PASS-WITH-CONDITIONS nur für lokale, accountlose Pfade unter §5/§6;
BLOCK für alle Cloud-, Account-, Paid- und Unknown-Cost-Pfade.** Eine pauschale
„HyperFrames ist free“-Freigabe ist nicht zulässig; die Trennung ist pfad- und
konfigurationsabhängig. Insbesondere darf HF-02 keine Paid- oder Unknown-Cost-Fläche
verdrahten und keine automatischen Paid-Fallbacks zulassen.

---

## 8. Restrisiken, Blocker und nächste Aktion

### Blocker
- Keine harten Blocker für dieses read-only Audit.
- **Auflagen-Blocker für HF-02:** Ohne Owner-Freigabe und erzwungene lokale Konfiguration
  (§6) sind alle nicht explizit als `FREE-LOCAL(-CONDITIONAL)` klassifizierten Pfade
  **BLOCK**. Die in §4 gelisteten Unknowns bleiben bis zu externer/belastbarer Evidenz
  **BLOCK** (fail-closed).

### Restrisiken
- Statische Analyse am Pin, keine Ausführung/keine Tests (HF-01-D-Restriktion); Runtime-
  Netzwerkverhalten (Browser, Chrome-Cache, Font-Fetch, Telemetrie-Flush, Auto-Update) nicht
  empirisch verifiziert.
- Doku-Code-Drift möglich; geprüft wurde der Pin `a8f4367…`, nicht `origin/main` oder neuere
  Commits.
- Das Studio-App-Binary und Hosted-Server-Verhalten liegen außerhalb des Repos und sind nur
  über Docs belegt.
- PostHog-Key wurde nicht im Report ausgegeben; Evidence-Dateien enthalten ggf. den
  öffentlichen Client-Key – bei Weitergabe darauf achten.
- Remote-CDN/Fonts/Registry/`static.heygen.ai` sind kein Paid-Tarif, aber externe Abhängigkeit,
  Offline-Determinismus- und Lizenz-/Supply-Chain-Risiko (cross-ref Cell C/Asset-Rechte).
- Lokale Modell-/Paket-Erst-Downloads (u2net, Kokoro, Whisper/Parakeet, optional `sharp`,
  `onnxruntime-node`) können offline fehlschlagen oder sich ändern.

### Empfohlene nächste Aktion
- HF-02 nur mit der in §6 definierten lokalen Whitelist und den dort genannten Opt-out-/
  Offline-/No-Credential-Bedingungen planen; eine zentrale „Free-only Runtime Guard“-Konfiguration
  (Env-Opt-outs, `--local-only`, Egress-/Mirror-Setup, Key-freie Umgebung) als Pflicht vor jeden
  HyperFrames-Aufruf setzen und jeden Cloud-/Account-/Paid-Pfad aus §5 blockieren.
- Bei Bedarf extern/belastbar klären (separate Freigabe, nicht in HF-01-D): U-01, U-02, U-03,
  U-04, U-05, U-06, U-07, U-08.

---

## 9. Evidence-Pfade

- Bericht (dieses Dokument): `/tmp/opencode/hf01-hyperframes/docs/audit/hf-01/cell-d-cost-freeonly.md`
- Pin/Basis/Status:
  - `/tmp/opencode/hf01-cell-d-tmp/pin.txt`
  - `/tmp/opencode/hf01-cell-d-tmp/worktree_base.txt`
  - `/tmp/opencode/hf01-cell-d-tmp/worktree_status_before.txt`
- Suchausgaben (final):
  - `/tmp/opencode/hf01-cell-d-tmp/final-crash-vendors.txt`
  - `/tmp/opencode/hf01-cell-d-tmp/final-crash-vendors-refined.txt`
  - `/tmp/opencode/hf01-cell-d-tmp/final-crash-vendors-deps.txt`
  - `/tmp/opencode/hf01-cell-d-tmp/final-posthog-deps.txt`
  - `/tmp/opencode/hf01-cell-d-tmp/final-telemetry-optout.txt`
  - `/tmp/opencode/hf01-cell-d-tmp/final-remote-urls.txt`
  - `/tmp/opencode/hf01-cell-d-tmp/final-remote-hosts.txt`
  - `/tmp/opencode/hf01-cell-d-tmp/final-monetization.txt`
  - `/tmp/opencode/hf01-cell-d-tmp/final-cost-statements.txt`
- Suchausgaben (Vorlauf):
  - `/tmp/opencode/hf01-cell-d-tmp/crash_vendors.txt`
  - `/tmp/opencode/hf01-cell-d-tmp/telemetry_and_optouts.txt`
  - `/tmp/opencode/hf01-cell-d-tmp/remote_hosts.txt`
  - `/tmp/opencode/hf01-cell-d-tmp/monetization_hints.txt`
  - `/tmp/opencode/hf01-cell-d-tmp/cost_statements.txt`
- Upstream-Klon (read-only, Pin): `/tmp/opencode/hf01-upstream-d`
- Andere Zellen (nicht verändert): `docs/audit/hf-01/cell-a-upstream-license.md`,
  `docs/audit/hf-01/sbom-hyperframes.spdx.json`.

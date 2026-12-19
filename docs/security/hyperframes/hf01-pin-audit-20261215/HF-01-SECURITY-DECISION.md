# HF-01 — HyperFrames Security Audit: Entscheidung

**Task-ID:** HF-01
**Datum (UTC):** 2026-12-15 (Audit-Lauf); letzter Parent-Check 2026-12-15T21:52:37Z
**UGC-Basis:** `origin/main` = `f5025c57ac068ea0a77720d1382e4be44bf04e7d` (Merge PR #161, Main-CI PASS, Run 49647739687 — vom Parent per `gh` verifiziert)
**Isolierter Worktree:** `/tmp/opencode/hf01-hyperframes`, Branch `audit/hf-01-hyperframes-security` (Basis `f5025c5`, kein Commit)
**Audit-Pin HyperFrames:** `heygen-com/hyperframes` @ `a8f4367677039bba860f8a01b99f10af356b3a24`
**Methode:** ausschließlich statisches Audit (GitHub-API, Raw-Dateien am Pin, Lockfile-Parsing, OSV-Abfragen, `npm view` read-only). Keine Installation, keine Ausführung von Upstream-Code, kein Rendering, keine DB-/Live-Aktionen.

---

## 1. Entscheidung

### HF-01-Audit: **PASS-WITH-CONDITIONS** (bestätigt durch Cell E nach Reparaturrunde 1)

Das statische Audit ist vollständig und durch unabhängige Stichproben (Cell E) bestätigt.
Es gibt **keine** Belege gegen die Identität des Upstreams, gegen die Root-Lizenz (Apache-2.0)
oder für versteckte Kosten auf dem **lokalen, accountlosen** Pfad.

### HF-02-Integration: **BLOCK bis zur Erfüllung der Gate-Bedingungen in §6**

Eine Integration in die UGC Production Engine ist **nicht** unbedingt freigegeben.
Gating sind insbesondere: HIGH-CVE-Triage (`ws`, `tar`), Owner-Entscheidung zum Pin-Artefakt
(Release `v0.10.46` vs. Source-Pin `a8f4367`), Lizenzinventur der Dritt-Artefakte,
Erzwingung der Free-only-/Offline-Whitelist (inkl. Telemetrie-Opt-outs), und ein
STOP-/Queue-/Budget-konformer, isolierter Runtime-Entwurf.
Alle Cloud-/Account-/Paid-Pfade bleiben **BLOCK** (unbekannte Kosten = BLOCK, fail-closed).

Diese Unterscheidung ist verbindlich: „Audit PASS-WITH-CONDITIONS" ≠ Produktionsfreigabe.

---

## 2. Verifizierte Ausgangslage (Parent)

| Prüfung | Ergebnis |
|---|---|
| `origin/main` lokal = GitHub-`main` = behaupteter SHA | `f5025c57ac068ea0a77720d1382e4be44bf04e7d`, Exit 0 |
| Main-CI | Run 49647739687, `success`, Head-SHA = `f5025c5…` |
| PR #143 | OPEN, Draft, Head `feature/second-production-quality` — **nicht verändert** |
| Haupt-Checkout | HEAD `5e8f8a40f8762f2e4160d148aabaa8f57f7bca0f`, stark dirty (~295 Porcelain-Zeilen), Stashes vorhanden — **nicht verändert** (nur read-only `rev-parse`/`status` durch Parent) |
| HyperFrames in `origin/main` | keine Treffer (`git grep -i hyperframe origin/main` leer) — Greenfield-Integration |
| Worktree | neu erstellt von `origin/main`, Branch `audit/hf-01-hyperframes-security` |

---

## 3. Upstream-Identität und Pin (Cell A, bestätigt E)

- Kanonisches Repo: `github.com/heygen-com/hyperframes`, `isFork=false, archived=false, disabled=false`, Default-Branch `main`, Homepage `hyperframes.studio`, Org HeyGen. Abgrenzung zu `hyperframes-launches` (Kompositionen) und `hyperframes-community-skills` (Community, `master`) in Cell A dokumentiert.
- Pin `a8f4367677039bba860f8a01b99f10af356b3a24`: Autor Miguel Ángel, `2026-12-15T21:14:52Z`, Tree `449c3e69904d7770043d4a232d05c7c16a21784e`, liegt auf `main`, GitHub-Signatur `verified=true`.
- **Release ≠ Pin:** Tag/Release `v0.10.46` → `3eaf9df9fe76660a16ca1715b683817d8ee8c83e` (published `2026-12-15T11:08:02Z`, lightweight Tag). Der Pin liegt **12 Commits danach** (`compare` ahead_by=12) und entspricht **keinem npm-Artefakt**, obwohl die Versionsnummern im Tree noch `0.10.46` lauten. npm `latest=0.10.46` für `hyperframes`/`@hyperframes/*` (Stichprobe, Cell A/B/E). `@hyperframes/cli` existiert auf npm nicht (E404) — CLI ist das unscoped Paket `hyperframes`.
- **Drift-Beweis:** Zum Stand 2026-12-15T21:37:14Z war `main` bereits auf `30545857db2c7aa7f423e45d57d28b39428b9e11` weitergezogen (3 Commits hinter Pin→main, `compare` ahead_by=3). Floating-`main`-Pins sind damit nachweislich ungeeignet. Cell E hatte dies zunächst aus einem stale Clone falsch mit „0 Commits" berichtet; in Reparaturrunde 1 per GitHub-API korrigiert (s. Cell-E-Errata).
- Root-`LICENSE`: Apache-2.0, Blob `ae06b37e1c5116ccfaa615ac25ec1aabf5658d8c`, 10763 Bytes, **SHA256 `4259155fb06f127687ee7b0a8a3682d45132db0f2da26cbc0b7a2d1e796436b8`** (Cell A; Cell E unabhängig nachgerechnet, match). Keine Root-`NOTICE`. `SECURITY.md` vorhanden; `SUPPORT.md`/`GOVERNANCE.md` fehlen (BDFL laut `CONTRIBUTING.md`).
- Inkonsistenz: nur `packages/cli` + `packages/share` deklarieren `license: Apache-2.0` in `package.json`; die übrigen Hauptpakete (und npm `@hyperframes/*`) ohne Lizenzfeld. Die Root-LICENSE muss in HF-02 explizit mitgeführt und im Tarball geprüft werden (Bedingung C2 in Cell A).

---

## 4. SBOM, Abhängigkeiten, CVEs (Cell B, bestätigt E)

- **Manager/Locks am Pin:** kein `packageManager`-Feld; `engines.bun = 1.4.4`; Workspaces `packages/*`. Primäres Lockfile `bun.lock` (272429 B) + separates `packages/studio/frontend/bun.lock` (außerhalb Root-Workspaces — Ownership-Lücke) + 4 npm-Locks in Registry-/Runtime-Verzeichnissen.
- **Zähler (aus Root-`bun.lock`):** 1021 eindeutige `name@version` = **16 interne** `@hyperframes/*` + **1005 externe**. **1090/1090 externe Einträge mit sha512-Integrity, 0 ohne.** SBOM: `sbom-hyperframes.spdx.json` (SPDX-2.3, 1021 Packages, Parent + Cell E validiert).
- **Lizenzabdeckung der SBOM:** nur 55 Pakete mit ableitbarer Lizenz (aus den npm-Locks), **950 × `NOASSERTION`** — `bun.lock` führt keine Lizenzen. Das ist eine Inventur-Lücke, kein Beweis für falsche Lizenzen und kein Freifahrtschein (s. §5).
- **OSV (api.osv.dev, npm, read-only):** Cell B: 1056 Queries beantwortet, **15 gematchte Paket(version)en, 44 Vulnerability-Einträge, 38 eindeutige IDs**. Cell E hat die Vollständigkeit nicht wiederholt, aber `ws`/`tar`/`esbuild` per korrekter POST-Abfrage (`/v1/query`) eigenständig reproduziert (nach Korrektur der anfangs falschen GET-Methode, s. Errata).
- **Auffälligste Treffer:**
  - `ws@8.22.1` und `ws@8.22.2` — **GHSA-37g9-w4hg-h9qr, CVSS 3.1 7.5 HIGH, Fix ≥8.23.0** (Root-`bun.lock` + beide Lambda-Runtime-Locks).
  - `tar@7.5.22` (nested unter `onnxruntime-node`; Root-direkt ist `tar@8.1.6` unauffällig) — **23 GHSA-IDs, inkl. HIGH, Fixes teils erst in 8.0.0**.
  - `esbuild@0.27.7` (nested) — GHSA-g7r4-m6w7-qqqr, LOW, Fix 0.28.1.
  - Weitere OSV-Matches u. a.: `fast-xml-parser@5.12.0`, `minimatch@9.0.9/10.2.5`, `glob@10.5.0`, `semver@6.3.1/7.8.0/7.8.5`, `uuid@8.3.2/9.0.1`, `cross-spawn@7.0.6`, `css-what@6.2.2` (Details + IDs in Cell B §7).
- **Integritäts-Stichprobe:** 10/10 `npm view`-`dist.integrity` == Lockfile-Integrity (Cell B); alle `resolved`-URLs `registry.npmjs.org`. Keine fremde Registry beobachtet.
- **Supply-Chain-Fläche (statisch):** `trustedDependencies` (`esbuild`, `ffmpeg-static`, `lefthook`, `puppeteer`), `prepare`-Skripte (Root `lefthook install`, `packages/share` Build), Binary-/Downloadlastige Pakete (`puppeteer`/Chromium-Download, `@sparticuz/chromium`, `ffmpeg-static`, `sharp`, `onnxruntime-node`). Jede Installation in HF-02 muss diese Lifecycle-Skripte einzeln freigeben — HF-01 hat **nichts** installiert oder ausgeführt.

> Exploitbarkeit wurde in HF-01 nicht getestet (statisches Audit). „Keine Treffer" wurde nirgends behauptet; die OSV-Liste ist eine Momentaufnahme (2026-12-15) und veraltet mit jeder neuen Advisory.

---

## 5. Lizenz-Drittrechte (Cell A §4.3, Cell B, Cell E (c))

- Root-Code und CLI/Engine unter Apache-2.0 (mit §3-Vorbehalt).
- Die Registry (`registry/blocks/*`, `skills/`) enthält Drittmaterial mit eigenen Bedingungen, u. a. **GSAP Standard License** (laut `CREDITS.md` „not an OSI open-source licence"), SIL OFL 1.1, MIT, MPL-2.0, CC-BY-4.0, Unicode V3, ODbL/CC-BY-Kartenmaterial und Assets mit Vermerk „Origin to be confirmed". Unter `skills/` liegen keine eigenen LICENSE-Dateien.
- **Folge:** Engine/CLI-Nutzung ≠ Freigabe zur Übernahme beliebiger Blöcke, Templates, Skills oder Assets. Pro übernommenem Artefakt ist eine eigene Lizenzinventur Pflicht; ungeprüfte Übernahme = **BLOCK** für dieses Artefakt. Die von Cell A gelesenen Usage-Beacon-Anweisungen in Skills sind vor jeder Ausführung sicherheitszureviewen (sie wurden in HF-01 nur gelesen, nie ausgeführt).

---

## 6. Runtime, Offline, Hardware, Security-Oberfläche (Cell C, Cell D, Cell E (d)/(e))

- **Versionen:** Upstream verlangt Node `>=22.19.0` (README: „Node.js 22.19+ and FFmpeg"), keine `<23`-Obergrenze kodifiziert. UGC verlangt `>=22.23.4 <23` (lokal verifiziert: Node v22.23.5, FFmpeg 7.1.5, Chromium unter `/usr/bin/chromium`). HF-02 muss Node 22.23.x hart erzwingen und die Upstream-Untergrenze nicht als UGC-Kompatibilität missdeuten.
- **Pflichtkomponenten:** FFmpeg **und** ffprobe (Preflight fail-closed, `preflight.ts`), ein verifizierbarer Headless-Browser (fail-closed ohne Browser, `browserManager.ts:313-316`; lieferbar per Env `HYPERFRAMES_BROWSER_PATH` / `PRODUCER_HEADLESS_SHELL_PATH` / `PUPPETEER_EXECUTABLE_PATH`, Cache oder `browser ensure` mit gepinnter `chrome-headless-shell 158.0.8127.107`).
- **Offline ist der Ausnahme-Default, nicht der Normalfall:** (a) Setup (Deps via npm/bun, Browser-Download) ist online. (b) Das Rendern selbst ist nur dann offline, wenn Kompositionen **ausschließlich lokale Assets** referenzieren und Telemetrie/Update-Check/Auto-Install abgeschaltet sind. Beispiele/Templates nutzen by-design CDN-/Netz-Referenzen (GSAP via jsdelivr, Google Fonts, Registry-`url`, `catalog`/`add` mit Netz-Fetch).
- **Telemetrie-Widerspruch (aufgelöst durch Cell E):** PostHog ist defaultmäßig aktiv (`POSTHOG_HOST = "https://us.i.posthog.com"`, direkter HTTP-Transport laut Cell D; kein PostHog-SDK-Paket, kein Datadog/Sentry-SDK belegt). Die Opt-out-Schalter existieren im Code (`HYPERFRAMES_NO_TELEMETRY`, `DO_NOT_TRACK`, `HYPERFRAMES_NO_UPDATE_CHECK`, `HYPERFRAMES_NO_AUTO_INSTALL`, `HYPERFRAMES_SKIP_SKILLS`, `HYPERFRAMES_NO_OPTIONAL_INSTALL` u. a., Cell D §4 / Cell E Stichprobe), sind aber **opt-in**. Ohne sie ist jede „offline"-Behauptung falsch. HF-02 muss die Opt-outs zentral im Free-only-Guard setzen und Egress (z. B. `PRODUCER_RESTRICT_PAGE_NETWORK=true` + Netzfilter) erzwingen.
- **Hardware:** Es existieren **keine** belegten numerischen Mindestanforderungen (RAM/CPU/GPU) am Pin. Belegt ist nur Skalierungslogik (GPU-Budget aus System-RAM, `browserManager.ts`). Jede Hardwareaussage für das UGC-Zielgerät (inkl. Termux/Android) ist in HF-02 per Benchmark zu erzeugen — HF-01 liefert bewusst keine Zahlen.
- **Ausführungsoberfläche:** Kompositionen sind HTML/JS und werden by design im Headless Chrome ausgeführt. Belegt: Sandbox-Policy mit Env-Override und Restart-Fallback (`chromeSandbox.ts` — im Root-/Container-Betrieb ggf. `--no-sandbox`, sicherheitsrelevant), deterministische Launch-Flags, Path-Safety-Helfer (`safePath.ts`). Nicht belegt/entworfen: Blockierung von Remote-Skripten aus Kompositionen durch das Tool selbst. HF-02 muss fremde Kompositionen als **codeausführenden, nicht vertrauenswürdigen Input** behandeln (Sandbox-Frischer-Prozess/Container, kein Netz, keine Secrets im Env, Ausgabepfade strikt unter einem Arbeitsverzeichnis, STOP-Gate **vor** jedem Dispatch — §8).
- **Determinismus:** Seek-basiertes Rendering, virtueller Clock, Pre-Extraction und Autorisierungs-Lint sind im Code/Vertrag belegt; dokumentierte Ausnahmen (z. B. Motion Blur, lazy Tweens) und Maschinenunterschiede bleiben. Ein Gesamt-sha256-Manifest der Ausgabe ist Upstream-Lücke → HF-02 muss Hashes selbst erzeugen (Eingabe-Bundle + Ausgabe).

---

## 7. Free-only-Matrix (Cell D — Auszug, vollständig dort §5/§6)

**Konditional erlaubt (nur mit allen Auflagen aus §6: Opt-outs, `--local-only`, lokale Assets, Egress-Kontrolle, keine Keys/Logins):**
lokales `render`, `preview` (lokal/embedded), lokaler Browser-Editor-Export, `check`/`lint`/`snapshot`/`present`/`play`, `beats`, `normalize-audio`, `media-treatment`, Kokoro-`tts`, lokale `transcribe`, lokales `remove-background`, `media-use --local-only`/`--provider kokoro`/bundled, `audio` default/`fast` + Single-Layer, `templates list`, `capture --local-file --skip-vision` nur mit komplett lokalen Assets.

**BLOCK — in HF-02 nicht verdrahten (kein stiller Fallback auf diese Pfade):**
`cloud render/list/get/delete`, `billing` (Stripe-Checkout), `auth login/status/logout`, CLI-/Studio-`share`, `publish`, `feedback --file-issue`, `events`/Feedback/Telemetrie-Senden, `media-use` ohne erzwungenes `--local-only` (inkl. HeyGen-Voices/Avatars, `audio --quality best`/API-Provider, Avatar-Credits), `capture <URL>`/Vision-APIs, `templates pull`, `figma`, `usage`, `lambda *` (AWS), `cloudrun *` (GCP, Billing erforderlich), Vercel-/Cloudflare-/Modal-Deploy-Templates, Studio-App (Browser/Desktop inkl. Cloud-Export/Pro-Features) als Produktionspfad, Hosted-MCP (`mcp.heygen.com`) und Chat-Connectors (Claude/ChatGPT/Grok).

**Unknown-Cost-BLOCKs (U-01…U-14 in Cell D):** u. a. Cloud-Render-Preis pro Lauf, Studio-App-Binary/-Tarife, Hosted-MCP-Beta, Publish-/Share-Uploadbedingungen, HeyGen-Medien-Credits, externe AI-Anbieter, AWS/GCP/Vercel/Cloudflare/Modal-Infrastruktur und Erst-Downloads. Website-Marketing („Free plan", „5,000 credits", „no watermark") wurde in HF-01 **nicht** als Kostenbeweis akzeptiert; ein Wasserzeichen im lokalen Render-Code wurde nicht gefunden (`enable_watermark` nur in generierten Cloud-API-Typen).

---

## 8. UGC-Passform-Vorgaben für HF-02 (aus Cell C §7 + Cell D §6)

1. **Eine Queue, eine Engine, ein STOP, ein Budget.** HyperFrames läuft als isolierte Rendering-Runtime hinter der bestehenden Job-/Queue-Schicht. Kein zweiter Scheduler, keine Schatten-Engine.
2. **STOP/Kill-Switch vor jedem Nebeneffekt:** Das bestehende STOP-Gate (`src/stop-gate.ts` am `origin/main`-Pin) muss vor Dispatch und vor jedem Render-/Retry-Versuch geprüft werden; bei STOP kein Prozessstart, kein Resume ohne Freigabe. Die HF-02-Schnittstelle muss diesen Prüfzeitpunkt explizit vorsehen (Adaptervertrag, HF-02 — in HF-01 nicht implementiert).
3. **Kein direkter Main-Eingriff, kein Prod-DB-Zugriff** aus der Render-Runtime; Ergebnisse (MP4 + Hashes + Evidence-JSON) werden als Artefakte an die Engine zurückgegeben.
4. **Kleinstmögliche Oberfläche:** CLI/Producer-Paket am gepinnten Artefakt als Subprozess/Web-Gateway-Ersatz nur mit Whitelist (§7), hartem Env-Guard (Opt-outs, keine Provider-Keys), Netz-Egress-Verbot für Renders und Ressourcenlimits (Timeout, Parallelität, Dateigrößen). Die Rendering-Engine selbst (`@hyperframes/engine`) ist nicht der Einstiegspunkt für UGC.
5. **Versionierung:** Node 22.23.x festzurren; FFmpeg/ffprobe- und Chromium-Versionen im Evidence-JSON festhalten.

---

## 9. Gate-Bedingungen für HF-02 (alle vor Implementierungsbeginn zu erfüllen)

| # | Bedingung | Schwere |
|---|---|---|
| G1 | **Pin-Artefakt entscheiden + hashen:** Entweder Release `v0.10.46` (`3eaf9df…` + npm-`dist.integrity`/`shasum`) **oder** Source-Pin `a8f4367…` mit eigener Build-/Hash-Evidenz. Kein Floating-`main`. Der 12-Commits-Delta (Release→Pin) ist vor Verwendung des Release-Artefakts zu diffen (die HF-01-SBOM/CVE-Aussagen gelten für `a8f4367`). | BLOCK bis Entscheidung |
| G2 | **HIGH-CVEs triagiert:** `ws ≥8.23.0`, `tar@7.5.22`-Pfad (nested `onnxruntime-node`) beseitigt oder betroffener Codepfad nachweislich nicht erreichbar — per Upstream-Fix, gepinntem Override oder Ausschluss mit Re-Audit der SBOM. Übrige OSV-Matches (15 Pakete) mit Fix-Plan. | BLOCK für Produktionsintegration; isolierter Prototyp nur ohne Netz-Exposure der betroffenen Dienste und mit dokumentierter Triage |
| G3 | **Dritt-Lizenzinventur** pro übernommenem Block/Template/Skill/Asset (GSAP-Standard, OFL, MPL, CC-BY, ODbL, „origin tbc" u. a.); Root-Apache-Lizenz physisch mitführen; Tarball-LICENSE in HF-02 prüfen. | BLOCK pro Artefakt |
| G4 | **Free-only-Guard:** zentrale Env-Opt-outs (Telemetrie/Update/Auto-Install/Skills), `--local-only`-Zwang, vendored/gemirrored Assets & Fonts (keine CDN-Laufzeitreferenzen), Egress-Sperre für Renders, keine Credentials im Prozess-Env, fail-closed bei jedem Cloud-/Account-Pfad (§7 BLOCK-Liste als Deny-Tests). | BLOCK |
| G5 | **Sandbox-/STOP-Vertrag:** fremde Kompositionen nur in frischem, netzlosem Prozess/Container ohne Secrets; `--no-sandbox` nur begründet + kompensiert; STOP-Gate vor Dispatch/Render/Retry; Ausgabepfade kanonisiert unter Arbeitsverzeichnis; Eingabe-/Ausgabe-sha256 im Evidence-JSON. | BLOCK |
| G6 | **Hardware-Benchmark** auf dem Zielgerät (keine Zahlen aus HF-01 übernehmen); Ressourcenlimits aus Messung ableiten. | BLOCK für Kapazitätszusagen |
| G7 | **OSV-/SBOM-Refresh** zum HF-02-Pin-Zeitpunkt (Advisories altern schnell; die HF-01-Liste ist Stand 2026-12-15). | Auflage |
| G8 | **Getrennte Freigaben:** Commit/Push/Draft-PR der HF-01-Artefakte und jeder Start von HF-02 benötigen ausdrückliche Owner-Freigabe. Keine Deployments, keine Prod-DB-Änderungen, keine Live-Publikationen, keine Paketinstallationen ohne diese Freigabe. | BLOCK bis Freigabe |

---

## 10. Evidence-Index

| Artefakt | SHA256 / Validierung |
|---|---|
| `cell-a-upstream-license.md` (452 Zeilen) | `ddb8bfee0bf1060f40bafb6689839e98f0f989a7080b0f1306de757ad635390b` |
| `cell-b-sbom-cve.md` (681 Zeilen) | `0c007e987ce4a026cc2286361cd4c30d401ce497cb73af1d89dcc091a0311c8f` |
| `cell-c-runtime-offline.md` (228 Zeilen) | `67cec7aacc856719c2894df5714e9abbf559d52d1d7ca3d3f142ccc9769a70d4` |
| `cell-d-cost-freeonly.md` (531 Zeilen) | `b479c314394ab4599efaaea8a57acfe475f5497ad48503822bae2fa47a478f3c` |
| `cell-e-verification.md` (101 Zeilen, nach R1) | `81fb1bde07207e8eec7913893ab51b02badfc9033b2a6131ecc8a89db9d0d8d6` |
| `sbom-hyperframes.spdx.json` (SPDX-2.3, 1021 Packages) | `b2149c97de61a41443e9138f19bc0ad659a0ec866b311cb3dc1899ffbf14823a` (JSON valide, Parent + Cell E) |
| Upstream-Root-`LICENSE` am Pin | SHA256 `4259155fb06f127687ee7b0a8a3682d45132db0f2da26cbc0b7a2d1e796436b8` (Cell A + E) |

Modelle (Policy `docs/planning/WORKFORCE_MODEL_POLICY.md`, via `tools.opencode.models` verifiziert: `active`, Kosten 0, explizit „Free"): Cell A `opencode/muse-ember-1.1-free`, Cell B `opencode/iceman-free`, Cell C `opencode/flint-v1.1-free`, Cell D `opencode/deepseek-v4.1-flash-free`, Cell E ursprünglich `opencode/seaglass-alpha-free` (**nicht verfügbar**, Startfehler ohne Paid-Fallback) → `opencode/nemotron-3.5-lightning-free`. Parent: `opencode/muse-ember-1.1-free` (Session-Modell).

**Eingehaltene Verbote:** kein Commit/Push/Merge/Deploy, keine Installation (UGC oder global), keine Ausführung von Upstream-Code, kein Rendering, keine Prod-DB, keine Live-Aktionen, keine Secrets in Reports (Cell-E-Scan über `docs/audit/hf-01/*`: keine Treffer; Cell D redigiert den PostHog-Konfigurationswert), Haupt-Checkout/PR #143/Recovery-Snapshots unverändert.

---

## 11. Nächste Aktion

1. **Owner-Entscheidung zu G1** (Pin-Artefakt: Release `3eaf9df…`/`v0.10.46` vs. Source-Pin `a8f4367…`) und **G2** (CVE-Strategie). Ohne sie kein HF-02-Start.
2. **Ausdrückliche Freigabe** für Commit/Push/Draft-PR der vorliegenden HF-01-Artefakte (Branch `audit/hf-01-hyperframes-security`, aktuell nur untracked `docs/audit/hf-01/*`; `.mece/SYNTHESIS.md` im Worktree ist die MECE-Wellensynthese zu HF-01 und ersetzt im Branch-Kontext die `origin/main`-Fassung vom R2–R4-Stand — per Git-Historie wiederherstellbar).
3. Danach HF-02 (Adaptervertrag) ausschließlich entlang §7-Whitelist, §8-Passform und §9-Gates — mit OSV-/SBOM-Refresh (G7) zum dann gültigen Pin.

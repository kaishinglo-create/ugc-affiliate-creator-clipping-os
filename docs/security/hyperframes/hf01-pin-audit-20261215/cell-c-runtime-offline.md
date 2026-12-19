# Statischer Auditbericht — HF-01 Cell C: Runtime / Offline-Fähigkeit / Hardware / Security-Oberfläche der HyperFrames Render-Pipeline

- Task-ID: HF-01-C
- Audit-Pin: `a8f4367677039bba860f8a01b99f10af356b3a24`
- Repo-Auswertung: `/tmp/opencode/hf01-upstream-c` (Pin-Checkout, Lesezugriff)
- Haupt-Arbeitskopie (UGC-Kontext, Lesezugriff): `/tmp/opencode/hf01-hyperframes`
- Datum: 2026-12-15
- Durchführung: statisches Audit. Keine Installation, kein Ausführen, kein Rendering von HyperFrames-Code; keine Änderung außer dieser eine Datei.

## 1. Method & Ausführungsumgebung

| Befehl / Quelle | Exit Code | Ergebnis |
|---|---|---|
| `git ls-remote https://github.com/heygen-com/hyperframes` | 0 | Pin bestätigt: `a8f4367677039bba860f8a01b99f10af356b3a24` |
| `git rev-parse HEAD` im Pin-Checkout | 0 | `a8f4367677039bba860f8a01b99f10af356b3a24` |
| `node -v` | 0 | `v22.23.5` |
| `ffmpeg -version` | 0 | FFmpeg `7.1.5-0+deb13u1` |
| `command -v chromium` | 0 | `/usr/bin/chromium` |
| Manifest-Auswertung (`node -e "require(...)"` für `engines`/Dependencies) | 0 | Werte wie unten |

Ausführungsumgebung (beobachtet): Linux x86_64, Node `v22.23.5`, FFmpeg `7.1.5`, Chromium unter `/usr/bin/chromium`.

Ausgewertete Quellen (Pfad:Zeile bzw. Datei):
- Root-Manifest: `package.json:111-112`
- Paket-Manifests: `packages/cli/package.json:110-111`, `packages/engine/package.json:153-154`, `packages/producer/package.json:129-130`, `packages/aws-lambda/package.json:116-117`, `packages/gcp-cloud-run/package.json:92-93`
- README: `README.md:129`, `README.md:42`, `README.md:272`
- Determinismus-Doc: `docs/concepts/determinism.mdx:6`, `docs/concepts/determinism.mdx:27-33`, `docs/concepts/determinism.mdx:85`, `docs/concepts/determinism.mdx:102`, `docs/concepts/determinism.mdx:109`, `docs/concepts/determinism.mdx:134`
- Chrome-/Sandbox-Code: `packages/core/src/chromeSandbox.ts:3`, `packages/core/src/chromeSandbox.ts:55-66`, `packages/core/src/chromeSandbox.ts:114-120`, `packages/engine/src/services/browserManager.ts:1221-1228`, `packages/engine/src/services/browserManager.ts:1298-1301`, `packages/engine/src/services/browserManager.ts:1366`, `packages/engine/src/services/browserManager.ts:1372-1380`, `packages/engine/src/services/chromeHostCeiling.ts:35-36`, `packages/engine/src/services/chromeHostCeiling.ts:208-212`
- Browser-/Preflight-Code: `packages/cli/src/browser/manager.ts:63`, `packages/cli/src/browser/manager.ts:799-800`, `packages/cli/src/browser/manager.ts:433`, `packages/cli/src/browser/preflight.ts:180`, `packages/cli/src/browser/preflight.ts:221`
- Virtual-Clock-Code: `packages/producer/src/services/fileServer.ts:230`
- Registry-/Remote-URL-Code: `packages/core/src/registry/types.ts:25-26`, `packages/core/src/gsapCdn.ts:1-2`, `packages/core/src/runtime/compositionLoader.ts:97-102`, `packages/core/src/generators/hyperframes.ts:157-158`
- Path-Safety-Code: `packages/core/src/safePath.ts:138`, `packages/core/src/safePath.ts:164`, `packages/core/src/safePath.ts:189`
- Changelog-IntegritätsBelege: `docs/changelog.mdx:2375`, `docs/changelog.mdx:4727`, `docs/changelog.mdx:894`, `docs/changelog.mdx:9972`, `docs/changelog.mdx:11535`, `docs/weekly-updates.mdx:1650`

Begriffsdisziplin: **Fakt** = durch statische Code-/Dokument-Lektüre belegt; **Annahme** = logische Folgerung aus Belegen; **Lücke** = kein statischer Beleg gefunden (als offener Prüfpunkt für HF-02).

---

## 2. Runtime-Anforderungen

| # | Befund | Typ | Beleg |
|---|---|---|---|
| R1 | README nennt als Requirements: „Node.js 22.19+ and FFmpeg." | Fakt | `README.md:129` |
| R2 | Root-Manifest verlangt `bun 1.4.4` (engines) | Fakt | `package.json:111-112` |
| R3 | `@hyperframes/cli` verlangt `node >=22.19.0` | Fakt | `packages/cli/package.json:110-111` |
| R4 | `@hyperframes/engine` verlangt `node >=22.19.0` | Fakt | `packages/engine/package.json:153-154` |
| R5 | `@hyperframes/producer` verlangt `node >=22.19.0` | Fakt | `packages/producer/package.json:129-130` |
| R6 | `@hyperframes/aws-lambda` verlangt `node >=22.19.0` | Fakt | `packages/aws-lambda/package.json:116-117` |
| R7 | `@hyperframes/gcp-cloud-run` verlangt `node >=22.19.0` | Fakt | `packages/gcp-cloud-run/package.json:92-93` |
| R8 | `@hyperframes/core`, `@hyperframes/inspector`, `@hyperframes/player`, `@hyperframes/sdk`, `@hyperframes/share`, `@hyperframes/parsers`, `@hyperframes/lint`, `@hyperframes/shader-transitions`, `@hyperframes/studio`, `@hyperframes/studio-server`, `@hyperframes/sdk-playground` tragen keine `engines`-Angabe | Fakt (Manifest-Auswertung aller `packages/*/package.json`) | siehe R3-R7 als Gegenprobe |
| R9 | Preflight: „FFmpeg is required to encode video." | Fakt | `packages/cli/src/browser/preflight.ts:180` |
| R10 | Preflight: „FFprobe is required to probe media assets." | Fakt | `packages/cli/src/browser/preflight.ts:221-224` |
| R11 | Für den Render wird ein Chrome bzw. chrome-headless-shell benötigt; fehlt ein verifizierter Browser, bricht der Start fail-closed mit „No verified browser to render with" | Fakt | `packages/engine/src/services/browserManager.ts:313-316` |
| R12 | UGC-Scope verlangt `node >=22.23.4 <23` (Haupt-Arbeitskopie `package.json:28`); Upstream-Pakete verlangen `>=22.19.0` ohne `<23`-Obergrenze | Fakt (Vergleich) | `package.json:28` (UGC), `packages/cli/package.json:111` (Upstream) |
| R13 | Lokale Node-Version `v22.23.5` erfüllt Upstream `>=22.19.0`; die Upstream-Obergrenze `<23` fehlt | Annahme (lokale Prüfung) | `node -v` → `v22.23.5` |

**Lücken (offen für HF-02):**
- L1: Keine verifizierte Node-Check-Logik im Upstream-Code (kein `engines`-Fail-fast gefunden); die Manifest-Angaben sind advisory bis zur Package-Manager-Validierung.
- L2: Upstream erlaubt durch fehlende Obergrenze Node 23+; UGC verlangt `<23`. Ob Upstream-Code tatsächlich Node 23+ bricht, ist ohne Lauf nicht belegt.

---

## 3. Offline-Fähigkeit

| # | Befund | Typ | Beleg |
|---|---|---|---|
| O1 | Repo-Install nur via bun (`bun.lock` im Root vorhanden; keine `package-lock.json` im Root; weitere Lockfiles nur in Beispielen und im aws-lambda-Runtime-Lock) | Fakt | `bun.lock` (Root), Manifest-Auswertung |
| O2 | CLI-Einheit über npm (`npmjs.com/package/hyperframes`, README:12) und Skills via `npx skills add heygen-com/hyperframes` | Fakt | `README.md:12`, `README.md:118` (npx skills add) |
| O3 | `hyperframes browser ensure` lädt chrome-headless-shell via `@puppeteer/browsers` (Download-URL belegt) | Fakt | `packages/cli/src/browser/manager.ts:799-800` |
| O4 | Puppeteer-Cache-Verzeichnis: `~/.cache/puppeteer/chrome-headless-shell` | Fakt | `packages/cli/src/browser/manager.ts:63` |
| O5 | Browser-Auswahl via Env: `HYPERFRAMES_BROWSER_PATH`, `PRODUCER_HEADLESS_SHELL_PATH`, `PUPPETEER_EXECUTABLE_PATH` (Reihenfolge festgelegt) | Fakt | `packages/engine/src/services/chromeHostCeiling.ts:208-212` |
| O6 | Ohne verifizierten Browser: fail-closed (s. R11) | Fakt | `packages/engine/src/services/browserManager.ts:313-316` |
| O7 | FFmpeg/ffprobe sind Voraussetzung (s. R9/R10); lokal vorhanden (FFmpeg 7.1.5, ffprobe kommt mit FFmpeg) | Fakt + lokal beobachtet | `packages/cli/src/browser/preflight.ts:180,221-224`; `ffmpeg -version` → 7.1.5 |
| O8 | Registry-Items können absolute `https://`-URLs für Asset-Bytes bereitstellen (by design) | Fakt | `packages/core/src/registry/types.ts:25-26` |
| O9 | GSAP kann über CDN nachgeladen werden (GSAP_CDN_BASE_URL jsdelivr) | Fakt | `packages/core/src/gsapCdn.ts:1-2` |
| O10 | Generierte HTML/Frame-Presets referenzieren Google Fonts / jsDelivr (z. B. `skills/hyperframes/assets/frame-presets/creative-mode/frame-showcase.html:7,10`) | Fakt | `skills/hyperframes/assets/frame-presets/creative-mode/frame-showcase.html:7,10` |
| O11 | Deterministische Schriftart-Auflösung lädt Google-Fonts-Stylesheets (googleapis) und cached sie mit Retry | Fakt | `packages/core/src/fonts/deterministicFonts.ts:1955-1959`; `docs/weekly-updates.mdx:1650` |
| O12 | Determinismus-Doc: „No fetching mid-render. Every asset loads before the first frame." | Fakt (Doku) | `docs/concepts/determinism.mdx:31` |
| O13 | Docker-Render-Option: `hyperframes render --docker` (Beispiel in `packages/cli/src/commands/render.ts:46`); Render-Dockerfile vorhanden | Fakt | `packages/cli/src/commands/render.ts:46`; `packages/cli/src/docker/Dockerfile.render` |
| O14 | Docker pins Chromium-Version („The renderer image uses Chrome 158, matching the CLI's managed browser") | Fakt | `docs/deploy/gcp-cloud-run.mdx:34`; `packages/engine/src/services/chromeHostCeiling.ts:35` (Chrome 158.0.8127.107) |

**Lücken (offen für HF-02):**
- L3: Kein statischer Beleg, ob ein Render ohne Netz möglich ist, sobald FFmpeg, ffprobe, einen Browser (Env/Cache) und alle Asset-Quellen (Dateien/-Cache) vorliegen. Nur die Policy „kein Fetch mid-render" ist belegt.
- L4: Kein Beleg dafür gefunden, dass Google-Fonts für Offline-Render substituiert werden können (kein file-backed Override gefunden; `docs/weekly-updates.mdx:1650` sagt nur „Large local fonts stay file-backed" — also ist das Modell „große lokale Fonts bleiben file-backed" belegt, aber nicht die Offline-Umgebungsvoraussetzung).
- L5: CLI-Einheit via npm/npx setzt eine Registry-Abhängigkeit beim ersten Aufruf (npx-Download); im Repo selbst existiert kein npm-Install-Pfad (bun-only).

---

## 4. Hardware

Keine belegten numerischen Mindestanforderungen (CPU-Kerne, RAM-GB, GPU) in Upstream-Dokumentation, `engines`- oder Preflight-Code. Belege aus Prozess- und Skalierungslogik:

| # | Befund | Typ | Beleg |
|---|---|---|---|
| H1 | „Preview must draw each frame in real time; render can take as long as it needs to capture the same frames." | Fakt (Doku) | `docs/guides/performance.mdx:8` |
| H2 | GPU-Memory-Budget skaliert mit System-RAM (`total < 4096` → 512 MB; sonst `min(RAM/2, 16384)`) | Fakt (Code) | `packages/engine/src/services/browserManager.ts:1221-1228` |
| H3 | `--force-gpu-mem-available-mb=<budget>` und Low-Memory-Flags (`--js-flags=--max-old-space-size=...`) werden gesetzt | Fakt (Code) | `packages/engine/src/services/browserManager.ts:1307` (Budget-Flag in den Args), `packages/engine/src/services/browserManager.ts:1231-1236` |
| H4 | Keine feste Hardware-Anforderung dokumentiert (keine Treffer für „requires at least", „minimum RAM", „GB" in Docs/Manifesten) | Lücke (kein Beleg) | Suche über `docs/`, `README.md`, `packages/*/package.json` |
| H5 | Keine dedizierte GPU-Anforderung; WebGL/WebGPU reicht über SwiftShader/CPU-Pfade (Software-GPU-Modus mit `--disable-gpu`) | Annahme aus Code (Software-Fallback belegt) | `packages/engine/src/services/browserManager.ts:1259`, `packages/engine/src/services/browserManager.ts:1363-1366` |

**Lücke (offen):** keine belegten Hardware-Mindestanforderungen; ohne Lauf keine Performance-/Ressourcen-Nachweiswerte.

---

## 5. Security-Oberfläche

### 5.1 Chrome-Sandbox-Policy

| # | Befund | Typ | Beleg |
|---|---|---|---|
| S1 | `NO_SANDBOX_ARGS = ["--no-sandbox", "--disable-setuid-sandbox", "--no-zygote"]` | Fakt | `packages/core/src/chromeSandbox.ts:3` |
| S2 | Standard: Sandbox an; ausnahmslos aus, wenn Host nicht sichtbar sinnvoll saniert (root, serverless, Container, blockierte Userns) | Fakt | `packages/core/src/chromeSandbox.ts:33-53`, `packages/core/src/chromeSandbox.ts:55-59` |
| S3 | Override via `HYPERFRAMES_CHROME_SANDBOX=0|1` | Fakt | `packages/core/src/chromeSandbox.ts:55-59` |
| S4 | Fallback: nach gescheitertem Sandbox-Start wird ohne Sandbox neu gestartet; bei bekannter Sandbox-Verweigerung wird der Fallback dauerhaft aktiv; `HYPERFRAMES_CHROME_SANDBOX=1` verhindert Retry | Fakt | `packages/core/src/chromeSandbox.ts:61-66`, `packages/core/src/chromeSandbox.ts:66-96`, `packages/core/src/chromeSandbox.ts:114-120` |
| S5 | `--no-sandbox`-Flags werden aus Args entfernt und beim Fallback wieder eingefügt | Fakt | `packages/core/src/chromeSandbox.ts:66-68` |

### 5.2 Deterministische Launch-Flags (Render-Pipeline)

| # | Befund | Typ | Beleg |
|---|---|---|---|
| S6 | Text-/Color-Rendering-Pinning: `--font-render-hinting=none`, `--disable-lcd-text`, `--force-color-profile=srgb`, `--force-device-scale-factor=1` | Fakt | `packages/engine/src/services/browserManager.ts:1298-1301` |
| S7 | Bei Software-GPU: `--disable-gpu-compositing`, `--disable-gpu` | Fakt | `packages/engine/src/services/browserManager.ts:1363-1366` |
| S8 | BeginFrame-Modus: `--deterministic-mode`, `--enable-begin-frame-control`, `--run-all-compositor-stages-before-draw`, `--disable-threaded-animation`, `--disable-checker-imaging`, `--disable-image-animation-resync` | Fakt | `packages/engine/src/services/browserManager.ts:1372-1380` |
| S9 | Screenshot-Modus: `--disable-partial-raster` (Wiederholtes Zeichnen von Tile-Grenzen verhindern) | Fakt | `packages/engine/src/services/browserManager.ts:348` |
| S10 | BeginFrame-Flags werden aus Screenshot-Modus gestrippt (z. B. wegen hängengezogenen Compositor-Warte) | Fakt | `packages/engine/src/services/browserManager.ts:330-348` |

### 5.3 Pfad-/Dateisicherheit

| # | Befund | Typ | Beleg |
|---|---|---|---|
| S11 | `isSafePath(base, resolved)`, `realPathWithin(base, target)`, `resolveWithinProject(base, relativePath)` | Fakt | `packages/core/src/safePath.ts:138`, `packages/core/src/safePath.ts:164`, `packages/core/src/safePath.ts:189` |
| S12 | „Static file requests now stay inside their served folders, closing a path traversal gap." | Fakt (Changelog) | `docs/changelog.mdx:9972` |
| S13 | „Prevent symlink path traversal in htmlBundler safePath" | Fakt (Changelog) | `docs/changelog.mdx:11535` |

### 5.4 Remote-/Rich-Content-Policy

| # | Befund | Typ | Beleg |
|---|---|---|---|
| S14 | Komposition-Quell-Attribute dürfen `http://`, `https://`, `//`, `data:`, `#`, `/` sein | Fakt | `packages/core/src/runtime/compositionLoader.ts:97-102` |
| S15 | Registry-Item kann `url` (absolute https) für Asset-Bytes setzen | Fakt | `packages/core/src/registry/types.ts:25-26` |
| S16 | GSAP läuft über CDN (jsDelivr) | Fakt | `packages/core/src/gsapCdn.ts:1-2` |
| S17 | Generierte HTML/Frame-Presets referenzieren Google Fonts/jsDelivr | Fakt | `packages/core/src/generators/hyperframes.ts:157-158`; `skills/hyperframes/assets/frame-presets/creative-mode/frame-showcase.html:7,10` |
| S18 | Fazit: Remote-Skripte/Assets sind durch Design möglich; keine statische Restriktion gefunden | Synthese der obigen Punkte | — |

### 5.5 Fail-closed-Beobachtungen

| # | Befund | Typ | Beleg |
|---|---|---|---|
| S19 | Kein verifizierter Browser → Start bricht fehl | Fakt | `packages/engine/src/services/browserManager.ts:313-316` |
| S20 | FFmpeg fehlt → Preflight-Error „FFmpeg is required to encode video." | Fakt | `packages/cli/src/browser/preflight.ts:180` |
| S21 | FFprobe fehlt → Preflight-Error | Fakt | `packages/cli/src/browser/preflight.ts:221-224` |
| S22 | HyperFrames kennt `--stop` / `--kill-all` für den Preview-Prozess (kein Render-Kill-Gate gefunden) | Annahme (Suche) | `packages/cli/src/commands/preview.ts:19` |

**Lücken (offen für HF-02):**
- L6: Kein statischer Beleg, dass Chrome im Render-Modus ohne `--no-sandbox` läuft (Sandbox-Policy kodiert, aber kein Test/Lauf). Die Präsenz von `--no-sandbox` nur in Test-Fixture-Args (z. B. `packages/engine/src/services/chromeSandbox.test.ts`, `packages/producer/src/services/coreRuntimeBrowser.test.ts`) ist kein produktiver Launch-Beleg.
- L7: Kein Beleg dafür gefunden, dass Remote-Skripte aus Kompositionen blockiert werden (durch Design möglich, s. S14-S18).

---

## 6. Determinismus & Integrität

| # | Befund | Typ | Beleg |
|---|---|---|---|
| D1 | Kernversprechen: „The same composition always produces the same video."; Regeln: keine Wall Clock, kein unseeded Math.random, kein Fetch mid-render, feste Output-Größe, endliche Länge | Fakt (Doku) | `docs/concepts/determinism.mdx:6`, `docs/concepts/determinism.mdx:27-33` |
| D2 | Virtueller Clock `VIRTUAL_TIME_SHIM` wird vor Seiten-Skripten installiert (Date/performance.now/requestAnimationFrame lesen Filmzeit; Math.random und crypto.getRandomValues reseeded pro Seek via mulberry32) | Fakt (Code + Doku) | `packages/producer/src/services/fileServer.ts:230`; `docs/concepts/determinism.mdx` (Zweck) |
| D3 | Frames werden per Integer-Math `time = floor(frame) / fps` behandelt; Animationen/GSAP-Timelines werden seeked, nie gespielt | Fakt (Doku) | `docs/concepts/determinism.mdx:35-60` (Voraussetzungen „What happens on each frame") |
| D4 | Video-Frames werden vorab per FFmpeg extrahiert (kein Live-Seek von `<video>.currentTime`); Extraction-Cache keyed by source path/mtime/size bzw. content SHA-256 | Fakt (Doku + Code-Namen) | `docs/concepts/determinism.mdx:102`; `packages/engine/src/services/videoFrameExtractor.ts`; `packages/engine/src/services/extractionCache.ts` |
| D5 | Autorisierungszeit-Lint: `non_deterministic_code`, `timer_in_composition`, `requestanimationframe_in_composition`, `gsap_infinite_repeat` | Fakt (Doku) | `docs/concepts/determinism.mdx:109` |
| D6 | Ausnahmen von der Determinismus-Vereinbarung: Motion Blur; ein lazy auf den ersten Render gemittelter Zufallswert hängt vom ersten erreichten Frame ab | Fakt (Doku) | `docs/concepts/determinism.mdx` (Parallel-Workers-Abschnitt) |
| D7 | Kein sha256-Manifest für die Gesamtausgabe (MP4) gefunden; Integritäts-Pins belegt für Whisper-Modell (sha256 match), S3-Checksum-Nutzung, Docker-Image-Checksum | Fakt (TeilBelege) | `docs/changelog.mdx:2375`, `docs/changelog.mdx:4727`, `docs/changelog.mdx:894` |
| D8 | Maschinenunterschiede: „Fonts and Chrome versions differ between computers, so a local render can shift by a pixel" | Fakt (Doku) | `docs/concepts/determinism.mdx:134-138` |

**Lücken (offen):**
- L8: Kein statischer Beleg für ein sha256-Manifest aller Render-Ausgaben (Datei oder Dokument gefunden).
- L9: Kein Lauf durchgeführt → keine Pixel-/Byte-Gleichheit verifiziert; die Determinismus-Vereinbarung beruht auf Doku + Code-Struktur.

---

## 7. UGC-Passform (Übergabe an HF-02)

Eintrittspunkte im Pin (aus Manifests/Code):
- CLI: `@hyperframes/cli` (bin `hyperframes`; Commands `render`, `snapshot`, `preview`, `check`, `browser`, `init`, `skills`, …), SDK: `@hyperframes/sdk`, Engine: `@hyperframes/engine`, Producer: `@hyperframes/producer`, AWS-Lambda: `@hyperframes/aws-lambda`, GCP: `@hyperframes/gcp-cloud-run`.

Voraussetzungen für eine isolierte Runtime (HF-02), aus Belegen:
1. Node `>=22.19.0` (besser `>=22.23.4 <23` für UGC-Kompatibilität, s. R12/R13).
2. FFmpeg + ffprobe auf PATH bzw. via Env (FFmpeg-Pfad-Env belegt als Konfigurationsfläche in Preflight).
3. Browser: chrome-headless-shell (Pin 158.0.8127.107) via Env (`HYPERFRAMES_BROWSER_PATH`, `PRODUCER_HEADLESS_SHELL_PATH`, `PUPPETEER_EXECUTABLE_PATH`) oder Cache (`~/.cache/puppeteer/chrome-headless-shell`) oder System-Chrome (in Produktivpfad nur screenshot-Modus ohne BeginFrame).
4. Kein Netz für rein lokale Assets; Remote-Optionen (registry `url`, GSAP-CDN, Google-Fonts-Auflösung) sind explizit opt-in und erfordern Netz.
5. Determinismus: seek-basiert, virtueller Clock, pinned Launch-Flags; für maschinenexakte Reproduzierbarkeit `--docker` (Dockerfile `packages/cli/src/docker/Dockerfile.render`).

Offene Prüfpunkte für HF-02 (keine Belege):
- HF-02-P1: kein Render-Kill-Gate / KILL-Switch-Analog im Upstream (nur preview `--stop`/`--kill-all`).
- HF-02-P2: keine Node-Version-Prüfung im Upstream-Code (kein engines-Fail-fast).
- HF-02-P3: kein sha256-Manifest der Render-Ausgabe.
- HF-02-P4: Chrome-Sandbox-Verhalten im produktiven Launch ohne Lauf nicht verifiziert.

---

## 8. Teil-Urteile

| Bereich | Status | Begründung / Bedingungen |
|---|---|---|
| Runtime | PASS-WITH-CONDITIONS | Node >=22.19.0 (keine <23-Obergrenze) + FFmpeg/ffprobe/Pflicht-Browser belegt; UGC `<23`-Restriktion im Upstream nicht kodifiziert (L1, L2). Bedingung: Node 22.23.x verwenden. |
| Offline | PASS-WITH-CONDITIONS | Repo-Install bun-only (bun.lock); CLI-Einheit npm/npx (Registry-Zugriff beim Aufruf); Browser via Env/Cache/ensure; FFmpeg+ffprobe Pflicht; Remote-Optionen (registry url, GSAP-CDN, Google Fonts) sind by design netzabhängig (L3, L4, L5). Bedingung: lokale Assets vollständig vorliegen bzw. Netz für Remote erlaubt. |
| Hardware | PASS-WITH-CONDITIONS | Keine belegten Mindestanforderungen; Skalierungslogik belegt (GPU-Budget aus System-RAM); keine Performance-Nachweise ohne Lauf (H4, H5-Lücke). |
| Security-Oberfläche | PASS-WITH-CONDITIONS | Sandbox-Policy mit Override/Fallback kodiert; deterministische Launch-Flags kodiert; Path-Safety-Helfer + Changelog-Belege; Fail-closed bei fehlendem Browser/FFmpeg/ffprobe. Bedingungen: Sandbox-Fallback und Remote-Script-Freiheit sind dokumentiert/intentional. |
| Determinismus | PASS-WITH-CONDITIONS | Vertrag, virtueller Clock, seek-basierte Frames, Pre-Extraction, Autorisierungs-Lint belegt; Ausnahmen (Motion Blur, lazy Tween) und Maschinenunterschiede + fehlende sha256-Manifest-Lücke (D8, L8, L9). |
| Integrität | PASS-WITH-CONDITIONS | Teil-Pins belegt (Whisper sha256, S3-Checksum, Docker-Image-Checksum); keine Gesamt-Manifest-Pin. |

Gesamtbewertung: **PASS-WITH-CONDITIONS** — die statische Basis ist stark; die offenen Lücken (L1–L5, L6–L9, HF-02-P1–P4) sind keine Blocker, sondern dokumentierte Prüfpunkte für HF-02. Kein BLOCK.

---

## 9. Output Contract

- Task-ID: HF-01-C
- Agent Name: media-pipeline
- Actual Status: Statisches Audit abgeschlossen; einzige geänderte Datei: `/tmp/opencode/hf01-hyperframes/docs/audit/hf-01/cell-c-runtime-offline.md` (neu erstellt). Keine Code-Änderungen.
- Implemented Changes: keine Implementierung im Upstream; Audit-Report erstellt.
- Modified Files: `/tmp/opencode/hf01-hyperframes/docs/audit/hf-01/cell-c-runtime-offline.md` (neu; Verzeichnis `.../docs/audit/hf-01/` musste für den Datei-Pfad angelegt werden)
- Test Commands: keine (statischer Audit; keine Installation/Ausführung erlaubt). Belege: Evidence Log, Abschnitt 1.
- Exit Codes: keine Test-Cmds; Evidence-Log-Exit-Codes siehe Abschnitt 1.
- Test Results: nicht ausgeführt (kein HyperFrames-Code ausgeführt, per Aufgabenstellung). Statische Belege mit Fakt/Annahme/Lücke-Auswertung.
- Evidence Paths: alle Belege mit `Pfad:Zeile` (Abschnitte 1–7, Tabellen).
- Remaining Findings: L1–L5, L6–L9, HF-02-P1–P4 (Abschnitte 2, 3, 5, 6, 7).
- Blockers: keine (keine nicht lösbare Blockade; statische Lücken als offene Prüfpunkte).
- Regression Risks: keine Code-Änderung am Produktivcode; HF-02 muss die offenen Prüfpunkte (Node-Obergrenze, Offline-Umgebung, sha256-Manifest, Render-Kill-Gate) aufnehmen.
- Recommended Next Action: HF-02 mit definierten Voraussetzungen (siehe Abschnitt 7) und offenen Prüfpunkten abschließen; für maschinenexakte Reproduzierbarkeit `--docker` verwenden.

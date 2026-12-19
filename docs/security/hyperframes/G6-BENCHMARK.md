# HF-01 Security Gate Resolution — G6 Hardware Benchmark

- **Task-ID:** HF01-G6-Retry (MECE Cell G6-Retry, Fortsetzung nach Free-Usage-Abbruch des 1. G6-Laufs)
- **Erstellt:** 2026-12-16T00:18:18.698216Z
- **Worktree:** /tmp/opencode/hf-prod-engine — HEAD Start: `f0836449cea08186dcd4e30819bded796836dc10`, HEAD Ende: `686fee4d7f5905cfd8082a5cdd5713554845b04b`
- **HEAD-Notiz:** HEAD wandert durch parallelen Writer (f083644 -> 686fee4, Commits HF-02.*); Src/tests/package.json unangetastet.
- **Zeitbox:** 1200 s reine Renderzeit; tatsächlich gemessen: **1144.5 s** (19.07 min) über 8 von 9 Profilen.
- **Vorgängerlauf:** G6-Lauf 1 (anderes Modell) am Free-Usage-Limit gestorben; Skript, Runtime und First-Pass-Render 480x854-5s hinterlassen (Wall/RSS nicht gemessen).
- **Skript-Edit (Bugfix, nur dieses Skript):** scripts/hf-benchmark.mjs: tsx-Fallbackpfad-Tippfehler korrigiert (/home/kaisinglo -> /home/kaishinglo), Zeile 570 — Bugfix, kein Messwert-Edit.

**Einhaltung der Verbote:** kein commit/push/merge, keine Änderung an Src/Tests/package.json, keine Repo- oder Global-Installation, keine Cloud-/Account-/Key-Nutzung, kein Download zur Renderzeit (siehe Offline-Kennzeichnung unten), kein Haupt-Checkout/PR143, keine Secrets.

---

## 1. Umgebungsprotokoll

| Feld | Wert |
| --- | --- |
| uname | `Linux penguin 6.6.147-09648-g97ef00d8a343 #1 SMP PREEMPT_DYNAMIC Wed, 16 Sep 2026 19:33:09 -0700 x86_64 GNU/Linux` |
| CPU | Intel(R) Celeron(R) CPU N3350 @ 1.10GHz × 2 Kerne |
| RAM total / available (bei Probenahme) | 6739032 kB / 453120 kB |
| /tmp frei | 2256444 kB (`tmpfs            3369516 1113072   2256444  34% /tmp`) |
| **Binärdatei** | **Version / sha256** |
| --- | --- |
| node | path=`/home/kaishinglo/.local/node/bin/node` version=`v22.23.5` sha256=`2f822d544601dfff107f57d945b649d15c5bf6302595735a6bd9cdc7ee9669bd` |
| ffmpeg | path=`/usr/bin/ffmpeg` version=`ffmpeg version 7.1.5-0+deb13u1 Copyright (c) 2000-2026 the FFmpeg developers` sha256=`e8a8d46f5225f3062cec7c07fb145d58ae73c603cb740dcd5bad34bfb54e455a` |
| ffprobe | path=`/usr/bin/ffprobe` version=`ffprobe version 7.1.5-0+deb13u1 Copyright (c) 2007-2026 the FFmpeg developers` sha256=`cefc5f81c0b18429cdbf8fa5a89e1e9c759235e10f93f9b329ff1b2fdff26f46` |
| chromium | path=`/usr/bin/chromium` version=`Chromium 156.0.8078.79 built on Debian GNU/Linux 13 (trixie)` sha256=`2c8d32d29dc6781c35ae196ea83299d507ac88fc339301abe74672feda299779` |

Zusätzliche Maschinenbeobachtung: Lastavg ~5.3–5.7 bei 2 Kernen (stark belegte Maschine, paralleler Writer aktiv); MemAvailable zum Umgebungszeitpunkt 453120 kB (~442 MB), nach den Einzelläufen jeweils 746–799 MB; Swap = 0. **Kein OOM, kein sichtbares Thrashing, kein Lauf über 6 Min** (längster Lauf 254.0 s). Härtekriterium der Aufgabe damit in keinem Lauf verletzt.

## 2. Setup / Provisionierung (einmalig, getrennt von der Renderzeit)

- Runtime: `/tmp/opencode/hf01-g6-tmp/runtime` (keine Installation ins Repo, keine globale Installation)
- CLI-Einstieg: `/tmp/opencode/hf01-g6-tmp/runtime/node_modules/hyperframes/bin/hyperframes.mjs` (aus `package.json` `bin.hyperframes`)
- hyperframes-Version: `0.10.46` — verifiziert per `node …/bin/hyperframes.mjs --version` → `0.10.46`, Exit 0
- Tarball-sha256 (Results): `7c80e1deef66ee7b73485472641b7e430e9cf6168c66acaddedc51a215a2eb77`
- Tarball-sha256 (neu berechnet gegen `/tmp/opencode/hf01-g1-tmp/hyperframes-0.10.46.tgz`): `7c80e1deef66ee7b73485472641b7e430e9cf6168c66acaddedc51a215a2eb77` — **identisch**
- Audit-Lock: `/tmp/opencode/hf-prod-engine/docs/security/hyperframes/hyperframes-0.10.46.package-lock.audit.json`
- Spot-Check (installiert vs. Audit-Lock): 10/10 match=true — hyperframes=0.10.46, acorn=8.19.2, hono=4.13.27, esbuild=0.28.2, sharp=0.35.6, puppeteer-core=25.19.0, css-tree=3.2.1, postcss=8.5.35, citty=0.2.2, debug=4.4.3

## 3. Methodik

- **Skript:** `scripts/hf-benchmark.mjs` (Task-ID HF01-G6 im Kopf). Optionen laut `parseArgs`: `--runtime`, `--worktree`, `--tmp`, `--results`, `--report`, `--budget-sec`, `--audit-lock`, `--only`, `--skip-parallel`, `--skip-runtime-probe`. Ein `--help` existiert **nicht** (`node scripts/hf-benchmark.mjs --help` → `FATAL:Error: UNKNOWN_ARG:--help`, Exit 1); Optionen daher aus dem Code gelesen.
- **Ausführung pro Profil (sequenziell, nie parallel zu anderen Renders):** `node scripts/hf-benchmark.mjs --only <id> --skip-parallel --skip-runtime-probe --budget-sec 420` — Reihenfolge klein→groß wie beauftragt; vor jedem Lauf Backup der Results-JSON, danach Kopie des Ergebnisstands.
- **Messgrößen (alle aus dem Skript, keine nachträglichen Ergänzungen):**
  - `wallMs`: monotone Uhr (`process.hrtime.bigint`) um den CLI-Job `node <cli> render -o <out> -f <fps>` (cwd = Fixture-Verzeichnis) — inkl. CLI-Start, Browser-Start, Capture, Encode.
  - `peakRssKB`: 200-ms-Polling von `/proc`, Summe RSS über den gesamten Prozessbaum.
  - `cpuSec`: `utime+stime` desselben Prozessbaums, CLK_TCK=100 (letzte nicht-null Probe).
  - `exitCode`/`signal`/`timedOut`, `outputBytes`, `outputSha256`.
  - `ffprobe` mit `-count_frames`: codec/width/height/avg_frame_rate/nb_read_frames/duration; Fail-closed-Abgleich gegen das Profil (FPS exakt, Dauer ±0.5 s, Maße exakt, Frames ±1) → `ffprobeOk`.
  - Zusatz je OK-Lauf: Frame-Extrakt bei t=Duration/2, Thumbnail (Frame 0), `blackdetect=d=0.1:pic_th=0.5`.
- **Setup vs. Render:** Umgebungsprobe (`uname`, `/proc`, `df`, Binär-sha256), Spot-Check und Fixture-Generierung laufen **vor** dem Messfenster und gehen nicht in `wallMs` ein. Nicht trennbar (und daher in `wallMs` enthalten): hyperframes-CLI-Start + Browser-Start.
- **Telemetrie-Opt-outs (Child-Env des Skripts):** `HYPERFRAMES_NO_TELEMETRY=1`, `DO_NOT_TRACK=1`, `HYPERFRAMES_NO_UPDATE_CHECK=1`, `HYPERFRAMES_NO_AUTO_INSTALL=1`, `HYPERFRAMES_NO_OPTIONAL_INSTALL=1`, `HYPERFRAMES_SKIP_SKILLS=1`.
- **Offline-Kennzeichnung (ehrlich):** keine Installation, kein Update und kein erfolgreiches Download-Objekt in den Logs beobachtet; **jedoch pro Lauf genau ein** nicht-blockierender `[non-blocking] Failed to load resource: … 404 (Not Found)` (Ziel im Log nicht genannt) sowie eine geplottete URL `https://hyperframes.studio/studio/download?…` (nur Ausgabe, kein Abruf). Damit sind die Läufe **nicht als strikt offline belegt** — sie sind als „kein erfolgreicher Abruf, ein fehlgeschlagener HTTP-404-Versuch pro Lauf“ gekennzeichnet.
- **Browserwahl:** Env-gesteuert (`HYPERFRAMES_BROWSER_PATH`, `PRODUCER_HEADLESS_SHELL_PATH`, `PUPPETEER_EXECUTABLE_PATH` = `/usr/bin/chromium`); CLI-Log bestätigt `Browser: env`, `GPU: browser GPU (auto-detect)`, `30fps · looks (CRF 16) · auto workers (2 cores usable)`, `Lint: 1 error(s), 5 warning(s) — Continuing render despite lint issues` (in allen 8 Läufen identisch).

## 4. Messtabelle — alle 9 Profile (sequenziell, klein→groß)

| Profil | Status | Wall (s) | Peak-RSS (MiB) | CPU (s) | Exit | ffprobe-ok | Bytes | sha256 (Kurzform) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 480x854-5s | OK | 98.7 | 987.8 | 10.47 | 0 | PASS | 23648 | `78e7cb81c264` |
| 480x854-15s | OK | 117.9 | 1057.9 | 11.88 | 0 | PASS | 32763 | `881fc06daa57` |
| 720x1280-5s | OK | 111.7 | 1074.7 | 10.76 | 0 | PASS | 28972 | `85262b6c5dfd` |
| 480x854-30s | OK | 138.2 | 1041.2 | 14.73 | 0 | PASS | 46492 | `67997bb70ba3` |
| 720x1280-15s | OK | 103.9 | 1040.4 | 11.44 | 0 | PASS | 42365 | `c7620f016c39` |
| 1080x1920-5s | OK | 87.4 | 1100.5 | 9.65 | 0 | PASS | 35957 | `375266b6545a` |
| 720x1280-30s | OK | 254.0 | 841.6 | 18.56 | 0 | PASS | 62550 | `0076aec4b2ef` |
| 1080x1920-15s | OK | 232.7 | 827.5 | 15.32 | 0 | PASS | 58830 | `bf20d20e7003` |
| 1080x1920-30s | **BLOCKED** (NOT_RUN) | – | – | – | – | – | – | – |

ffprobe-Detail (alle OK-Profile: `h264`, `avg_frame_rate=30/1`, Dauer exakt, Frames = Dauer×30):

| Profil | width×height | nb_read_frames | duration |
| --- | --- | --- | --- |
| 480x854-5s | 480×854 | 150 | 5.000000 |
| 480x854-15s | 480×854 | 450 | 15.000000 |
| 720x1280-5s | 720×1280 | 150 | 5.000000 |
| 480x854-30s | 480×854 | 900 | 30.000000 |
| 720x1280-15s | 720×1280 | 450 | 15.000000 |
| 1080x1920-5s | 1080×1920 | 150 | 5.000000 |
| 720x1280-30s | 720×1280 | 900 | 30.000000 |
| 1080x1920-15s | 1080×1920 | 450 | 15.000000 |

Reproduzierbarkeits-Nachweis: Der erneut gemessene Lauf `480x854-5s` erzeugte **byte-identisch** zum First-Pass-Render des Vorgängerlaufs dasselbe Artefakt (`sha256=78e7cb81c2646842293a7b6f885a8ae0eae37c8aa15f0101b66c2e80be58febd`, 23648 Bytes; First-Pass-Kopie unter `/tmp/opencode/hf01-g6-tmp/artifacts/first-pass/480x854-5s.mp4`). Der First-Pass-Lauf selbst ist als **Existenzbeleg** dokumentiert, seine Wall-/RSS-Werte waren nicht gemessen und werden hier **nicht** verwendet.

## 5. Paralleler Test (2× 720x1280-5s gleichzeitig)

**Ergebnis: nicht ausgeführt → `parallel = null`, BLOCKED.**

- Grund: NOT_RUN — Zeitbox/RAM: nach 1144.5 s (19.08 min) reiner Renderzeit verbleiben keine Ressourcen für 2 weitere gleichzeitige Renders. Gate „≥2 erfolgreiche Einzelläufe dieser Größe“ war formal erfüllt (720x1280-5s/15s/30s je OK), die Zeit-/RAM-Auflage laut Auftrag jedoch nicht.
- Skript-Option `--skip-parallel` wurde in allen Einzelläufen gesetzt; ein separater Parallellauf hätte die Zeitbox (max. ~20 min reine Renderzeit) nach 1144.5 s (19.08 min) gemessener Renderzeit deutlich überschritten — daher STOPP gemäß Auftrag, Rest als BLOCKED dokumentiert.
- Damit liegen **keine** Messwerte für Concurrent-RSS/-Wall vor; keine Schätzwerte, keine Extrapolation.

## 6. Runtime-Pfad-Probe (`src/hyperframes-runtime.ts`)

- **Status: BLOCKED** — reason `NO_JSON_OUTPUT`, Exit-Code `1`, Signal `None` (kein JSON-Output, daher kein `result`)
- Kommando (einziger echter Versuch): `node scripts/hf-benchmark.mjs --only 480x854-5s --skip-parallel --budget-sec 0`
- HEAD zum Probe-Zeitpunkt: `686fee4d7f5905cfd8082a5cdd5713554845b04b`
- **Wörtlicher Fehler:** `Error: Cannot find module 'zod'` mit `code: 'MODULE_NOT_FOUND'`, requireStack: `/tmp/opencode/hf-prod-engine/src/hyperframes-contract.ts` ← `/tmp/opencode/hf-prod-engine/src/hyperframes-runtime.ts` ← `/tmp/opencode/hf01-g6-tmp/runtime-probe/driver.ts` (Node v22.23.5, via tsx aus Haupt-Checkout).
- **Ursache:** Der Worktree-`node_modules` wurde während der Zelle vom parallelen Writer vollständig entfernt (zuvor vorhanden, danach `ls: cannot access 'node_modules'`), dadurch ist `zod` (Import von `hyperframes-contract.ts`) nicht auflösbar. **Kein `npm install` im Repo, kein Fix an Src** — bewusst BLOCKED.
- **Vorversuch 1 (vor dem Runtime-Aufruf abgebrochen):** Exit 1, reason `TSX_NOT_AVAILABLE` — Ursache war ein Tippfehler im tsx-Fallbackpfad des Benchmark-Skripts (`/home/kaisinglo/…` statt `/home/kaishinglo/…`); Skript-Bug behoben, danach genau 1 echter Versuch. Beide Versuche sind in `runtimeProbe.attempts` der Results-JSON protokolliert.
- **Signatur-Abgleich vor dem Versuch (gelesen, nicht geraten):** `runHyperframesRender(input, opts)` mit `GovernanceCallbacks` `isStopRequested / checkKillSwitchActive / isLeaseValid / onHeartbeat` (+ optional `getBudgetDecision`), `jobId`, `leaseId`, `workspaceRoot`, `allowedBinaries` — der Treiber des Skripts verwendet genau diese Namen; Payload-Schema `hyperframesRenderPayloadSchema` (inputHtmlPath/output/profile/timeoutMs/maxOutputBytes) wurde ebenfalls angepasst geprüft. Governance-Stubs (`() => false` bzw. `() => true`) **nur für die Probe**, als solche markiert; `allowedBinaries.hyperframes` = gepinnter absoluter Pfad.
- **Beobachtung nach dem Versuch:** Nach dem Probe-Versuch (01:05) wurde um 2026-12-16T01:17:27+01:00 festgestellt, dass der Worktree node_modules (inkl. zod und tsx) wieder vorhanden ist — der paralleler Writer hatte die Dependencies zwischenzeitlich entfernt und neu aufgebaut. Ein Wiederholungsversuch ist damit in einer Folgezelle möglich; hier wurde bewusst genau 1 Versuch eingehalten.
- **Konsequenz:** Es existiert **kein** gemessener Runtime-Pfad-Lauf. Fehlercodes wie `SANDBOX_UNAVAILABLE`, `RUNTIME_MANIFEST_INVALID:*` oder `BINARY_NOT_PINNED` wurden **nicht** erreicht und werden daher **nicht** behauptet.

## 7. Artefaktqualität

- Methode: ffmpeg signalstats (YMIN/YAVG/YMAX) auf Skript-Artefakten; blackdetect aus Skript-Lauf
- Mid-Frame (t=Duration/2), alle 8 OK-Profile: `YMIN=29 YAVG=29 YMAX=29 (einheitlich, nahezu schwarz)` — Fixture-Ebene clip-anim hat data-duration=2; zu t=duration/2 (>2 s) ist die Text-Ebene inaktiv → nur Hintergrund #0b0b0f. Kein Renderfehler, Aussage nur für diesen Zeitpunkt belegt.
- Frame 0 / Thumbnail: `480x854-5s` → YMIN=24 YAVG=32.72 YMAX=235, `720x1280-5s` → YMIN=25 YAVG=30.66 YMAX=235, `1080x1920-5s` → YMIN=25 YAVG=29.74 YMAX=235, `1080x1920-15s` → YMIN=25 YAVG=29.74 YMAX=235
- Animationsnachweis (`ffmpeg -ss 1` auf 720x1280-5s): YMIN=24 YAVG=29.75 YMAX=124 (vs. Frame 0 YMAX=235 -> CSS-Puls-Animation aktiv)
- `blackdetect` aus dem Skript-Lauf: alle 8 OK-Profile: detected=true, blackStart=0, blackEnd=duration-0.033 — Konsistent mit nahezu schwarzem Fixture-Hintergrund (#0b0b0f) und kleiner Textfläche; kein Nachweis für fehlende Frames.
- Frame-Extract und Thumbnail existieren für alle 8 OK-Profile (`exists=true`), Pfade in der Results-JSON.
- Nicht gemessen (und daher nicht bewertet): Bitrate-Profile, VMAF/SSIM, Lautstärke-/Audio-Gates (Skript liefert sie nicht).

## 8. Eignungsableitung (nur aus Messwerten dieser Umgebung)

Aussageform bewusst eingeschränkt: **„auf dieser Umgebung gemessen X, daraus folgt für Zielgeräte Y als Prüfauftrag“**. Keine Fremd- oder Herstellerwerte, keine Chromebook-/Mini-PC-/Produktionsangaben.

- Gemessen (Intel Celeron N3350, 2 Kerne, 6.4 GiB, Chromium 156, FFmpeg 7.1.5): alle 8 gefahrenen Profile Render **OK**; Wall 87.4–254.0 s, Peak-RSS 827.5–1100.5 MiB, CPU 9.65–18.56 s, Ausgabe deterministisch und ffprobe-konform. Summe gemessene Renderzeit 1144.5 s.
- Daraus folgt als **Prüfauftrag** für Zielgeräte: Dieselben 9 Profile dort neu fahren und Wall/RSS/CPU gegen diese Basis vergleichen; eine Aussage über Chromebook/Mini-PC/Produktion ist **ohne eigene Messung dort nicht zulässig** (hier nicht gemessen → offen).
- Beobachtung, die auf dieser Umgebung geltend und übertragbar zu prüfen ist: Peak-RSS skaliert kaum mit Auflösung/Dauer (Bereich 0.81–1.07 GiB, Median ~1.04 GiB), während Wall stark von Fixtur-/Capture-Overhead abhängt (5-s-Profile 87–112 s bei 1080p vs. 480p; 30-s-Profile 138–254 s). Für 2-Kern-Geräte mit <1.2 GiB freiem RAM ist das die knappe Ressource — als Prüfauftrag zu messen.
- Parallelverhalten (2 gleichzeitige Renders), Concurrent-RSS, sowie 1080x1920-30s: **nicht gemessen → offen**.

## 9. Offene / NOT_RUN-Profile

| Auftrag | Status | Grund |
| --- | --- | --- |
| 1080x1920-30s | **BLOCKED** | NOT_RUN — Zeitbox (max ~20 Min reine Renderzeit) ausgeschöpft; 8/9 Profile gemessen (gemessene Summe 1144.5 s). Kein Lauf > 6 Min, kein OOM. |
| parallel-720x1280-5s | **BLOCKED** | NOT_RUN — Zeitbox/RAM: nach 1144.5 s (19.08 min) reiner Renderzeit verbleiben keine Ressourcen für 2 weitere gleichzeitige Renders. Gate „≥2 erfolgreiche Einzelläufe dieser Größe“ war formal erfüllt (720x1280-5s/15s/30s je OK), die Zeit-/RAM-Auflage laut Auftrag jedoch nicht. |
| runtime-probe | **BLOCKED** | NO_JSON_OUTPUT — MODULE_NOT_FOUND: Cannot find module 'zod' aus src/hyperframes-contract.ts (worktree node_modules zum Probezeitpunkt 01:05 durch parallelen Writer entfernt); tsx-Exit 1. Kein npm install im Repo, kein Src-Fix. Beobachtung nach dem Versuch: worktree node_modules (mit zod und tsx) war ab 2026-12-16T01:17:27+01:00 wieder vorhanden → Neversuch erst in frischer Zelle (in dieser Zelle wurde genau 1 Versuch eingehalten). |

## 10. Teilverdikt G6

**Trennung:** Direkt-CLI-Baseline (`node <hyperframes-cli> render …` direkt, gemessen vom Skript) und Runtime-Pfad (`src/hyperframes-runtime.ts` mit Governance-Calls, gepinnten Binaries, Sandbox) sind strikt getrennt; ein Ergebnis der einen Seite gilt **nicht** für die andere.

- **Teilverdikt Direkt-CLI-Baseline (diese Umgebung: Celeron N3350 / 2 Kerne / 6.4 GiB / Chromium 156): VERIFIED_PASS für die 8 tatsächlich gemessenen Profile** (480x854-5s, 480x854-15s, 720x1280-5s, 480x854-30s, 720x1280-15s, 1080x1920-5s, 720x1280-30s, 1080x1920-15s) — je belegt durch Wall/RSS/CPU/Exit 0/ffprobe-PASS/Bytes/sha256 inkl. Artefakten und Logs.
- **1080x1920-30s: nicht gemessen → BLOCKED** (Zeitbox), kein PASS, kein Schätzwert.
- **Paralleltest: nicht gemessen → BLOCKED**, `parallel = null`.
- **Runtime-Pfad: BLOCKED** (`MODULE_NOT_FOUND: zod`), kein gemessener Lauf.
- **Gesamt-G6: BLOCKED** — `overallPass=false`. Vollständiges VERIFIED_PASS setzt alle 9 Einzelprofile + Paralleltest + Runtime-Probe voraus; davon fehlen 1 Einzelprofil, der Paralleltest und die Probe.

## 11. Kommandos und Exit-Codes

| # | Kommando (gekürzt `node scripts/hf-benchmark.mjs`) | Exit | Wall (s) |
| --- | --- | --- | --- |
| 0 | `--help` (Vorprüfung) | 1 | – |
| 480x854-5s | `--only 480x854-5s --skip-parallel --skip-runtime-probe --budget-sec 420` | 0 | 109 |
| 480x854-15s | `--only 480x854-15s --skip-parallel --skip-runtime-probe --budget-sec 420` | 0 | 129 |
| 720x1280-5s | `--only 720x1280-5s --skip-parallel --skip-runtime-probe --budget-sec 420` | 0 | 123 |
| 480x854-30s | `--only 480x854-30s --skip-parallel --skip-runtime-probe --budget-sec 420` | 0 | 150 |
| 720x1280-15s | `--only 720x1280-15s --skip-parallel --skip-runtime-probe --budget-sec 420` | 0 | 114 |
| 1080x1920-5s | `--only 1080x1920-5s --skip-parallel --skip-runtime-probe --budget-sec 420` | 0 | 97 |
| 720x1280-30s | `--only 720x1280-30s --skip-parallel --skip-runtime-probe --budget-sec 420` | 0 | 273 |
| 1080x1920-15s | `--only 1080x1920-15s --skip-parallel --skip-runtime-probe --budget-sec 420` | 0 | 248 |
| runtime-probe (attempt 1) | `--only 480x854-5s --skip-parallel --budget-sec 0  # Runtime-Probe` | 1 (wrapper-Exit (Skript-Verdict fail-closed; runtimeProbe.exitCode nicht gesetzt, früher Return TSX_NOT_AVAILABLE)) | 6 |
| runtime-probe (attempt 2, einziger echter Versuch) | `--only 480x854-5s --skip-parallel --budget-sec 0  # Runtime-Probe` | 1 (runtimeProbe.exitCode (= tsx-Treiber-Exit)) | 13 |
| – | 1080x1920-30s | – (NOT_RUN) | – |
| – | parallel-720x1280-5s | – (NOT_RUN) | – |

Zusätzlich ohne Skript (reine Verifikation, kein Render): `node …/bin/hyperframes.mjs --version` → Exit 0 / `0.10.46`; `sha256sum /tmp/opencode/hf01-g1-tmp/hyperframes-0.10.46.tgz` → Exit 0; `python3 -m json.tool g6-benchmark-results.json` → Exit 0; signalstats-/ffprobe-Aufrufe für Artefaktqualität → Exit 0.

## 12. Evidence-Pfade

- Report: `/tmp/opencode/hf-prod-engine/docs/security/hyperframes/G6-BENCHMARK.md`
- Results-JSON (final, gemergt): `/tmp/opencode/hf-prod-engine/docs/security/hyperframes/g6-benchmark-results.json`
- Skript: `/tmp/opencode/hf-prod-engine/scripts/hf-benchmark.mjs`
- Initial-Backup (environment/setup/fixtures): `/tmp/opencode/hf01-g6-tmp/results-backup-20261215T233736Z.json` (weitere Backups: 11 Dateien)
- Per-Lauf-Kopien: `8` Dateien unter `/tmp/opencode/hf01-g6-tmp/matrix/`
- Render-Logs: `/tmp/opencode/hf01-g6-tmp/logs/<profil>.log` (8 Dateien)
- Artefakte: `/tmp/opencode/hf01-g6-tmp/artifacts/<profil>.mp4`, `-mid.png`, `-thumb.png`
- First-Pass-Render (Existenzbeleg Vorgängerlauf): `/tmp/opencode/hf01-g6-tmp/artifacts/first-pass/480x854-5s.mp4`
- Runtime-Probe: Treiber `/tmp/opencode/hf01-g6-tmp/runtime-probe/driver.ts`, Workspace `/tmp/opencode/hf01-g6-tmp/runtime-probe/workspace/`, Ergebnis-Kopien `2` Dateien unter `/tmp/opencode/hf01-g6-tmp/runtime-probe/`
- Merge-Skript: `/tmp/opencode/hf01-g6-tmp/merge-results.py`; Runner: `/tmp/opencode/hf01-g6-tmp/run-one.sh`

## 13. Blocker und nächste Aktion

**Blocker**

1. `1080x1920-30s` — BLOCKED: NOT_RUN — Zeitbox (max ~20 Min reine Renderzeit) ausgeschöpft; 8/9 Profile gemessen (gemessene Summe 1144.5 s). Kein Lauf > 6 Min, kein OOM.
1. `parallel-720x1280-5s` — BLOCKED: NOT_RUN — Zeitbox/RAM: nach 1144.5 s (19.08 min) reiner Renderzeit verbleiben keine Ressourcen für 2 weitere gleichzeitige Renders. Gate „≥2 erfolgreiche Einzelläufe dieser Größe“ war formal erfüllt (720x1280-5s/15s/30s je OK), die Zeit-/RAM-Auflage laut Auftrag jedoch nicht.
1. `runtime-probe` — BLOCKED: NO_JSON_OUTPUT — MODULE_NOT_FOUND: Cannot find module 'zod' aus src/hyperframes-contract.ts (worktree node_modules zum Probezeitpunkt 01:05 durch parallelen Writer entfernt); tsx-Exit 1. Kein npm install im Repo, kein Src-Fix. Beobachtung nach dem Versuch: worktree node_modules (mit zod und tsx) war ab 2026-12-16T01:17:27+01:00 wieder vorhanden → Neversuch erst in frischer Zelle (in dieser Zelle wurde genau 1 Versuch eingehalten).

**Nächste Aktion**

1. Neue Zeitbox für die Restprofile: `1080x1920-30s` und den Parallellauf (`--only 720x1280-5s --skip-runtime-probe` ohne `--skip-parallel`, bei Bedarf zweiter Einzellauf derselben Größe) fahren — Rest ~7–10 Min Renderzeit.
2. Runtime-Pfad erneut anstoßen, **sobald der Worktree wieder vollständige Dependencies hat** (owner-seitig/`npm install` außerhalb dieser Zelle); danach genau 1 Probe-Versuch wiederholen und den exakten Fehlercode (`SANDBOX_UNAVAILABLE`/`RUNTIME_MANIFEST_*`/`BINARY_NOT_PINNED`/…) festhalten.
3. Erst wenn 9/9 Einzelprofile + Parallel + Probe vorliegen: Gesamt-G6 auf VERIFIED_PASS heben und Owner-Evidence-Paket aktualisieren.


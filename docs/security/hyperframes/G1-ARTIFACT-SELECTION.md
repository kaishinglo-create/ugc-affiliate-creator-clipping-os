# HF-01 Security Gate Resolution — G1 Artifact Selection

- **Task-ID:** HF01-G1 (MECE-Zelle G1)
- **Agent:** system-architect (Subagent, Bericht an Parent)
- **Worktree (einziger Schreibort):** `/tmp/opencode/hf-prod-engine`, Branch `feature/hf-production-engine`, HEAD bei Start `c92f3531b654b932df0fd776ae77c004d5689de8`
- **Erstellungsfenster (UTC):** 2026-12-15T22:05:25Z – 22:09:41Z (Laufzeit-Nachprüfung bis Dateivalidierung danach)
- **Erstellte Dateien (nur diese zwei):**
  - `docs/security/hyperframes/G1-ARTIFACT-SELECTION.md` (dieser Bericht)
  - `docs/security/hyperframes/g1-artifact-manifest.json` (maschinenlesbares Pin-Manifest; alle exakten Koordinaten dort)
- **Hilfsartefakte:** ausschließlich unter `/tmp/opencode/hf01-g1-tmp/` (Tarball, entpacktes `package/`, `tar-list.txt`, Tag-/Pin-Rohtexte, `attestations.json`, `bun.lock`-Kopie am Tag)
- **Verbote eingehalten:** kein Commit/Push, kein `npm install` (UGC-Repo/global/irgendwo), kein `npx hyperframes`, keine Ausführung von HyperFrames-Code, keine anderen Dateien geändert, Haupt-Checkout nicht berührt, keine Secrets, keine kostenpflichtigen Dienste. Erlaubtes `npm pack hyperframes@0.10.46` (reiner Download des gepinnten Tarballs) wurde genutzt; Entpacken diente nur dem Lesen von `package.json`/Dist-Texten.

> **Trennung Fakt/Annahme:** Abschnitte/Tabelle mit **[FAKT]** sind in dieser Zelle per Kommando/API belegt (Exit-Codes §9). **[ANNAHME]** ist ausdrücklich als Annahme markiert und kein Freigabebeleg. **[PORTIERT]** verweist auf belegte Aussagen der HF-01-Zellen A–E unter `hf01-pin-audit-20261215/`, die in dieser Zelle nicht vollständig neu erhoben wurden.

---

## 1. Entscheidung (G1)

**AUSGEWÄHLT: npm-Artefakt `hyperframes@0.10.46`** — Tarball `https://registry.npmjs.org/hyperframes/-/hyperframes-0.10.46.tgz` mit selbst nachgerechneten Hashes (SHA-256 `7c80e1de…`, SHA-512-Integrity und SHA-1-Shasum matchen die Registry exakt, §3/§9) **plus** eingefrorene Closure aus `hyperframes-0.10.46.package-lock.audit.json` (SHA-256 `e73dd530…`), **plus** Git-Verankerung über Tag-Ziel `3eaf9df9…` und gemirrorte Root-`LICENSE` (SHA-256 `4259155f…`), weil das Tarball keine LICENSE-Datei enthält.

**Nicht ausgewählt:**
- Git-Tag `v0.10.46` als Installationsweg — dient als Provenienzanker und LICENSE-Quelle, ist aber ein lightweight Tag (verschiebbar) und kein direkt installierbares Runtime-Artefakt (Quell-Build = Monorepo/bun, 1021 Pakete, §5).
- Audit-Pin `a8f43676…` — kein npm-Release, 12 Commits nach dem Tag, nur per Quell-Build nutzbar (§2). Die Owner-Vorgabe „fest versioniertes, reproduzierbares Release-Artefakt, keine Floating-Pins, kleinste tatsächlich benötigte lokale Runtime" ist nur mit dem npm-Tarball + Lockfile erfüllbar.

**Neuere Releases:** Zum Prüfzeitpunkt (2026-12-15T22:05–22:09Z) ist `latest` weiterhin `0.10.46` (npm) bzw. `v0.10.46` (GitHub) **[FAKT, §9]**. Es existiert keine neuere Version, die einen Wechsel begründen könnte; ein stiller Wechsel findet nicht statt.

**Teilverdikt G1: `VERIFIED_PASS`** — Entscheidung und Pin-Koordinaten sind belegt. Das behauptet ausdrücklich *nicht* G2 (CVE), G3 (Lizenz/Binaries), G4 (Free-only-Guard) oder G6 (Hardware), siehe §7/§8.

---

## 2. Vergleich der drei Artefakte (+ neuere Releases)

| Kriterium | (1) npm `hyperframes@0.10.46` **[FAKT]** | (2) Git-Tag `v0.10.46` → `3eaf9df9…` **[FAKT]** | (3) Audit-Pin `a8f43676…` **[FAKT + PORTIERT]** |
|---|---|---|---|
| Identität | Unscoped Paket `hyperframes` = publizierte CLI (`packages/cli`, `repository.directory=packages/cli`) | Lightweight Tag auf Commit `3eaf9df9fe76660a16ca1715b683817d8ee8c83e` (`object.type=commit`, kein Tag-Objekt) | Commit `a8f4367677039bba860f8a01b99f10af356b3a24` auf `main` |
| Version | `0.10.46` | Release `v0.10.46`, alle Hauptpakete `0.10.46` | Tree-Pakete weiterhin `0.10.46` (kein Versionssprung) |
| Commit / Tree | — (Artefakt, kein Commit); Provenienz über Tag-Äquivalenz §3 | Commit `3eaf9df9…`, Tree `c7e4a26bd794104caa6609d793fac7bec43116b5` | Commit `a8f43676…`, Tree `449c3e69904d7770043d4a232d05c7c16a21784e` |
| Datum (UTC) | npm-Publish `2026-12-15T11:23:53.160Z` | Commit `2026-12-15T10:20:55Z`; GitHub-Release published `2026-12-15T11:08:02Z` | Commit `2026-12-15T21:14:52Z` |
| Provenienz | Registry: `dist.integrity` sha512 + `dist.shasum` sha1 + **selbst berechnetes SHA-256** (alle matchen, §3); 2 Registry-Signaturen (Key-ID `SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U`); npm-Attestierungen vorhanden (SLSA-Provenance-`predicateType` + Publish-Attestation/Sigstore-Bundle, read-only abgerufen); Trusted Publishing via GitHub Actions OIDC; `_from` zeigt auf `…/_temp/release-bundle/npm/hyperframes-0.10.46.tgz` | GitHub-API: `verification.verified=true, reason=valid` am Commit; Tag-Ziel per `git/ref/tags/v0.10.46` belegt. **`[Grenze]`** Signaturschlüssel nicht unabhängig gegen Key-Liste geprüft | Ebenso GitHub-verifiziert (`valid`, Cell A/E **[PORTIERT]**); liegt auf `main`-Historie |
| Installierbar ohne Quell-Build? | **Ja** — fertig gebündeltes `dist/` (814/818 Dateien), keine `@hyperframes/*`-Runtime-Deps | Nein — Monorepo (bun-Workspaces, `bun.lock`) | Nein — gleiches Monorepo, kein publiziertes Artefakt zu diesem SHA |
| Closure-Größe | **127 Lock-Einträge** (69 regulär + 58 optional, 0 dev), alle mit Integrity **[FAKT §4]** | Monorepo: 1021 unique `name@version` (16 intern + 1005 extern) **[PORTIERT Cell B, in G1 per bun.lock-Parse am Tag gegengeprüft §5]** | Wie Tag-Monorepo (Pin-Audit-Basis der Zellen A–E) |
| Reproduzierbarkeit | **Fixierbar:** Tarball-Hashes + Lockfile-Integrities (siehe Grenzformulierung §3) | Quelle fixierbar (Commit/Tree), Build-Bytes aus Quelle **nicht** als bit-identisch zum Tarball belegt | Quelle fixierbar, Build-/Hash-Evidenz müsste erst erzeugt werden |
| Delta zu den anderen | Entspricht Tag-Commit (Manifest-Äquivalenz §3); enthält die 12 Pin-Commits **nicht** | 12 Commits hinter Pin (`compare`: ahead_by=12, 49 Dateien, 5 Nicht-Test-Dateien) | 10 der 12 Commits sind Tests; Nicht-Test: `CONTRIBUTING.md`, `packages/cli/src/templates/remote.ts`, `packages/core/src/runtime/adapters/seek-dispatch.ts`, `…/runtime/init.ts`, `…/runtime/mediaProxy.ts` **[FAKT]** |

**Neuere Releases [FAKT]:** `npm view hyperframes version dist-tags` (Exit 0) → `latest=0.10.46` (Stand 22:05Z); `npm view hyperframes time` endet auf `"0.10.46": "2026-12-15T11:23:53.160Z"`; `gh api …/releases/latest` → `v0.10.46` (published `2026-12-15T11:08:02Z`, target `3eaf9df9…`). Vorgänger `v0.10.45` (01:49:01Z) und `v0.10.44` (2026-12-14) sind älter. **Es gibt zum Prüfzeitpunkt keine neuere Version.** Die Auswahl 0.10.46 ist damit zugleich „auditiertes Artefakt" (Feature-Audit + HF-01) und „aktuellstes Release" — kein Trade-off nötig.

**Hinweis Pin-Delta:** Die drei `fix(core)`-Commits des Pins (#10301, #10298, #10314) betreffen Seek-/Preview-Verhalten, enthalten laut Commit-Titeln **keine belegten Security-Fixes**. Wer sie gezielt braucht, muss den Quell-Pin (mit eigener Build-/Hash-Evidenz) neu freigeben lassen — G1 wählt ihn nicht.

---

## 3. Tag ↔ npm-Äquivalenz (belegt) und Reproduzierbarkeitsgrenze

### 3.1 Manifest-Äquivalenz **[FAKT]**

- `packages/cli/package.json` am Tag (Rohtext von `3eaf9df9…`) vs. `package/package.json` aus dem frisch gepackten Tarball: **einzige Differenz ist `name`** (`@hyperframes/cli` Monorepo-intern vs. `hyperframes` publiziert). `version`, `dependencies` (18), `optionalDependencies` (`sharp`), `engines`, `license`, `scripts`, `bin`, `exports`, `repository` sind JSON-identisch (per Python-Vergleich geprüft, §9).
- Dieselbe `packages/cli/package.json` am Pin ist **identisch zum Tag** — die 12 Pin-Commits ändern dieses Manifest nicht.
- `@hyperframes/cli` existiert auf npm nicht (Cell A: E404 **[PORTIERT]**) — Namensfalle für die Provisionierung; installierbar ist nur unscoped `hyperframes`.

### 3.2 LICENSE **[FAKT]**

- Root-`LICENSE` am Tag und am Pin: byte-identisch, 10763 Bytes, Git-Blob `ae06b37e1c5116ccfaa615ac25ec1aabf5658d8c`, **SHA-256 `4259155fb06f127687ee7b0a8a3682d45132db0f2da26cbc0b7a2d1e796436b8`** (in G1 selbst per `curl`+`sha256sum` an beiden Refs nachgerechnet; deckt sich mit Cell A/E) **[FAKT]**.
- **Das npm-Tarball enthält keine Root-LICENSE-Datei** (Tarball-Liste: nur `package.json`, `README.md`, `bin/*`, `dist/*`; einziger „LICENSE"-Treffer ist `dist/contract/LICENSE-Unicode.txt`) **[FAKT]**. Konsequenz: LICENSE muss bei Provisionierung explizit aus dem Git-Stand am Tag-Commit gespiegelt werden (Hash oben) — Bedingung für G3 (§8), kein Hinderungsgrund für die Artefaktwahl in G1, weil die Quelle hash-stabil belegt ist.

### 3.3 Tarball-Inhalt und Größen **[FAKT]**

- `files: ["bin", "dist"]` im Tarball-`package.json`; Tarball-Liste: **818 Dateien, davon 814 unter `dist/`** (inkl. `dist/studio/assets/*`, `dist/skills/**` 251 Dateien, `dist/templates/*`, `dist/vendor/npm/gsap@*/…`, `dist/docs/*`, `dist/contract/*`), 2× `bin/*.mjs`, `package.json`, `README.md`. Es ist das gebündelte CLI-Paket (Workspace-Pakete sind in `dist/` einkompiliert; `dependencies` enthält **kein** `@hyperframes/*`).
- Größen: Tarball **9.177.719 Bytes** (npm nennt „9.2 MB"); entpackt **28.088.506 Bytes** (lokal per `du -sb` identisch zur npm-Angabe `unpackedSize`); selbst berechnet: **SHA-256 `7c80e1deef66ee7b73485472641b7e430e9cf6168c66acaddedc51a215a2eb77`**, SHA-1 = Registry-Shasum `dd6a84bf…`, SHA-512-Base64 = Registry-Integrity `MckyJzFvTk4r31/O9+Uq3+yNmQAzLgqvEFimCzM8C/SnCeM3lNn29l5Xgt/aMj4Cwa0pUjfi4kV4tp9bU9xTuw==` **[FAKT, alle drei Werte matchen]**.

### 3.4 Reproduzierbarkeit — ehrliche Grenze

**[FAKT]** Fixierbar und reproduzierbar prüfbar sind: (a) die Tarball-Bytes über SHA-256/SHA-512/SHA-1 gegen einen beliebigen frischen Download, (b) jede transitive Version über die Integrities im eingefrorenen Lockfile (127/127 Non-Root-Einträge mit `integrity`, 0 ohne **[FAKT §4]**), (c) die Git-Herkunft über Commit/Tree + Manifest-Äquivalenz.

**[GRENZE, nicht behauptet]** Bit-identische Neuerzeugung dieses Tarballs aus dem Git-Tag ist **nicht** belegt. Das Tarball entsteht in GitHub Actions aus einem Release-Bundle (`_from: …/release-bundle/npm/hyperframes-0.10.46.tgz`, Trusted Publisher OIDC) mit bun/tsup-Schritten (`build:fonts`, `tsup`, `build:runtime`, `build:copy`) und Workspace-Bundling. Gepinnt wird daher das **verhashte Release-Artefakt selbst**, nicht ein simulierter Rebuild. Die Sigstore-Attestationskette wurde registriert vorhanden festgestellt (Bundle abgerufen), in G1 aber **nicht unabhängig kryptografisch verifiziert** **[Grenze]**.

---

## 4. Kleinste lokale Runtime

### 4.1 Direkte Abhängigkeiten (18) und aufgelöste Versionen **[FAKT]**

Aus Tarball-`package.json` / Audit-Lock (Range → im eingefrorenen Lock aufgelöste Version; genau diese Auflösung ist der Pin, Ranges allein wären Floating):

| Dep | Range | Aufgelöst |
|---|---|---|
| `hono` | `^4.13.16` | 4.13.27 |
| `open` | `^10.0.0` | 10.2.0 |
| `acorn` | `^8.17.0` | 8.19.2 |
| `citty` | `^0.2.1` | 0.2.2 |
| `debug` | `^4.4.0` | 4.4.3 |
| `giget` | `^3.2.0` | 3.3.2 |
| `yauzl` | `^3.4.0` | 3.4.0 |
| `ignore` | `^5.3.2` | 5.3.2 |
| `undici` | `8.13.0` (exakt) | 8.13.0 |
| `adm-zip` | `^0.6.1` | 0.6.1 |
| `esbuild` | `^0.28.2` | 0.28.2 |
| `fontkit` | `^2.0.4` | 2.0.4 |
| `postcss` | `^8.5.8` | 8.5.35 |
| `css-tree` | `^3.2.1` | 3.2.1 |
| `puppeteer-core` | `^25.10.0` | 25.19.0 |
| `compare-versions` | `^6.1.1` | 6.1.1 |
| `@hono/node-server` | `^2.1.6` | 2.1.13 |
| `@puppeteer/browsers` | `^3.2.2` | 3.3.3 |

Einzige optionale Direkt-Dependency: **`sharp ^0.35.5` → 0.35.6** (s. §4.3). `engines.node: >=22.19.0`; im Tarball-Dist liegt zusätzlich ein Runtime-Check (`dist/runtimeVersion.js`: Node ≥22.19 wegen undici 8) **[FAKT, nur gelesen]**.

### 4.2 Gesamtclosure (verifiziert nachgezählt) **[FAKT]**

Datei `hyperframes-0.10.46.package-lock.audit.json`: **63.238 Bytes, SHA-256 `e73dd530dd437da15bf519c89d6dcdfa2e39408badc966756fa4efc3c01d085b`**, lockfileVersion 3. Non-Root-Einträge **127** (= SBOM-Komponenten 127, CycloneDX-Datei SHA-256 `68dc8163…`):

- **69 regulär** (inkl. `hyperframes` selbst) + **58 optional** + **0 dev**; 126 eindeutige `name@version` (einzige Dublette: `string-width@7.2.0` zweimal genestet), 124 eindeutige Endnamen.
- **Korrektur zur Feature-Doku:** `HF01_SECURITY_AUDIT.md` nennt „70 prod" — Nachzählung aus Lock **und** SBOM (`audit:optional` False=69/True=58) ergibt **69**. Maßgeblich sind die gehashten Dateien, nicht die Prosa-Zahl.
- Optional-Aufschlüsselung: **26× `@esbuild/*`** (Plattform-Binaries), **27× sharp-Tree** (`sharp` + `@img/sharp-*` + `@img/sharp-libvips-*`), **5× sonstige** (`@emnapi/runtime`, `@img/colour`, `detect-libc`, `semver`, `tslib`). Für einen linux-x64-Host installiert npm von den optionalen Plattformpaketen nur die passenden Varianten (`@esbuild/linux-x64`, `@img/sharp-linux-x64`, `@img/sharp-libvips-linux-x64`); die 127 sind die eingefrorene Obermenge **[FAKT zur Lock-Struktur; Install-Filterung ist npm-Verhalten, in G1 mangels Install nicht ausgeführt]**.
- **Genau ein Eintrag mit `hasInstallScript`: `node_modules/esbuild`** **[FAKT]**. `hyperframes` selbst hat **keine** Install-Scripts (kein `preinstall/install/postinstall/prepare` im Tarball-`package.json`) **[FAKT §3]** → `--ignore-scripts` ist für das Artefakt selbst sicher; der esbuild-Postinstall-Ausfall ist der einzige Restpunkt und gehört in den Provisionierungsnachweis (Manifest-Schritt 4).
- Feature-`npm audit` auf dieser Closure: 0 Vulnerabilities (Datei SHA-256 `469e57a3…`) **[FAKT als Dateiinhalt; Grenze s. §8/G2]**.

### 4.3 Was kann weggelassen werden? (nur Belegbares, Rest als Annahme)

- **`sharp`:** Im Tarball-Dist per Textsuche belegt: `loadSharp(…)` wird lazy für „media-use pictures" und „contact sheets" aufgerufen, mit `.catch(() => null)`-Fallback bzw. `loadOrInstall("sharp", …)` **[FAKT]**. Das heißt: `sharp` ist kein belegter *harter* Render-Pfad, aber ein fehlendes `sharp` kann einen **Laufzeit-Installversuch** auslösen. Die zugehörige Abschalt-Variable `HYPERFRAMES_NO_OPTIONAL_INSTALL` ist im Dist belegt **[FAKT]**. **[ANNAHME]** Ein Render ganz ohne `sharp` korrumpiert den Kernpfad nicht — plausibel aus dem Null-Fallback, aber **ohne Lauf nicht bewiesen**; die Provisionierung muss es per Smoke-Render (G2/G3) belegen, statt es in G1 zu behaupten.
- **Pauschales `--omit=optional` ist nicht zu empfehlen [FAKT-Folge aus Lock]:** Es würde neben dem sharp-Tree auch das plattformpassende `@esbuild/linux-x64` mit entfernen und damit ein reguläres Direkt-Dependency (`esbuild`) beschädigen. Wer `sharp` auslassen will, tut das gezielt (Plattform-/Feature-Nachweis), nicht per Pauschalflag.
- Übrige optionale Einträge sind Plattformvarianten fremder Betriebssysteme/CPUs — sie werden auf dem Zielhost von npm ohnehin nicht installiert; „weglassen" ist dort kein Eingriff, sondern Plattformfilterung.

### 4.4 Externe Binaries und Env-Variablen **[FAKT]**

Runtime braucht neben Node die Systemkomponenten **ffmpeg, ffprobe, Chromium/Headless-Shell**. Belege am Tag bzw. im Artefakt:

- README am Tag: „Requirements: Node.js 22.19+ and FFmpeg" (Z.129) **[FAKT]**.
- `Dockerfile.render` am Tag pinnt: **chrome-headless-shell `158.0.8127.107`** (`@puppeteer/browsers install`, amd64), **FFmpeg BtbN `ffmpeg-n8.0.1-66-g27b8d1a017`** (autobuild-2026-02-28-12-59; SHA-256 amd64 `26d2ecd0…`, arm64 `d72cc324…`), `PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true`, `PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium` **[FAKT]**.
- Im Tarball-Dist belegt (nur gelesen): Pin-String `158.0.8127.107` (chunk-5CD5ICZL.js) sowie Env-Schalter u. a. `HYPERFRAMES_BROWSER_PATH`, `PRODUCER_HEADLESS_SHELL_PATH`, `PUPPETEER_EXECUTABLE_PATH`, `HYPERFRAMES_FFMPEG_PATH`, `HYPERFRAMES_FFPROBE_PATH`, `HYPERFRAMES_CHROME_SANDBOX`, `HYPERFRAMES_NO_TELEMETRY`, `HYPERFRAMES_NO_OPTIONAL_INSTALL`, `HYPERFRAMES_NO_UPDATE_CHECK`, `HYPERFRAMES_NO_AUTO_INSTALL` **[FAKT]**. Zusätzlich Cell-C-Belege am Pin (Browser-Auswahlreihenfolge, Cache `~/.cache/puppeteer/chrome-headless-shell`, fail-closed ohne verifizierten Browser) **[PORTIERT]**.
- **Lokale Referenz dieser Maschine [FAKT-Beobachtung, keine Garantie]:** Node `v22.23.5` (`~/.local/node/bin/node`), npm `10.9.9`, ffmpeg/ffprobe `7.1.5-0+deb13u1` (`/usr/bin`), Chromium `156.0.8078.79` (`/usr/bin/chromium`), x86_64, 2 CPU, 6.4 GiB.
- **Lücke zur Provisionierung:** System-Chromium 156 ≠ gepinnte Headless-Shell 158; System-FFmpeg 7.1.5 (Debian) ≠ BtbN-n8.0.1-Docker-Pin. Der belegte Sollzustand für den BeginFrame-Renderpfad ist die gepinnte Headless-Shell **[PORTIERT Cell C]**; System-Chromium als Screenshot-Fallback ist **[ANNAHME]** aus Cell C. Die Entscheidung (Docker-Pins vs. versioniert validierte System-Binaries) gehört zu G2/G3 — G1 hält beide Referenzsätze im Manifest fest und garantiert keinen davon stillschweigend.

---

## 5. Was der Monorepo-Pin zusätzlich mitschleppt (zahlenbasiert)

**[FAKT in G1 nachgeprüft, Methode im Manifest]:** `bun.lock` am Tag gelesen/geparst (272.429 Bytes, SHA-256 `70af6a21…`) → **1005 eindeutige externe `name@version`** — exakt die Cell-B-Zahl **[PORTIERT, gegengeprüft]**. Exakter Versionsabgleich gegen die npm-Closure (126 unique inkl. `hyperframes`):

- Schnittmenge (identische `name@version`): **73**
- Nur npm-Closure (neuere `^`-Auflösungen, z. B. `ws@8.23.2`, `acorn@8.19.2`, plattformspezifische `@img/*@0.35.6`): **53**
- **Nur Monorepo: 932 eindeutige externe `name@version`**

Monorepo gesamt (Cell B **[PORTIERT]**): 1021 unique = 16 intern `@hyperframes/*` + 1005 extern; 1106 bun.lock-Einträge, 1090/1090 extern mit SHA-512-Integrity. Die 932 Monorepo-only-Versionen sind u. a. (Cell B §2, je Paket-`package.json` am Pin inventarisiert):

- **Studio:** React-Peers, Codemirror-Familie, Dockview, Phosphor-Icons, Tailwind/Vite, `mediabunny`, `@tanstack/react-virtual` u. v. m. (26 Studio-Deps + Dev-Tooling) — Editor-Frontend, kein Render-Runtime-Bedarf.
- **Cloud-Runner:** `@hyperframes/aws-lambda` (5× AWS-SDK, CDK-Peers, `@sparticuz/chromium@153.0.0`, `ffmpeg-static`, `ffprobe-static`), `@hyperframes/gcp-cloud-run` (`@google-cloud/storage|workflows`) — für lokale Free-only-Runtime durch G4 ohnehin BLOCK **[PORTIERT Decision §7]**.
- **Engine/Producer-Vollpakete:** `puppeteer ~25.13.0` (voll, inkl. Browser-Download), `chromium-bidi`-Runtime-Locks, `onnxruntime-node@1.21.1` (mit **genestetem `tar@7.5.22`**, 23 GHSA — Cell B/E **[PORTIERT]**), `@google/genai`, `happy-dom`/`jsdom`, 22× `@fontsource/*` (core-devDeps).
- **Dev-/Release-Tooling:** tsup/tsx/vitest/typescript(-native), lefthook (root-`prepare`), knip/fallow/commitlint, `trustedDependencies` [esbuild, ffmpeg-static, lefthook, puppeteer] — Lifecycle-Fläche, die bei einem Quell-Build zusätzlich freizugeben wäre.

Für die lokale Render-Runtime wird **nichts davon benötigt**, weil das npm-Tarball core/engine/producer/studio-server bereits in `dist/` gebündelt enthält und `dependencies` kein `@hyperframes/*`, kein `react`, kein `vite`, kein `onnxruntime-node`, kein volles `puppeteer` führt **[FAKT §3/§4]**. Umgekehrt zeigt der Abgleich eine für G2 wesentliche Entlastung der npm-Closure: **`ws` ist dort mit 8.23.2 aufgelöst** (via `puppeteer-core` `ws ^8.23.0`) — der Monorepo-HIGH GHSA-37g9-w4hg-h9qr (betroffen `ws@8.22.1/8.22.2`, Fix ≥8.23.0) trifft die npm-Closure in dieser aufgelösten Form **nicht**; `tar`, `cross-spawn`, `minimatch`, `glob`, `uuid`, `fast-xml-parser`, `css-what` sind in der npm-Closure **abwesend** [FAKT aus Lock-Vergleich]. Das ersetzt **keinen** OSV-Refresh (G2) — es korrigiert nur die Häufigkeitsannahme „Pin-Befunde ⇒ npm-Befunde".

---

## 6. Pin-Manifest und Provisionierungsanweisung

**Maschinenlesbares Manifest:** `docs/security/hyperframes/g1-artifact-manifest.json` (in G1 erstellt und per `python3 -m json.tool` validiert, §9). Kernkoordinaten:

- npm: `hyperframes@0.10.46`, Tarball-URL wie §1, `shasum dd6a84bf…`, `integrity sha512-MckyJzFv…`, **SHA-256(TGZ) `7c80e1de…`** (selbst berechnet), 9.177.719 B komprimiert / 28.088.506 B entpackt / 818 Dateien, `engines.node >=22.19.0`.
- Git: Tag `v0.10.46` (lightweight → SHA mitschreiben) `3eaf9df9fe76660a16ca1715b683817d8ee8c83e`, Tree `c7e4a26b…`.
- Lizenz: Apache-2.0, Root-`LICENSE` SHA-256 `4259155f…` (10.763 B), Tag=Pin, **nicht im Tarball → spiegeln**.
- Closure: Audit-Lock SHA-256 `e73dd530…` (127 Einträge: 69 regulär / 58 optional / 0 dev; 18 Direkt-Deps mit Range+Resolved im Manifest), SBOM SHA-256 `68dc8163…` (127 Komponenten), `hasInstallScript` nur `esbuild`.
- Binaries: lokale Referenzwerte **und** Upstream-Docker-Pins (§4.4) getrennt festgehalten.
- **Einzige `hasInstallScript`-Stelle / `--ignore-scripts`:** Für `hyperframes` selbst verträglich (keine eigenen Install-Scripts **[FAKT]**); esbuild-Postinstall bleibt als einzelner, im Provisionierungsschritt zu validierender Freigabe-Ausnahme-Kandidat dokumentiert **[ANNAHME bis Smoke-Nachweis, s. Manifest-Schritt 4]**.
- **Floating verboten:** `latest`, Ranges ohne Lock, unversioniertes `npx hyperframes`, `main`/Branch-HEAD, Tag-Name allein, `@hyperframes/cli` als npm-Name (Manifest-Liste).

**Provisionierung (für spätere Zelle, in G1 NICHT ausgeführt):** isoliertes Verzeichnis außerhalb des UGC-Repos → Tarball-Hashprüfung gegen dieses Manifest → `package.json` mit exakt `"hyperframes": "0.10.46"` + Audit-Lock als `package-lock.json` → `npm ci --ignore-scripts --no-audit --no-fund` → esbuild-Smoke (ggf. nur esbuild-Postinstall freigeben) → LICENSE spiegeln → Runtime-Guard-Env setzen (No-Telemetry/No-Update/No-Auto-Install/No-Optional-Install + Browser-/FFmpeg-Pfade auf versionierte Binaries) → Evidence (Befehl/Exit/Lock-SHA/Binary-Versionen/LICENSE-SHA) ablegen. Details + Root-Name-`hf-audit`-Caveat des Audit-Locks: Manifest §`provisioning_instruction_for_later_cell`.

---

## 7. Teilverdikt G1

### `VERIFIED_PASS` (bereit) — mit explizitem Geltungsumfang

**[FAKT-Grundlage]** Artefaktidentität (Registry-Hashes selbst nachgerechnet, alle drei matchen), Tag-Anker (Ziel-SHA/Tree/Daten per GitHub-API), Tag↔npm-Manifest-Äquivalenz (bis auf Paketnamen), LICENSE-Hash Tag=Pin (selbst nachgerechnet), Tarball-Struktur/Größen, Closure-Zahlen (Lock+SBOM nachgezählt, Feature-„70 prod" auf 69 korrigiert), „kein neueres Release" zum Prüfzeitpunkt, Monorepo-Delta (932/73/53, Methode+Cell-B-Gegenprobe), Binary-/Env-Belege (Dockerfile am Tag + Dist-Greps, nur gelesen).

**Kein G1-interner BLOCK:** Jeder offene Punkt liegt in einer nachgelagerten Zelle (G2/G3/G4/G6) oder ist eine dokumentierte Grenze (Rebuild-Bitidentität, Sigstore-Tiefenprüfung, esbuild-Postinstall-Smoke, `sharp`-Smoke).

### Fakt/Annahme-Trennung (Kurzform; vollständige Markierungen im Text)

| Aussage | Typ |
|---|---|
| SHA-256/512/SHA-1 des Tarballs; Registry-`latest`=0.10.46 um 22:05Z | FAKT (selbst gemessen) |
| Tag-Ziel/Tree/Daten; Release 11:08:02Z; Commit-Verify `valid` (GitHub-Aussage) | FAKT (API) / Grenze Schlüsselprüfung |
| `package.json` Tag≡Tarball bis auf `name`; Pin-`package.json`≡Tag | FAKT (JSON-Vergleich) |
| LICENSE Tag≡Pin, SHA-256 `4259155f…`; Tarball ohne Root-LICENSE | FAKT (selbst gehasht/gelistet) |
| 127er-Closure (69/58/0), nur esbuild `hasInstallScript`, keine hyperframes-Install-Scripts | FAKT (Lock/Tarball gelesen) |
| `sharp` lazy-optional (`loadSharp`, Null-Fallback, `loadOrInstall`) | FAKT (Dist-Text gelesen) |
| Render läuft vollständig ohne `sharp` | ANNAHME (Smoke in G2/G3 ausstehend) |
| `--ignore-scripts` + esbuild-Fallback funktioniert | ANNAHME (Provisionierungs-Smoke ausstehend) |
| Monorepo-Zahlen 1021/1005, HIGH-CVE-Listen, Tree-Umfänge 13451/13452 | PORTIERT (Zellen A/B/E), 1005er-Zahl per bun.lock-Parse gegengecheckt |
| System-Chromium 156 als Screenshot-Fallback ausreichend | ANNAHME (Cell C; BeginFrame braucht verifizierte Shell) |
| Bit-identischer Rebuild aus Tag = Tarball | NICHT BEHAUPTET (Grenze §3.4) |

---

## 8. Risiken für G2 / G3 / G6

### G2 (CVE-Triage auf der npm-Closure)
- **Entlastung mit Restauftrag:** Die monorepo-basierten HIGH-Treffer `ws@8.22.x` und `tar@7.5.22` (nested unter `onnxruntime-node`) sind in der npm-Closure aufgelöst bzw. abwesend (`ws@8.23.2`) **[FAKT §5]**. G2 darf daraus **kein** „0 CVEs" ableiten: Es steht weiterhin ein **vollständiger OSV-Refresh auf den 127 Einträgen** (inkl. `semver@7.8.6` im sharp-Tree, `chromium-bidi@157.0.8090-0`, `esbuild@0.28.2`) zum Provisionierungszeitpunkt aus; die Feature-`npm audit` (0 Treffer) ist dafür zu schmal **[Grenze, PORTIERT Decision G7]**.
- **Runtime-Fläche bleibt:** `puppeteer-core`/`@puppeteer/browsers` (Browser-Ensure-Downloadpfad), `giget`, `undici`, `open`, `adm-zip`/`yauzl` im Bundle + `loadOrInstall`-Verhalten bei optionalen Paketen. Ohne `HYPERFRAMES_NO_AUTO_INSTALL`/`HYPERFRAMES_NO_OPTIONAL_INSTALL` drohen Laufzeit-Installationen — zentraler Guard-Punkt (Manifest-Schritt 6) **[FAKT (Env+Codepfad gelesen), Enforcement = G4]**.
- **`sharp`-Entscheid:** Mit-Install (größere native Fläche `@img/*`) vs. Weglassen (Smoke-Nachweis nötig) ist eine G2-Sicherheitsabwägung auf belegter Optionalität (§4.3), kein G1-Folklore.

### G3 (Lizenzinventur + Binary-Herkunft)
- **LICENSE-Mirroring ist Pflicht, kein Detail:** Tarball ohne Root-LICENSE **[FAKT]**; ohne Spiegel liegt eine Redistribuierung der Runtime ohne mitgeführten Lizenzvolltext vor. Das Manifest pinnt die Spiegel-Quelle (Tag-Root-`LICENSE`, SHA-256 `4259155f…`) **[PORTIERT Bedingung C2]**.
- **Drittmaterial im Tarball:** `dist/contract/LICENSE-Unicode.txt` (Unicode V3), gebündelte GSAP-Versionen unter `dist/vendor/npm/gsap@3.14.2` **und** `gsap@3.15.0`, 251 `dist/skills/**`-Dateien, Studio-Assets, OFL-Fonts (`OFL-*.txt`) **[FAKT aus Tarball-Liste]**. Pro übernommenem Teil bleibt die Cell-A-Drittinventur (GSAP Standard License ≠ OSI, OFL, MPL/CC-BY/ODbL im Repo-Kontext) **BLOCK bis zur Einzelinventur** **[PORTIERT]** — durch die Artefaktwahl nicht erledigt.
- **Binary-Provenienz offen:** Docker-Pins (BtbN-FFmpeg n8.0.1 mit SHA-256s, Headless-Shell 158.0.8127.107) vs. lokale System-Binaries (7.1.5/156) **[FAKT §4.4]** — G3 muss Herkunft+Hashes der tatsächlich provisionierten Binaries festschreiben (Chrome-for-Testing/Playwright-Herkunft der Headless-Shell eingeschlossen) oder die Docker-Pins als Provisionierungsziel übernehmen. Stillschweigendes „System passt schon" ist durch G1 nicht gedeckt.

### G6 (Hardware/Performance/Zielgerät)
- Es existieren **keine belegten numerischen Mindestanforderungen** (RAM/CPU/GPU) upstream **[PORTIERT Cell C]**; G1 liefert bewusst keine Kapazitätszahlen.
- Die hier beobachtete Maschine (x86_64, 2 CPU, 6.4 GiB, Node 22.23.5) ist **Referenz, nicht Benchmark** **[FAKT-Beobachtung]**. Render-Durchsatz, BeginFrame-Verhalten auf Software-GPU/SwiftShader, Parallelität und Speicherlimits müssen auf dem tatsächlichen Zielgerät (insb. unter der UGC-`<23`-Node-Schranke) gemessen werden, bevor G6-Zusagen möglich sind.
- Tarball-Größen (9.2 MB / 28.1 MB entpackt) sind dagegen hart gepinnt **[FAKT]** — Budgetierung von Plattenplatz für Artefakt + Closure + Browser-Cache ist daraus ableitbar, sobald die provisionierte Closure (Plattformfilter) in der Provisionierungszelle vermessen wird.

---

## 9. Ausgeführte Kommandos und Exit-Codes (G1, Auswahl der Belegkommandos)

Alle Kommandos read-only bzw. ausdrücklich erlaubtes `npm pack` in `/tmp/opencode/hf01-g1-tmp`. Kein Install, keine Ausführung von HyperFrames, kein Schreiben außerhalb der zwei G1-Dateien + Tmp.

| # | Kommando (Kern) | Exit | Ergebnis (Kurz) |
|---|---|---|---|
| 1 | `git -C …/hf-prod-engine rev-parse HEAD` / `branch --show-current` / `status --short` | 0 | HEAD `c92f3531…`, Branch `feature/hf-production-engine` |
| 2 | `date -u` (Start/Ende) | 0 | Fenster 2026-12-15T22:05:25Z–22:09:41Z |
| 3 | `node -v` / `npm -v` / `ffmpeg -version` / `ffprobe -version` / `chromium --version` / `which …` / `uname -m; nproc; free -h` | 0 | §4.4-Referenzwerte |
| 4 | `npm view hyperframes version dist-tags --json` | 0 | `latest=0.10.46` um 22:05Z |
| 5 | `npm view hyperframes time --json` (Tail) | 0 | letzte Version `0.10.46` @ `2026-12-15T11:23:53.160Z` |
| 6 | `npm view hyperframes@0.10.46 dist --json` (+ deps/engines/bin/license) | 0 | shasum/integrity/tarball/fileCount 818/unpackedSize; 18 Deps |
| 7 | `gh api …/releases/latest` + `?per_page=5` + `git/ref/tags/v0.10.46` + `commits/3eaf9df9…` | 0 | Release `v0.10.46` @11:08:02Z → `3eaf9df9…`, Tree `c7e4a26b…`, verified `valid` |
| 8 | `gh api …/compare/3eaf9df9...a8f43676` (+ `--jq files/commits`) | 0 | `ahead_by=12`, 49 Dateien (Liste §2) |
| 9 | `gh api …/commits/a8f43676…`; `…/license?ref=` (Tag+Pin) | 0 | Pin-Tree/Datum; LICENSE-Blob `ae06b37e…` beidseits |
| 10 | `npm pack hyperframes@0.10.46 --pack-destination /tmp/opencode/hf01-g1-tmp` | 0 | Tarball 9.177.719 B; shasum wie Registry |
| 11 | `sha256sum` / `sha1sum` / `stat` auf dem TGZ; Python-SHA-512-Base64 | 0 | SHA-256 `7c80e1de…`; SHA-1+SHA-512 matchen Registry exakt |
| 12 | `tar -tzf` → Liste (818) / `grep -c dist/` / `grep -i license`; `tar -xzf` (nur Lesen) | 0 | 814 dist-Dateien; keine Root-LICENSE; `package.json` wie §3.1 |
| 13 | Fetches `cli/package.json`@Tag/@Pin + `LICENSE`@Tag/@Pin (curl raw) + `sha256sum`/`wc -c`/`diff` | 0 | LICENSE Tag≡Pin `4259155f…`; Tag≡Pin-pkg; Tag≡Tarball-pkg bis auf `name` |
| 14 | Python-JSON-Vergleich (tag/pin/tarball: deps/engines/license/scripts) | 0 | einzige Diff: `name`; keine Install-Scripts |
| 15 | Python-Auswertung Audit-Lock + SBOM + npm-audit (Zählung, optional/dev, Integrities, Resolved-Versionen) | 0 | 127 = 69+58+0; SBOM 127; audit 0; Lock-SHA `e73dd530…` |
| 16 | `curl …/attestations/hyperframes@0.10.46` (read-only) + Python-Strukturprobe | 0 | Sigstore-Bundle + SLSA-PredicateType vorhanden |
| 17 | `curl bun.lock`@Tag → SHA/Bytes; Python-Regex-Parse + Mengenabgleich vs. CLI-Lock | 0 | 1005 unique extern; ∩73 / CLI-only 53 / Mono-only 932 |
| 18 | Greps im entpackten Dist (`HYPERFRAMES_*`, `loadSharp`, `158.0.8127.107`, `runtimeVersion.js` gelesen) | 0 | Env-Liste §4.4; sharp-lazy §4.3; Node-Check ≥22.19 |
| 19 | `curl Dockerfile.render`@Tag + `README.md`@Tag, `grep -n` | 0 | FFmpeg-/Chrome-Pins §4.4; „Node 22.19+ and FFmpeg" |
| 20 | `sha256sum` Feature-Audit-Dateien (Lock, SBOM, npm-view, npm-audit, Audit-MD) | 0 | Hashes wie Manifest/§4.2 |
| 21 | Nach Dateierstellung: `python3 -m json.tool g1-artifact-manifest.json` + `git status --short` (Scope) | 0 | JSON valide; nur die zwei G1-Dateien neu (s. §10) |

Negativ-/Grenzfälle wurden nicht geglättet: Tarball ohne Root-LICENSE (statt „LICENSE enthalten" anzunehmen), Feature-„70 prod" auf 69 korrigiert, Sigstore-Kette nicht tiefenverifiziert, Rebuild-Bitidentität nicht behauptet, `sharp`-/esbuild-Lauffähigkeit als Annahme markiert.

---

## 10. Scope-Einhaltung und offene Übergaben

- **Geändert/erstellt im Worktree:** ausschließlich `docs/security/hyperframes/G1-ARTIFACT-SELECTION.md` und `docs/security/hyperframes/g1-artifact-manifest.json` (beide neu). Vorhandene Dirty-Files/`hf01-pin-audit-20261215/`-Untracked des Ziel-Worktrees wurden nicht angefasst. Haupt-Checkout, Branch PR#143 und sonstige Worktrees unverändert. Kein Commit (Parent/Orchestrator zieht die zwei Dateien nach Prüfung in den Draft).
- **Übergaben:** G2 = OSV-Refresh der 127er-Closure + `sharp`-Mitnahmeentscheidung + esbuild-Postinstall-Smoke (Provisionierung); G3 = LICENSE-Spiegelung + Drittinventur (GSAP/Skills/Unicode) + Binary-Herkunft (Docker-Pins vs. System); G4-verflochten = Runtime-Guard-Env (§6 Schritt 6); G6 = Zielgeräte-Benchmark. G1 selbst ist damit revisionsfähig geschlossen: Bei einem nachträglich auftauchenden `>0.10.46` ist G1 **nicht stillschweigend** zu aktualisieren, sondern als neue Auswahl mit eigenem Diff (Version/Datum/Security-Fixes) erneut zu entscheiden.

**Empfohlene nächste Aktion (Parent):** G1-Artefakte in Draft-PR #164 aufnehmen (nach Prüfung), danach G2 mit dem Manifest als einzigem Pin-Eingang starten — kein paralleler Pin, kein Floating.

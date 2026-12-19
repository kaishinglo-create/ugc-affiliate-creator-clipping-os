# HF-01 Security Gate Resolution — G3 GSAP Decision Packet (MECE-Zelle G3-GSAP)

- **Task-ID:** `HF01-G3-GSAP`
- **Gate:** HF-01 · Zelle **G3-GSAP** (Auflösung des Blockers `G3-O1` aus `G3-LICENSE-INVENTORY.md`)
- **Artefakt:** npm-Tarball `hyperframes@0.10.46`, sha256 `7c80e1deef66ee7b73485472641b7e430e9cf6168c66acaddedc51a215a2eb77` (in dieser Zelle nachgerechnet, deckungsgleich mit G1/G3)
- **Datum:** 2026-12-15 (UTC) · Lizenz-Fetch 2026-12-15T22:32:32Z
- **Dieses Paket:** `docs/security/hyperframes/G3-GSAP-DECISION-PACKET.md`
- **Lizenztext-Beilage:** `docs/security/hyperframes/GSAP-STANDARD-LICENSE.txt`, sha256 `5f6259b38053c894d2370b8683f4d817a627d036a83cad3758cfad7d9dc0e293` (68 Zeilen, 5578 Bytes; davon Provenienz-Kopfzeile + unveränderter Lizenztext-Body)

> **Keine Rechtsberatung.** Dieses Paket belegt Fakten (Lizenzvolltext, Tarball-Dateien, Code-Referenzen) und stellt Optionen gegenüber. Jede Anwendung der Lizenzbegriffe auf UGC OS ist als **[EINORDNUNG]** markiert und ersetzt keine Rechtsprüfung. **Die Entscheidung trifft der Owner.**
>
> **Grenzen der Zelle:** nur Lesen im Tarball-Extrakt; keine Ausführung/kein Render von HyperFrames im Repo (einzig dokumentierte Import-Probe `--help` in einer Wegwerf-Kopie unter `/tmp/opencode/hf01-g3gsap-tmp/probe/`); keine Installation; kein Kontakt zu Webflow/GreenSock; nur die beiden exklusiven Dateien geschrieben; kein Commit.

---

## 1. Belege — selbst beschafft (nicht vom Parent übernommen)

| # | Prüfung | Kommando (Kern) | Exit | Ergebnis |
|---|---|---|---|---|
| 1 | UTC-Zeit | `date -u +"%Y-%m-%dT%H:%M:%SZ"` | 0 | `2026-12-15T22:32:32Z` (Fetch-Zeitpunkt) |
| 2 | Tarball-Hash | `sha256sum /tmp/opencode/hf01-g1-tmp/hyperframes-0.10.46.tgz` | 0 | `7c80e1de…eb77` = G1/G3 ✅ |
| 3 | Lizenzseite | `curl -sSL https://gsap.com/standard-license/ -o gsap-standard-license.html` | 0 | HTTP 200, 76095 Bytes, HTML-sha256 `a1f3fa5869b13aed07c7fdc3976af39343e125d4d6eeeb1f9ba2f3e4adbbf7a3` |
| 4 | HTML→Text | `python3 /tmp/opencode/hf01-g3gsap-tmp/extract_license.py` (stdlib `html.parser`, nur `<div id="license">`) | 0 | `found=True`, Body 57 Zeilen / 4508 Bytes, Body-sha256 `9f49f963…b8d8` |
| 5 | npm gsap 3.14.2 | `npm view gsap@3.14.2 version license` | 0 | `license = "Standard 'no charge' license: https://gsap.com/standard-license."` |
| 6 | npm gsap 3.15.0 | `npm view gsap@3.15.0 version license` | 0 | identischer License-String ✅ |
| 7 | Vendor-Inventur | `find dist/vendor -type f`, `sha256sum`, `head` je Datei, `grep -i bonus`, `grep SPDX` | 0 (grep ohne Treffer: 1) | 6 Dateien, s. §2.1; `bonus`=0 Treffer, `SPDX`=0 Treffer |
| 8 | Studio-Bundle | `grep -o standard-license/GreenSock/GSAP [0-9.]*` je `dist/studio/assets/*.js` | 0 | nur `index-BHsxQUtc.js` mit GSAP, s. §2.2 |
| 9 | Renderpfad | `grep -r` + Python-Kontext-Slices in `dist/*.js` (s. §2.3) | 0 | Producer/Capture/Studio-Server-Code gelesen |
| 10 | Entfernungs-Probe (Tmp-Kopie) | Kopie nach `/tmp/…/probe/package`, dort `dist/vendor` + `dist/studio` entfernt; `timeout 25 node bin/hyperframes.mjs --help` | 0 | Hilfe Exit 0 (s. §2.4) |
| 11 | Probe-Kontrolle | dieselbe Kopie **mit** Vendor/Studio: `node bin/hyperframes.mjs render --help` | 1 | Exit 1 **in beiden Varianten identisch**: `Cannot find package 'hono'` (Tarball ohne `node_modules`; keine Installation erlaubt) — Probe damit für `render` nicht aussagekräftig, s. §2.4 |

**Extrakt-Pfad (Transparenz):** Der in der Aufgabenstellung genannte Pfad `/tmp/opencode/hf01-g3-tmp/extract/package` existiert nicht; `/tmp/opencode/hf01-g3-tmp/` enthält nur G3-Skripte/-JSONs. Genutzt wurde der von G3 selbst verwendete Extrakt `/tmp/opencode/hf01-g1-tmp/extract/package` (818 Dateien; Tarball-Hash s. Zeile 2 = G1). Alle Pfade unten sind relativ zu diesem Extrakt (`dist/…` wie im Tarball).

**Lizenztext-Datei:** `GSAP-STANDARD-LICENSE.txt` trägt eine Provenienz-Kopfzeile (Quelle, Fetch-Datum UTC, HTML-sha256/-Bytes, Extraktionsmethode) und danach den Lizenztext unverändert (Extraktion ersatzlos aus der HTML-Textschicht; CSS-generierte Listenbuchstaben und Hyperlink-Ziele fehlen methodenbedingt — der einzige externe Link im Text, Terms of Service → `https://webflow.com/legal/terms`, ist in der Kopfzeile vermerkt). sha256 der Gesamtdatei: **`5f6259b38053c894d2370b8683f4d817a627d036a83cad3758cfad7d9dc0e293`**.

---

## 2. GSAP-Verwendung im Artefakt (Karte)

### 2.1 (a) Vendored Dateien — `dist/vendor/npm/gsap@<version>/dist/` (6 Dateien)

| Datei (rel. zu `dist/vendor/npm/`) | Bytes | Header-Version | Copyright im Header | sha256 |
|---|---|---|---|---|
| `gsap@3.14.2/dist/gsap.min.js` | 72779 | GSAP 3.14.2 | Copyright 2025, GreenSock | `c174bfce53a729418d57a8ad8625e7247c793a22fef8e2851e3cfa3de9cd8280` |
| `gsap@3.14.2/dist/CustomEase.min.js` | 7143 | CustomEase 3.14.2 | Copyright 2025, GreenSock | `2dae8ef6daba66ce7b527b1f46a5695ba325b21ad5b4d73e4a843753c65415f6` |
| `gsap@3.14.2/dist/MotionPathPlugin.min.js` | 22002 | MotionPathPlugin 3.14.2 | Copyright 2025, GreenSock | `aa5f955ca4ce3095ebe5726f43a46b72532230edb3501b28fb853f189f023cab` |
| `gsap@3.15.0/dist/gsap.min.js` | 72927 | GSAP 3.15.0 | Copyright 2026, GreenSock | `92bb9a96476f983d212a2bc4f54c889039c1696dd4461d40a736860938570fbb` |
| `gsap@3.15.0/dist/CustomEase.min.js` | 7143 | CustomEase 3.15.0 | Copyright 2026, GreenSock | `466e426a5c60c21c94b15a30a3dffacac9bb39ce8f4e07d071d7d4bb1be43390` |
| `gsap@3.15.0/dist/MotionPathPlugin.min.js` | 22002 | MotionPathPlugin 3.15.0 | Copyright 2026, GreenSock | `ace44a07c6c179f5347d9b46a152d468e4c9f272ee0d68bf0354e00d60000693` |

Header wörtlich (beispielhaft, alle 6 Dateien gleiches Muster; erste Zeile = Modulname + Version):

```
/*!
 * GSAP 3.14.2
 * https://gsap.com
 *
 * @license Copyright 2025, GreenSock. All rights reserved.
 * Subject to the terms at https://gsap.com/standard-license.
 * @author: Jack Doyle, jack@greensock.com
 */
```

Befunde zu den gestellten Detailfragen:

- **Version ↔ Datei:** Verzeichnisname = Header-Version = Dateiinhalt-Version (je Modul eigene Zeile: `GSAP` / `CustomEase` / `MotionPathPlugin`). Keine Quervermischung.
- **„Bonus"-Markierung:** **Keine.** `grep -ri bonus dist/vendor` = 0 Treffer (Exit 1); kein „Club"-/„bonus"-Wort im Header. CustomEase und MotionPathPlugin tragen in beiden Versionen denselben Standard-License-Header wie der Kern. (Ob diese Module historisch „Bonus"-Plugins waren, ist aus dem Tarball nicht ableitbar; der Lizenztext selbst sagt in der FAQ, früher nur für Mitglieder verfügbare Plugins wie SplitText/MorphSVG seien nun ohne Charge nutzbar — Zitat §3.)
- **SPDX:** kein SPDX-Identifier in den 6 Dateien (`grep SPDX` Exit 1).
- **Volltext im Tarball:** keiner (nur URL-Verweis im Header).
- **Versionsdifferenz:** CustomEase/MotionPathPlugin unterscheiden sich zwischen 3.14.2 und 3.15.0 nur in 5 Bytes (`cmp -l`), d. h. praktisch nur Header (Version/Jahr). `gsap.min.js` unterscheidet sich substanziell (59366 abweichende Bytes).
- **Kein `package.json` neben `dist/`** in den Vendor-Verzeichnissen (nur die 3 `.min.js`). Relevant für §2.3: der Versions-Check in `resolveGsapVendorDir()` überspringt einen fehlenden Manifest-Eintrag (`manifest && version !== …`).

### 2.2 (b) Studio-Bundle — `dist/studio/assets/index-*.js`

| Datei | Bytes | GSAP-Befund |
|---|---|---|
| `index-BHsxQUtc.js` | 4832074 | **3 GSAP-Banner**, je 3.15.0: `GSAP 3.15.0` (`@license Copyright 2008-2026, GreenSock…`), `CSSPlugin 3.15.0`, `paths 3.15.0` (letztere ohne `@license`-Präfix, sonst gleicher Wortlaut mit `https://gsap.com/standard-license`). `standard-license`=3, `GreenSock`=4 (3 Banner + 1× Code-Referenz `Sf.GreenSockGlobals`). Code-Strings: `CustomEase` 4×, `MotionPathPlugin` 12× — **ohne** eigenen Banner (`CustomEase 3.` = 0). |
| `index-DLbgeNir.js` | 810045 | 0 GSAP (enthält mediabunny/MPL, G3-O2) |
| `index-Dv67Vrl6.js` | 333113 | 0 GSAP |
| `hyperframes-player-*.js`, `parent-audio-*.js`, `pausedVideoDecoder-*.js`, `runtimeScriptFromStudio-*.js` | — | je 0 GSAP-Treffer |

`dist/studio/index.html` lädt `index-BHsxQUtc.js` als `<script type="module" crossorigin src="/assets/index-BHsxQUtc.js">` — das Studio-Bundle ist also die Studio-Oberfläche selbst; GSAP ist dort einkompiliert (nicht als Vendor-Datei referenziert). Gesamttarball: Der String `standard-license` kommt in `dist/` **ausschließlich** in den 6 Vendor-Dateien (je 1×) und in `index-BHsxQUtc.js` (3×) vor — 7 Dateien total. Die Browser-Runtime `dist/hyperframe.runtime.iife.js` enthält **keine** GSAP-Library und kein Banner (0 Treffer), wohl aber GSAP-*Behandlungscode* (§2.3).

### 2.3 (c) CLI-/Renderpfad — wer lädt GSAP wann?

Alle Aussagen aus gelesenen Code-Stellen in `dist/*.js` (Kommentarzeilen der Bundles nennen die Upstream-Quelle, z. B. `// ../producer/src/services/bundledScripts.ts`).

| Datei / Stelle | Mechanik (Fakt aus Code) |
|---|---|
| `chunk-VOZX4DO4.js`, Abschnitt `../core/dist/gsapCdn.js` | Konstanten: `GSAP_CDN_VERSION = "3.15.0"`, `GSAP_CDN_BASE_URL = "https://cdn.jsdelivr.net/npm"`, daraus `GSAP_CDN = https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js`. `namesMotionPath(script)` = Regex auf `motionPath["']?\s*[:{]`. `motionPathPluginUrl()` baut die Plugin-URL neben der Core-Datei bzw. über Mirror/Local-Root. |
| `chunk-VOZX4DO4.js`, Templates (`generateHyperframesHtml`) | Generierte Kompositionen bekommen bei `includeScripts` den Tag `<script src="${GSAP_CDN}"></script>` plus ein generiertes Timeline-Skript (`generateGsapTimelineScript`). GSAP kommt hier also **aus dem Template**, nicht aus einer Nutzer-Entscheidung. |
| `chunk-VOZX4DO4.js`, `../core/dist/adapters/gsap.js` | `createGSAPFrameAdapter({timeline, fps})` wrapt ein **übergebenes** Timeline-Objekt (`pause()`, `seek()`, `totalDuration()`). Er importiert die GSAP-Library nicht. |
| `chunk-HE46YOT3.js` (`src/server/gsapVendor.ts`) | `GSAP_VENDOR_FILES = {gsap.min.js, CustomEase.min.js, MotionPathPlugin.min.js}`. `resolveGsapVendorDir()` probiert der Reihe nach: `<__dirname>/vendor/npm/gsap@3.15.0/dist`, dann `../../dist/<vendor>`, dann ein installiertes npm-`gsap` (Monorepo-Fall). Bedingung: `gsap.min.js` existiert; falls ein `../package.json`-Manifest lesbar ist, muss dessen Version `3.15.0` sein (fehlendes Manifest im Tarball-Vendor wird durchgelassen). Ergebnis `null` statt Fehler, wenn nichts passt. `bundledGsapFor(url)` liefert nur für URLs unter der CDN-Dist und nur die 3 Vendor-Dateinamen Bytes aus. |
| `render-G4DT7D5F.js` (≈Z.1442) | Vor `loadProducer()`: `gsapVendorDir = resolveGsapVendorDir()`; falls gefunden und Env `HYPERFRAMES_GSAP_VENDOR_DIR` nicht gesetzt → Env auf dieses Verzeichnis setzen. Kein Fehlerpfad bei `null`. |
| `chunk-GHNKREJK.js` (`../producer/src/services/bundledScripts.ts` + `inlineExternalScripts`) | `vendorDir()` = Env `HYPERFRAMES_GSAP_VENDOR_DIR` oder `<dist>/vendor/npm/gsap@3.15.0/dist`. `bundledScript(url)`: nur wenn URL exakt `https://cdn.jsdelivr.net/npm/gsap@<3.x.y>/dist/<Datei>.min.js` matcht; bei Version ≠ 3.15.0 wird das **Geschwister-Verzeichnis** `gsap@<version>` gelesen (das erklärt die parallele 3.14.2-Auslieferung). `inlineExternalScripts` ersetzt externe `<script src=http…>`-Tags durch Inline-Code: zuerst lokale Vendor-Bytes (mit Integrity-Prüfung, falls `integrity`-Attribut gesetzt), sonst Netzwerk-Download (max. 32 Remotes/60 s/Rahmenbedingungen im Code); bei Download-Fehler Fallback `bundledGsapStandIn` (beliebige `gsap@3`-Datei aus dem 3.15.0-Vendor, Warnung `"using the host's own GSAP instead"`), außer wenn per Integrity gepinnt. Bleibt alles leer: Warnung, der Render könne fehlschlagen, „if this script is required (e.g. GSAP)". |
| `chunk-MJQX24TG.js` (`src/capture/navigateForCapture.ts`, `serveBundledGsap`) | Während der Headless-Capture per CDP `Fetch` abgefangene Requests auf `${gsapCdnDist()}*` werden mit `bundledGsapFor()` beantwortet (nur 3.15.0-CDN-Pfad + 3 Dateinamen); sonst `Fetch.continueRequest` → echtes Netz. |
| `studioServer-ALX3OXQV.js` | Route `GET /api/vendor/npm/gsap@3.15.0/dist/:file` liefert nur die 3 Dateinamen aus `resolveGsapVendorDir()`, sonst 404. `gsapLocalRoot: gsapVendorDir ? "/api/vendor/npm" : undefined` geht an Preview/Lint-Konfiguration. |
| `chunk-L3HGT4XX.js` (Preview/Studio-Server) | `resolvePreviewGsap()`/`previewMotionPathSrc()` (VOZX): MotionPathPlugin-URL wird aus `mirror`/`gsapFile`/Local-Root abgeleitet; `htmlUsesMotionPath()`/`htmlHasCustomEase()` prüfen den Kompositions-HTML-Text. |
| `hyperframe.runtime.iife.js` + `chunk-HCARRPAP.js` (Browser-Runtime, in Komposition/Pages geladen) | Enthält **keine** GSAP-Library. Sie (1) leitet die MotionPathPlugin-URL relativ zur geladenen `gsap.min.js` ab (`motionPathBesideGsap`) bzw. über Mirror/Local-Root (`…/gsap@<v>/dist/MotionPathPlugin.min.js`), (2) installiert mit `__hfCustomEaseInstalled` einen eigenen Ease-Parser auf dem vorhandenen `gsap`-Objekt (u. a. `spring`/`wiggle`/`custom`/`hold`), (3) registriert `deterministicAdapters` inklusive GSAP-Adapter neben CSS/WAAPI/Lottie/Three u. a.; beim Seek wird der GSAP-Adapter übersprungen, wenn **keine** `capturedTimeline` existiert. |
| `dist/skills/hyperframes/assets/frame-presets/*/caption-skin.html` (13 Dateien) | Referenzieren hart `https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js` (je 1×). Über `bundledScript` wird dafür lokal die 3.14.2-Vendor-Datei gelesen. |

**Beantwortung der Leitfrage:** Der Producer lädt Vendor-GSAP **nicht** „weil ein Adapter gewählt wurde", sondern weil die Komposition (oder das generierte Template) eine jsdelivr-GSAP-`<script src>` enthält bzw. der Capture-Prozess eine solche CDN-URL anfordert. Der GSAP-*Frame-Adapter* in Runtime/Core ist dagegen konditional: er wirkt nur, wenn die Komposition tatsächlich eine GSAP-Timeline registriert hat (`capturedTimeline`); CSS-/WAAPI-/Lottie-Kompositionen laufen über die übrigen deterministischen Adapter. Reine CSS/WAAPI-Kompositionen ohne externes GSAP-Skript erreichen die Vendor-Lesepfade nicht (`inlineExternalScripts` endet ohne externe Skripte sofort; `bundledScript` scheitert am Regex ohne Dateizugriff).

### 2.4 (d) Entfernbarkeit — Hypothesen (statisch) + Prüfauftrag an G6

Statische Import-Kette: `bin/hyperframes.mjs` → `dist/runtimeVersion.js`, `dist/compileCache.js`, `dist/cli.js` (lazy via `await import`). Vendor-Dateien werden **nirgends statisch importiert**, sondern per `fs` zur Laufzeit gelesen — alle Lesepfade sind null-tolerant (`existsSync`-Guard, `read() → null`, `resolveGsapVendorDir() → null`, `bundledGsapFor() → null` → `continueRequest`/Download-Fallback). Die Studio-Assets sind statische Browser-Dateien, keine Node-Importe von `cli.js`/`render-*.js`.

Empirische Probe (nur Tmp-Kopie, **kein Render**): Nach Entfernen von `dist/vendor` **und** `dist/studio` aus der Kopie lieferte `node bin/hyperframes.mjs --help` Exit 0 mit vollständiger Befehlsliste. `render --help` scheiterte in Kopie **mit und ohne** Entfernung identisch (Exit 1, `Cannot find package 'hono' … chunk-GHNKREJK.js`, Ausgaben byte-identisch) — die aufgerufene Render-Modulschicht braucht installierte Dependencies, die der Tarball nicht enthält und diese Zelle nicht installieren durfte. Die Probe belegt daher nur: Top-Level-CLI-Start ist vendor/studio-unabhängig; über `render` selbst ist sie ohne Deps **nicht** aussagekräftig.

| ID | Hypothese [EINORDNUNG aus Code] | Prüfauftrag (G6-Smoke, mit installierten Deps, im Tmp/Gerät) |
|---|---|---|
| H1 | CLI-`render` startet/importiert auch ohne `dist/vendor` + `dist/studio` (alle Pfade null-tolerant). | Smoke 0: `render --help` + Mini-Render in Kopie ohne Vendor/Studio → Exit/Output belegen. |
| H2 | Eine **GSAP-Komposition** (jsdelivr-`gsap.min.js`-Referenz wie in Templates/`caption-skin.html`) rendert **offline ohne Vendor nicht zuverlässig**: Producer fällt auf Netzwerk-Download zurück; bei blockiertem Netz greift nur die Stand-in-Warnung bzw. „render may fail"; Capture-Intercept lässt die CDN-Anfrage ans Netz durch. | Smoke 1: GSAP-Komposition, Netz aus, ohne Vendor → Ergebnis (Fehler vs. Standbild) dokumentieren. |
| H3 | Eine **reine CSS/WAAPI-Komposition** (kein GSAP-Skript, keine `motionPath`-Nutzung) rendert ohne Vendor/Studio wie mit. | Smoke 2: CSS/WAAPI-Mini-Komposition, Netz aus, ohne Vendor/Studio → MP4-Hash/-Sichtprobe gegen Variante mit Vendor vergleichen. |
| H4 | `preview`/Studio ohne Studio-Assets: Web-UI liefert 404 für das Modul `index-BHsxQUtc.js`; Preview-GSAP fällt auf CDN zurück (`gsapLocalRoot=undefined`). Für einen reinen Render-Betrieb ohne Studio unerheblich. | Nur prüfen, falls HF-02 Studio ausliefert — sonst entfällt H4 als Gate-Punkt. |
| H5 | MotionPath-Kompositionen brauchen die Plugin-Datei neben der Core-Datei; ohne Vendor hängt das an Netzwerk/CDN bzw. am Mirror-Feature. | Smoke 3 (nur falls MotionPath im Produktprofil vorgesehen): Komposition mit `motionPath:` offline ohne Vendor. |

**Zwischenurteil zu (d) [EINORDNUNG]:** „Vendor + Studio löschen bricht `render`“ ist so pauschal **falsch** (Start/Hilfe und mutmaßlich Nicht-GSAP-Render sind unbetroffen); „löschen ist folgenlos“ ist ebenso falsch (offline GSAP-/MotionPath-Render und Studio-UI entfallen). Option B (§4) ist nur für ein explizit GSAP-freies Produktprofil gangbar — und nur nach Smoke 0–2.

---

## 3. Lizenzanalyse für UGC OS (Faktzitate + [EINORDNUNG])

Quelle aller Zitate: `GSAP-STANDARD-LICENSE.txt` (beigelegt; effektiv 30.04.2025, zuletzt geändert 30.05.2025, Copyright © 2025 Webflow). Daneben der npm-`license`-String beider Versionen (identisch, §1) und die Datei-Header (§2.1: GreenSock). **[Fakt]** Header nennen „GreenSock“, der Volltext Webflow als Lizenzgeber/Eigentümer; eine Auflösung dieser Benennungsdifferenz ist aus den Belegen nicht ableitbar und wird hier nicht vorgenommen.

### 3.1 Kernbestimmungen (wortnah zitiert)

| Bestimmung | Wortlaut (Kern, im Beilage-Text nachlesbar) |
|---|---|
| „Permitted Uses" (I) | „the implementation and/or use of GSAP Products on any website, web application, or digital interface by any person or entity (which may include, for clarity, those of companies that compete with Webflow in other areas of business)" |
| „Prohibited Uses" (I) | „any implementation and/or use of GSAP Products in tools that allow users to build visual animations without code that encourages, induces, or materially assists in creating a solution that competes with Webflow's visual animation building capabilities" |
| „Competitive Products" (I) | „any software, tool, or service that enables users to create, edit, or manage animations through a visual interface or builder similar to Webflow" |
| Grant (II) | „non-exclusive, worldwide license to use, reproduce, display, and implement GSAP Products **solely for Permitted Uses**" |
| Restrictions (III) | Verboten: (1) Einsatz für Prohibited Uses ohne vorherige schriftliche Zustimmung; (2) Reverse Engineering zum Zweck der Schaffung von Competitive Products; (3) Entfernen/Verändern proprietärer Hinweise oder Markenzeichen. Sonstiges Änderungsverbot steht in III nicht. |
| Ownership (IV) | Alle IP-Rechte verbleiben ausschließlich bei Webflow; keine Übertragung. |
| Termination (V) | Bei Verstoß kann Webflow kündigen/widerrufen; dann Nutzung einstellen und alle Kopien vernichten. |
| Änderungen (VI) | Webflow darf die Lizenz per Website-Posting ändern; fortgesetzte Nutzung = Zustimmung. Wer nicht zustimmt, darf Versionen ab Wirksamwerden nicht nutzen, **darf aber frühere Versionen zu den bis dahin geltenden Bedingungen weiter nutzen** (ohne Updates). |
| FAQ (kommerziell) | „Commercial usage is covered under the standard license… All of GSAP including the plugins that were formerly 'members-only' like SplitText and MorphSVG can be used in commercial projects at no charge." |
| FAQ (KI-generiert) | „Is it acceptable for AI tools… to generate GSAP code? Absolutely! AI-generated code is not a 'Prohibited Use'." |
| FAQ (visuelle Tools) | Entwickler sollen auf GSAP aufbauen können, „including visual tools that **don't directly compete** with Webflow's rich animation-building capabilities"; bei Unsicherheit Kontakt anbieten. |

### 3.2 [EINORDNUNG] Serverseitiges Rendern agentenerzeugter Kompositionen

UGC OS nutzt HyperFrames als Render-Engine im Hintergrund: HTML-Kompositionen (von Agenten/Entwicklern als Code erstellt) werden serverseitig zu MP4 gerendert; GSAP läuft dabei im headless Browser-Prozess als Teil der Web-App/Rendersoftware, nicht als eigenständiges, vom Endnutzer bedientes Werkzeug. Das passt gut zur Grant-Formel „implementation and/or use … on any website, web application, or digital interface" einschließlich der Klarstellung zu Webflow-Mitbewerbern auf anderen Gebieten, und die FAQ stützt kommerzielle Nutzung ohne Charge sowie KI-generierten GSAP-Code. **[EINORDNUNG]** Der Grenzfall ist allein die Prohibited-Uses-Definition (§3.3); sie ist der eigentliche Entscheidungsgegenstand dieser Zelle.

### 3.3 [EINORDNUNG] Prohibited Uses vs. Owner-Cockpit-Plattform (Argumente, keine Entscheidung)

| Lesart | Argumente | Gegenargument / offene Flanke |
|---|---|---|
| **A: Kein Prohibited Use** (Standard License trägt die Nutzung) | Kernprodukt ist UGC-/Creator-/Affiliate-Geschäftslogik; HyperFrames ist interne Renderbibliothek. Nutzer bauen keine Animationen „ohne Code“ in einem GSAP-Builder; Kompositionen sind Code (HTML/JS), die Videos sind das Produkt — nicht ein Web-Animation-Builder wie Webflow. Die Definition zielt auf Tools, die Webflows *visual animation building*-Fähigkeiten ersetzen; Video-Rendering (HTML→MP4) ist ein anderes Feld, zumal die Klausel Mitbewerber „in other areas of business" ausdrücklich zulässt. FAQ: KI-generierter GSAP-Code ausdrücklich kein Prohibited Use; kommerzielle Projekte ausdrücklich ohne Charge. | Sobald das Owner Cockpit selbst visuelle, code-freie Animations-/Videobearbeitung anbietet (Vorlagen-Galerie, Timeline-Editor, Motion-Presets per Klick), die wesentlich auf GSAP-Timelines beruht, rückt das Produkt in die Nähe der Definition („visual interface or builder", „materially assists"). Die Grenze „direkt konkurriert" ist im Text nicht quantifiziert — Produktdesign entscheidet, nicht die Bibliothek. |
| **B: Prohibited Use nicht ausschließbar** (Zustimmung/Risiko) | „enables users to create, edit, or manage animations through a visual interface or builder similar to Webflow" ist weit formuliert; ein visuelles UGC-Studio, in dem Nutzer Clips/Animierte Elemente per Oberfläche arrangieren, ließe sich von einem Lizenzgeber argumentativ darunter fassen. Die FAQ lädt bei Unsicherheit über visuelle Tools ausdrücklich zur Kontaktaufnahme ein — ein Indiz, dass der Lizenzgeber Grenzfälle selbst beurteilt sehen will. | „Similar to Webflow" und „competes with Webflow's visual animation building capabilities" begrenzen den Begriff auf Website-Animation-Building; ein HTML→MP4-Renderer plus Creator-Business-Cockpit ist dem nicht gleichzusetzen. Die FAQ ermutigt zudem ausdrücklich zu visuellen Werkzeugen, die nicht direkt konkurrieren. Eine finale Einstufung kann nur Webflow bzw. ein Gericht treffen — genau deshalb Owner-Entscheid statt Zellenverdikt. |

**[EINORDNUNG] Ergebnis dieser Gegenüberstellung:** Ob UGC OS ein „Prohibited Use" ist, hängt weniger an der Bibliotheksnutzung als an der **Produktoberfläche**: Shellt das Owner Cockpit codebasierte/agentische Kompositionserstellung mit GSAP als unsichtbarer Render-Engine (Lesart A), oder bietet es Nutzern einen code-freien visuellen Animations-/Timeline-Builder (Lesart B)? Diese Produktfestlegung muss der Owner in der Entscheidung festhalten (Option A, §4).

### 3.4 [EINORDNUNG] Weitergabe / Redistribution, Notices, Änderungen

- **Reproduktion auf Kundenservern:** Der Grant erlaubt „use, reproduce, display, and implement … solely for Permitted Uses". Eine Runtime-Auslieferung, bei der GSAP-Dateien auf UGC-Kunden-Servern eingesetzt werden, ist zweifelsfrei eine weitere *Reproduktion/Nutzung*; ob sie noch von „implementation … on any website/web application" gedeckt ist oder als Weitergabe an Dritte eigens zu rechtfertigen ist, sagt der Text nicht gesondert. **[EINORDNUNG]** Vertretbar ist die Lesart, dass die Bereitstellung als Bestandteil der eigenen Web-App (Server-seitig, nicht als GSAP-Download für die Kundschaft) noch „implementation" in der eigenen App ist; eine Auslieferung von GSAP als eigenständiges Produkt an Kunden ginge darüber hinaus. Diese Unterscheidung gehört in die Owner-Festlegung (Option A).
- **Notices:** III(3) verbietet das Entfernen proprietärer Hinweise. Konkret: Datei-Header der 6 Vendor-Dateien unverändert lassen (kein Strip/Minify-Nachlauf), die 3 Studio-Banner im Bundle nicht entfernen, Lizenztext (diese Beilage) und einen THIRD-PARTY-Eintrag in der Runtime mitführen. Der Tarball selbst erfüllt das nicht (kein GSAP-Volltext, §2.1) — HF-02 muss die Beilage ergänzen (HF02-L3).
- **Reverse Engineering:** Nur verboten, wenn es der Schaffung von Competitive Products dient. In dieser Zelle wurde ausschließlich gelesen (Hash/Grep/Header/Code-Lektüre im Tmp); ein RE für ein Konkurrenzprodukt liegt nicht vor und ist nicht geplant.
- **Änderungen an GSAP:** III enthält kein allgemeines Änderungsverbot; Bündelung/Minifizierung durch Upstream ist bereits erfolgt. Vorsicht bei eigenen Patches an Vendor-Dateien: Header erhalten, Änderungen dokumentieren (Apache-Regime für HyperFrames-Code selbst bleibt davon unberührt).
- **Änderungs-/Kündigungsrisiko des Lizenzgebers (Fakt VI/V):** Terms dürfen einseitig per Posting geändert werden (fortgesetzte Nutzung = Zustimmung, alte Versionen bleiben zu alten Bedingungen nutzbar); bei Verstoß droht Kündigung mit Vernichtungspflicht. Für eine gepinnte Artefakt-Version (3.14.2/3.15.0) ist §VI-Abs. „Amendments" die relevante Schutzklausel — sie ist auf der beigelegten Textfassung mitgeliefert.
- **Erzeugte MP4s:** **[EINORDNUNG]** Gerenderte Frames sind das Werk des Nutzers (eigene Eingabe-Assets/Rechte); die MP4 enthält typischerweise keinen GSAP-Code (kein Render in dieser Zelle — Aussage plausibilisiert, nicht gemessen). Die kommerzielle Verwertung der Videos ist von der FAQ („commercial projects at no charge") gedeckt, soweit GSAP betroffen ist; Rechte an Eingabe-Assets bleiben unberührt. Umgekehrt deckt die Lizenz nicht die *Weitergabe der GSAP-Dateien selbst* als Produkt — dafür ist sie auch nicht nötig, solange GSAP nur Render-Engine bleibt.

---

## 4. Optionen für den Owner (Aufwand / Risiko / Folge für G3 · G5 · G6)

> G3 = Lizenzgate (`G3-LICENSE-INVENTORY.md`, Blocker G3-O1). G5 = Sandbox-/Implementierungsgate (was physisch in die Sandbox/Runtime kopiert, gepinnt und überwacht wird). G6 = Verifikations-/Smoke-Gate auf dem Zielgerät (Offline-Render-Belege). Keine Option ist in dieser Zelle umgesetzt oder vorentschieden.

### Option A — Standard License akzeptieren und dokumentieren
**Inhalt:** Owner stellt fest: (1) GSAP wird ausschließlich als Render-Library für code-/agentenerzeugte Kompositionen in der eigenen Web-App eingesetzt; (2) das Owner Cockpit bietet **keinen** code-freien visuellen Animations-/Timeline-Builder, der auf GSAP beruht und mit Webflow konkurriert (Produkt-Abgrenzung schriftlich fixieren); (3) Auslieferung der Runtime an Kunden/Customer-Server erfolgt als Bestandteil der UGC-App, nicht als GSAP-Vertrieb; (4) Notices/Header bleiben unverändert, diese Lizenz-Beilage + THIRD-PARTY-Eintrag werden mitgeliefert und im Runtime-Manifest gehasht (HF02-L3).
- **Aufwand:** klein–mittel (gemacht: Volltext-Beilage §1; offen: Manifest-Einträge/Hashes, NOTICE-Generierung, einseitige Produktfestlegung).
- **Risiko:** Auslegungsrisiko §3.3 bleibt (Lesart B ist nicht widerlegt, nur nicht gewählt); einseitige Lizenzänderungen (VI) bei künftigen Versionen — gemildert durch Pin auf 3.14.2/3.15.0 und Bestandsschutz für Altversionen.
- **Folge:** G3-O1 durch Owner-Protokoll + HF02-L3-Nachweis auflösbar (§5). G5: Vendor-Dateien (und Studio, falls mitgeliefert) unverändert in der Sandbox pinnen; Env `HYPERFRAMES_GSAP_VENDOR_DIR` auf den gepinnten Pfad festnageln (sonst beliebige Fremd-GSAP-Pfade). G6: Smoke 1/3 (GSAP-/MotionPath-Komposition offline) wird zum regulären Nachweis, dass die vendored Pfade funktionieren.

### Option B — GSAP-Pfade aus der Runtime ausschließen
**Inhalt:** `dist/vendor/**` und das GSAP-haltige Studio-Bundle werden nicht provisioniert; Produkt erzwingt GSAP-freie Kompositionen (CSS/WAAPI-Adapter, Lint-Gate gegen `gsap`-CDN-Tags/`motionPath`/GSAP-Timelines).
- **Aufwand:** mittel–hoch (Provisionierungs-Filter ist leicht; die eigentliche Arbeit ist das Produkt-Gate: Templates emittieren per Default ein GSAP-CDN-Tag (§2.3), 13 Skill-Presets referenzieren `gsap@3.14.2` hart, Studio-Preview verliert Local-Root).
- **Risiko:** Funktionsverlust aller GSAP-/MotionPath-Kompositionen, Harbor-Skills/Templates brechen ggf.; strikte Erkennung „GSAP-frei" muss jeden Eintrittspunkt abdecken (inkl. nutzergeliefertem HTML mit CDN-GSAP, das der Producer sonst herunterlädt und lokal bedient).
- **Folge:** Gangbar **nur** wenn G6-Smoke 0+2 (H1/H3, §2.4) mit installierten Deps PASS ergibt; sonst entfällt B. G3-O1 entfällt nur bei hash-belegtem Ausschluss **einschließlich** Studio-Bundle (einkompiliertes GSAP ist sonst weiterhin Verbreitung). G5 muss den Ausschluss physisch garantieren (Dateiliste der Sandbox), nicht nur dokumentieren. G6: Smoke-Matrix 0–2 wird Pflicht-Beleg.

### Option C — Schriftliche Zustimmung einholen (Webflow/GreenSock)
**Inhalt:** Owner bittet — vor GSAP-Auslieferung oder vor Einführung einer visuellen Builder-Oberfläche — um schriftliche Bestätigung des geplanten Umfangs (serverseitiges Rendern agentenerzeugter Kompositionen, Runtime auf Kundenservern, MP4-Output). Von dieser Zelle **kein** Kontakt (keine E-Mail/Formulare).
- **Aufwand:** klein im Aufwand, groß in der Wartezeit; Ergebnis offen. Etwaige Entgeltforderungen wären ein separater Owner-/Free-only-Entscheid (unbekannte Kosten blockieren nach OD-Regeln; hier wird keine Kostenschätzung abgegeben).
- **Risiko:** Ablehnung, Schweigen oder eingeschränkte Zustimmung; bis dahin bleibt jede GSAP-Auslieferung unentschieden.
- **Folge:** G3-O1 bleibt bis zum Eingang im Zustand OWNER_APPROVAL_REQUIRED (für GSAP-Pfade) bzw. BLOCKED im Gesamtgate (§5). G5/G6 können GSAP-freie Profile (Option B/D-Teilaspekte) unabhängig vorbereiten; GSAP-Smokes (G6) bleiben von der Antwort entkoppelt machbar, weil sie keine Rights-Frage sind.

### Option D — Renderpfad/Artefakt wechseln (GSAP-frei als Produktlinie)
**Inhalt:** Nur CSS/WAAPI-(und ggf. Lottie/Three-)Kompositionen zulassen und Templates/Skills entsprechend umbauen — oder einen anderen Renderer ohne GSAP-Bestand wählen. HyperFrames behält die Adapter dafür (§2.3 Runtime-Adapterliste), die mitgelieferten Skills/Templates sind jedoch gsap-zentriert.
- **Aufwand:** hoch (Template-/Skill-Umbau, Qualitäts-/Performance-Revalidierung auf Zielgeräten).
- **Risiko:** Termin-/Funktionsrisiko, Verlust der MotionPath-/GSAP-Ease-Fähigkeiten; Adapter-Abdeckung muss je Effekt validiert werden.
- **Folge:** G3-O1 entfällt bei nachgewiesen GSAP-freiem Gesamtprofil (wie B, aber als Produktentscheidung statt nur Provisionierungs-Filter). G5/G6: reduzierte, aber neu zu belegende Smoke-Matrix (CSS/WAAPI-Referenzkompositionen).

### Empfehlung der Zelle (ausdrücklich: Empfehlung, keine Entscheidung)

**Option A — mit den Abgrenzungs-Auflagen aus §3.3/§4-A.** Begründung: Der Volltext gewährt breit („any website, web application, or digital interface", auch für Mitbewerber in anderen Bereichen, kommerziell ohne Charge, KI-generierter Code ausdrücklich erlaubt); das Produktfeld (HTML→MP4-Rendering für Creator-/Affiliate-Workflows) ist nicht Webflows „visual animation building"; die Outputs sind Nutzer-Videos, nicht GSAP als Produkt. Das verbleibende Risiko konzentriert sich auf eine künftige visuelle No-Code-Animation-Oberfläche — dafür ist Option C als *vorheriger* Schritt vorzusehen, statt heute das ganze Renderprofil aufzugeben. Option B/D bleiben als Rückfallebene sinnvoll (G6-Smokes 0–2 sind unabhängig von A billig belegbar), sind aber als alleinige Lösung nur mit dem Produktverzicht „kein GSAP" verträglich. **Kehrt der Owner die Produktfestlegung um** (visueller code-freier Animations-Builder mit GSAP-Kern), ist diese Empfehlung hinfällig → dann C vor Launch, oder B/D für dieses Feature.

---

## 5. Vorschlag für das G3-Neuverdict (für G8-Matrix) und HF-02-Nebenauflagen

### 5.1 Zustand nach dieser Zelle

| Teil | Verdikt-Vorschlag | Begründung |
|---|---|---|
| Closure 127/127 (G3 §3) | **unverändert PASS-fähig** (113 permissive, 14 weak optional, 0 copyleft/unknown) | Durch G3 belegt; diese Zelle ändert daran nichts. |
| **G3-O1 (GSAP)** | **BLOCKED** (Gesamtgate) bzw. **OWNER_APPROVAL_REQUIRED** (für den GSAP-Teil) — bis Owner-Entscheid | Lizenztext + Inventar + Optionen liegen jetzt belegbar vor (diese Zelle), aber **kein** Owner-Protokoll. Fail-closed: Ohne Entscheid kein PASS. |
| G3 übrige Punkte (O2 MPL, O3 LGPL, O4 Pixabay, O5 LICENSE, O6 Notices, O7 Fonts, O8 System) | **unverändert** (siehe G3 §8) | Durch GSAP-Entscheid nicht berührt; G3-Gesamt-PASS setzt deren Erledigung voraus. |

### 5.2 Welche Option welches Verdikt rechtfertigt

| Gewählte Option | G3-O1 (GSAP) | G3 gesamt |
|---|---|---|
| Keine / noch offen | BLOCKED / OWNER_APPROVAL_REQUIRED | BLOCKED (wie bisher) |
| **A** akzeptiert + protokolliert + HF02-L3 umgesetzt (Notices, Header, Beilage, Produkt-Abgrenzung) | **VERIFIED_PASS (mit Auflagen)** ab Protokoll-ID + Hash-Beleg | PASS erst, wenn O2–O8 ebenfalls erledigt sind |
| **B** GSAPfreiheit hash-belegt (inkl. Studio-Ausschluss) + G6-Smoke 0+2 PASS | **VERIFIED_PASS** (kein GSAP im ausgelieferten/ausgeführten Pfad) | wie oben |
| **C** angefragt, Antwort ausstehend | **OWNER_APPROVAL_REQUIRED** (pending); GSAP-Auslieferung bis dahin BLOCKED | BLOCKED für GSAP-Profil; GSAP-freies Profil kann separat PASS erreichen |
| **C** schriftlich erteilt | **VERIFIED_PASS im erteilten Umfang** (Umfang wörtlich ins Protokoll) | wie oben |
| **D** GSAP-freier Renderpfad validiert | **VERIFIED_PASS** (wie B, mit G6-Nachweis des neuen Pfads) | wie oben |

### 5.3 Was G8 in die Matrix schreiben muss

- `G3 = BLOCKED` (Stand 2026-12-15), Unterzeile: „Closure 127/127 PASS-fähig; G3-O1 GSAP = OWNER_APPROVAL_REQUIRED, Paket `G3-GSAP-DECISION-PACKET.md`, Lizenz-Beilage sha256 `5f6259b3…293`, Optionen A–D, Empfehlung A (unverbindlich)". Kein VERIFIED_PASS für G3-O1 ohne Owner-Protokoll-ID/Datum und passende Option aus §5.2.

### 5.4 HF-02-Auflagen, die unabhängig von der GSAP-Entscheidung umsetzbar sind (G3 §7.3, IDs dortiger Zählung)

Diese Auflagen blockieren nichts und werden durch keine der Optionen A–D ersetzt; sie sind parallel zu erledigen (jeweils mit Hash-Beleg im Runtime-Manifest):

| ID (G3) | Auflage | Unabhängig von GSAP? |
|---|---|---|
| HF02-L2 | Apache-2.0-LICENSE-Mirror (sha256 `4259155f…436b8`, Tag-Spiegel) im Runtime-Artefakt + CI-Hash-Gate — die von der Aufgabenstellung als „L1" bezeichnete Auflage | ja |
| HF02-L1 | `THIRD-PARTY-NOTICES.md` generiert aus `g3-license-inventory.json` (113+14 getrennt, Roh-/Normalform, Registry-URL) | ja (GSAP-Zeile erst nach Option finalisierbar; L3 liefert Text) |
| HF02-L4 | MPL-2.0 mediabunny: Volltext + Quellverweis/-archiv (G3-O2) | ja |
| HF02-L5 | LGPL-Beilage + Bezugsweg libvips (nur installierte Plattformvariante) + Austauschbarkeit | ja |
| HF02-L6 | OFL-Texte + Pixabay-CREDITS unverändert mitliefern, Hashes im Manifest | ja |
| HF02-L7 | Kein Google-Fonts-Fetch im Offline-Profil; lokale Fonts nur mit OFL-Beilage | ja |
| HF02-L8 | Deterministischer Notices-Generator (sortiert, keine Zeitstempel-Drift) + CI-Diff-Gate | ja |
| HF02-L3 | GSAP-Disposition: dieses Paket + Beilage `GSAP-STANDARD-LICENSE.txt` (sha256 §1) + je nach Option Header-Erhalt/Ausschluss-Nachweis | **hängt an der GSAP-Entscheidung** |

---

## 6. Restrisiken & Grenzen

1. **Rechtsauslegung offen:** §3.3 (Prohibited Use) ist eine Abwägung, keine Feststellung. Lizenzgeber-/Gerichtsauslegung kann abweichen; Option A verlagert das Risiko auf die Produktfestlegung des Owners.
2. **Textstand:** Beigelegt ist der Text zum Fetch-Zeitpunkt 2026-12-15. Spätere Änderungen (VI) erfassen künftige Versionen; die Pin-Versionen 3.14.2/3.15.0 hätten nach VI-Bestandsschutz die hier beigelegten Bedingungen. Eine Archivfassung zum jeweiligen *Release*-Zeitpunkt der vendored Builds liegt nicht vor (npm-Feld verweist auf dieselbe URL); die Anwendung des aktuellen Textes auf beide Versionen ist eine **[EINORDNUNG]**.
3. **GreenSock vs. Webflow:** Header (GreenSock) vs. Volltext (Webflow) unaufgelöst (§3) — bei Option C den richtigen Ansprechpartner aus dem Volltext (Webflow) adressieren.
4. **Probe-Grenze:** Entfernungstest ohne Dependencies nicht renderfähig (identischer `hono`-Fehler beidseitig); H1–H5 sind Code-Hypothesen bis zum G6-Smoke mit installierten Deps im Tmp/Zielgerät.
5. **Env-Einschleusung:** `HYPERFRAMES_GSAP_VENDOR_DIR` erlaubt konzeptionell jeden Pfad — G5 muss die Variable in der Sandbox pinnen/entwerten, sonst ist Option B/A-Pinning unterlaufbar.
6. **Nutzer-Kompositionen:** Der Producer lädt grundsätzlich externe Skripte (Download-Pfad mit Limits). Option A lizenziert GSAP für UGC OS, regelt aber nicht, welche Skript-Fremdrechte in *nutzergelieferten* HTML-Kompositionen erlaubt sind — Produkt-/Sandbox-Policy (G5) nötig.
7. **Studio-Mitlieferung:** Wird `dist/studio` mitgeliefert, ist das GSAP-haltige Bundle Verbreitung im Sinne von §3.4; wird es weggelassen, fehlt die Studio-UI (H4). Beide Varianten sind entscheidungsrelevant, nicht nur Vendor-Files.
8. **Keine Vollanalyse des Bundles:** Studio-/Runtime-Aussagen beruhen auf Banner-Zählung und gezielten Code-Slices, nicht auf einer vollständigen Decompilation aller Chunks; unentdeckte GSAP-Pfade jenseits der `standard-license`-Suche (7 Dateien) sind nicht ausgeschlossen, aber durch die Suche abgedeckt (Suche nach dem Lizenz-URL-String in ganz `dist/`).

## 7. Evidence-Pfade

| Artefakt | Pfad | sha256 / Nachweis |
|---|---|---|
| Dieses Paket | `docs/security/hyperframes/G3-GSAP-DECISION-PACKET.md` | Selbsthash im Handoff-Report (Selbstreferenz unmöglich) |
| Lizenz-Beilage | `docs/security/hyperframes/GSAP-STANDARD-LICENSE.txt` | `5f6259b38053c894d2370b8683f4d817a627d036a83cad3758cfad7d9dc0e293` |
| HTML-Quelle (Tmp) | `/tmp/opencode/hf01-g3gsap-tmp/gsap-standard-license.html` | `a1f3fa5869b13aed07c7fdc3976af39343e125d4d6eeeb1f9ba2f3e4adbbf7a3` |
| Extractor + Body (Tmp) | `/tmp/opencode/hf01-g3gsap-tmp/{extract_license.py,license-body.txt}` | Body `9f49f963…b8d8` |
| Probe-Logs (Tmp) | `/tmp/opencode/hf01-g3gsap-tmp/probe-help.out/.err`, `probe-render-help.out/.err`, `probe-control.out` | Exit-Codes §1 Z.10–11 (Kopien danach gelöscht) |
| G3-Vorgänger | `docs/security/hyperframes/G3-LICENSE-INVENTORY.md`, `g3-license-inventory.json` | §5-Blocker G3-O1 |
| Tarball/Extrakt | `/tmp/opencode/hf01-g1-tmp/hyperframes-0.10.46.tgz` / `extract/package` | `7c80e1de…eb77` |

**Status dieser Zelle: ABGESCHLOSSEN als Entscheidungspaket — Entscheidung ausstehend beim Owner. G3-O1 bleibt bis dahin BLOCKED/OWNER_APPROVAL_REQUIRED (§5). Kein PASS behauptet.**

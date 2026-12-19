# HF-01 · G3 — Lizenz-Inventur (MECE-Zelle G3)

- **Task-ID:** `HF01-G3`
- **Gate:** HF-01 Security Gate Resolution · Zelle **G3 License Inventory**
- **Status:** **BLOCKED (fail-closed)** — Closure 127/127 aufgelöst, aber vendored Drittmaterial (GSAP/MPL/LICENSE-Gap) nicht entschieden
- **Datum:** 2026-12-15T22:25:43Z
- **Worktree:** `/tmp/opencode/hf-prod-engine` · Branch `feature/hf-production-engine`
- **Artefakt (G1):** npm-Tarball `hyperframes@0.10.46`, sha256 `7c80e1de…eb77` (selbst nachgerechnet, deckungsgleich mit G1-Manifest)

> **Keine Rechtsberatung.** Dieses Dokument belegt Lizenz-Fakten (Registry-, Lock- und Tarball-Belege) und markiert jede Folgerung, die Auslegung ist, explizit als **[AUSLEGUNG]**. Unbekanntes = `NOASSERTION`/BLOCK, nichts geraten.
>
> **Grenzen der Zelle:** nur Lesen, kein `npm install`, keine Ausführung von HyperFrames, keine Src-Änderung, kein Commit.

---

## 1. Eingaben — selbst nachgeprüft (nicht übernommen)

| Prüfung | Kommando | Exit | Ergebnis |
|---|---|---|---|
| Tarball-Hash | `sha256sum /tmp/opencode/hf01-g1-tmp/hyperframes-0.10.46.tgz` | 0 | `7c80e1deef66ee7b73485472641b7e430e9cf6168c66acaddedc51a215a2eb77` = G1-Manifest ✅ |
| Audit-Lock-Hash | `sha256sum docs/security/hyperframes/hyperframes-0.10.46.package-lock.audit.json` | 0 | `e73dd530…d085b` = G1-Manifest ✅ |
| LICENSE-Spiegel (Tag) | `sha256sum /tmp/opencode/hf01-g1-tmp/LICENSE-tag.txt` | 0 | `4259155f…436b8`, 10.763 B, Apache-2.0, Fußzeile „Copyright 2026 HeyGen, Inc.“ ✅ |
| Tarball-Struktur | `find extract/package -type f \| wc -l` | 0 | **818** Dateien, **814** unter `dist/` = G1 ✅ |
| Root-LICENSE im Tarball | `find extract/package -maxdepth 1 -iname 'LICENSE*'` | 0 | **0 Treffer** → G1-Befund bestätigt ✅ |
| GPL/AGPL-Volltext im Tarball | `grep -rIl -E 'GNU General Public License\|GNU Lesser\|GNU Affero'` | 0 | **leer** → keine Copyleft-Texte im Artefakt ✅ |

Die Closure stammt unverändert aus `docs/security/hyperframes/hyperframes-0.10.46.package-lock.audit.json` (lockfileVersion 3, 128 `packages`-Einträge inkl. Wurzel-Dummy `hf-audit@0.0.0`). **127 Komponenten** = 69 regulär + 58 optional, 0 dev. Einzige Namensdopplung: `string-width@7.2.0` unter zwei Pfaden (`cliui/…`, `wrap-ansi/…`) → **126 unique `name@version`**.

## 2. Methode (read-only, reproduzierbar)

1. **Extraktion der Closure** aus dem Audit-Lock (Pfad, Name, Version, `optional`, `integrity`, Lock-Lizenzfeld).
2. **Registry-Einzelabruf je Komponente:** `GET https://registry.npmjs.org/<name>/<version>`, scoped Namen URL-encodiert (`%40scope%2fpkg`), sequentiell, 120 ms Pause, User-Agent `ugc-os-hf01-g3-license-audit/1.0 (read-only; no install)`. **Kein `npm install`, kein `npm view`-Install-Pfad, keine Ausführung.** 126 Abrufe (Duplikat einmal).
3. **Felder:** `license` (String) und legacy `licenses[]` ausgewertet. Ergebnis: **126/126 String-Lizenzfelder, 0 Objekt-/`licenses[]`-Formen, 0 Fehlschläge, 0 Deprecations.**
4. **Provenienz-Gegenprobe:** `lock.integrity` (sha512) gegen `dist.integrity` aus dem Registry-Manifest → **127/127 identisch** (beweist: die inventarisierte Version ist genau die gelockte Bytes-Menge). Zusätzlich Lock-Lizenzfeld gegen Registry-Lizenzfeld → **0 Abweichungen**.
5. **Klassifikation** (Regeln in §3) und **Disposition** je Komponente; Rohwert und normalisierter SPDX-Ausdruck werden getrennt geführt.
6. **Tarball-Eigenmaterial** ausschließlich lesend aus `/tmp/opencode/hf01-g1-tmp/extract/package`.

**Rate-Limit-Verhalten:** keine 429/5xx beobachtet; Retry-Pfad (2 Versuche, 2 s Backoff) implementiert, aber nicht benötigt.

## 3. Ergebnis — Closure-Lizenzinventur (127/127)

### 3.1 Zähler je Kompatibilitätsklasse

| Klasse | Einträge | davon optional | davon regulär |
|---|---|---|---|
| **PERMISSIVE** (Apache-2.0, MIT, ISC, BSD, 0BSD, CC0) | **113** | 44 | 69 |
| **WEAK-COPYLEFT** (LGPL/MPL) | **14** | 14 | 0 |
| **COPYLEFT** (GPL/AGPL) | **0** | 0 | 0 |
| **FONT-OFL** | **0** | 0 | 0 |
| **UNKNOWN-NOASSERTION** | **0** | 0 | 0 |
| **Summe** | **127** | 58 | 69 |

- **aufgelöst mit belegter Quelle: 127/127** (HTTP 200 + String-Lizenzfeld)
- **nicht aufgelöst: 0**
- **Lock-Lizenz ≠ Registry: 0**
- **Integrity-Match Lock↔Registry: 127/127**
- **deprecatete Komponenten: 0**

### 3.2 Verteilung der SPDX-Ausdrücke (Roh = normalisiert, keine Umformulierung)

| Ausdruck | Anzahl |
|---|---|
| `MIT` | 82 |
| `Apache-2.0` | 21 |
| `LGPL-3.0-or-later` | 10 |
| `ISC` | 6 |
| `Apache-2.0 AND LGPL-3.0-or-later` | 3 |
| `BSD-3-Clause` | 2 |
| `Apache-2.0 AND LGPL-3.0-or-later AND MIT` | 1 |
| `CC0-1.0` | 1 |
| `0BSD` | 1 |

Es gibt **keine** Komponente mit fehlendem `license`-Feld, keine `SEE LICENSE IN …`-Verweise, keine `UNLICENSED`-Angabe und keine reine `NOASSERTION`-Angabe in der Closure.

### 3.3 WEAK-COPYLEFT im Detail (die einzigen nicht-permissiven Einträge)

| Komponente | SPDX (Roh) | optional | Disposition |
|---|---|---|---|
| `@img/sharp-libvips-darwin-arm64@1.3.5` | `LGPL-3.0-or-later` | ja | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-libvips-darwin-x64@1.3.5` | `LGPL-3.0-or-later` | ja | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-libvips-linux-arm@1.3.5` | `LGPL-3.0-or-later` | ja | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-libvips-linux-arm64@1.3.5` | `LGPL-3.0-or-later` | ja | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-libvips-linux-ppc64@1.3.5` | `LGPL-3.0-or-later` | ja | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-libvips-linux-riscv64@1.3.5` | `LGPL-3.0-or-later` | ja | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-libvips-linux-s390x@1.3.5` | `LGPL-3.0-or-later` | ja | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-libvips-linux-x64@1.3.5` | `LGPL-3.0-or-later` | ja | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-libvips-linuxmusl-arm64@1.3.5` | `LGPL-3.0-or-later` | ja | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-libvips-linuxmusl-x64@1.3.5` | `LGPL-3.0-or-later` | ja | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-wasm32@0.35.6` | `Apache-2.0 AND LGPL-3.0-or-later AND MIT` | ja | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-win32-arm64@0.35.6` | `Apache-2.0 AND LGPL-3.0-or-later` | ja | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-win32-ia32@0.35.6` | `Apache-2.0 AND LGPL-3.0-or-later` | ja | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-win32-x64@0.35.6` | `Apache-2.0 AND LGPL-3.0-or-later` | ja | VERTRETBAR MIT AUFLAGE |

Alle 14 sind (a) optional und (b) plattformselektiv: bei Linux-x64-Provisionierung wird realistisch nur `@img/sharp-libvips-linux-x64` bzw. `linuxmusl-x64` installiert. `sharp` selbst (`0.35.6`) ist `Apache-2.0`; die LGPL betrifft ausschließlich die mitgelieferten **libvips**-Binaries.

### 3.4 Vollständige Komponentenliste (127 Einträge)

Maschinenlesbar mit Registry-URL, HTTP-Status, Roh-/Normalwert und Disposition in `g3-license-inventory.json`. Kompakt:

| Komponente | Typ | SPDX (Roh) | Klasse | HTTP | Disposition |
|---|---|---|---|---|---|
| `@emnapi/runtime@1.11.3` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/aix-ppc64@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/android-arm@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/android-arm64@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/android-x64@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/darwin-arm64@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/darwin-x64@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/freebsd-arm64@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/freebsd-x64@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/linux-arm@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/linux-arm64@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/linux-ia32@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/linux-loong64@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/linux-mips64el@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/linux-ppc64@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/linux-riscv64@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/linux-s390x@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/linux-x64@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/netbsd-arm64@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/netbsd-x64@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/openbsd-arm64@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/openbsd-x64@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/openharmony-arm64@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/sunos-x64@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/win32-arm64@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/win32-ia32@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@esbuild/win32-x64@0.28.2` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@hono/node-server@2.1.13` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@img/colour@1.1.0` | opt | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@img/sharp-darwin-arm64@0.35.6` | opt | `Apache-2.0` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@img/sharp-darwin-x64@0.35.6` | opt | `Apache-2.0` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@img/sharp-freebsd-wasm32@0.35.6` | opt | `Apache-2.0` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@img/sharp-libvips-darwin-arm64@1.3.5` | opt | `LGPL-3.0-or-later` | WEAK-COPYLEFT | 200 | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-libvips-darwin-x64@1.3.5` | opt | `LGPL-3.0-or-later` | WEAK-COPYLEFT | 200 | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-libvips-linux-arm@1.3.5` | opt | `LGPL-3.0-or-later` | WEAK-COPYLEFT | 200 | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-libvips-linux-arm64@1.3.5` | opt | `LGPL-3.0-or-later` | WEAK-COPYLEFT | 200 | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-libvips-linux-ppc64@1.3.5` | opt | `LGPL-3.0-or-later` | WEAK-COPYLEFT | 200 | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-libvips-linux-riscv64@1.3.5` | opt | `LGPL-3.0-or-later` | WEAK-COPYLEFT | 200 | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-libvips-linux-s390x@1.3.5` | opt | `LGPL-3.0-or-later` | WEAK-COPYLEFT | 200 | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-libvips-linux-x64@1.3.5` | opt | `LGPL-3.0-or-later` | WEAK-COPYLEFT | 200 | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-libvips-linuxmusl-arm64@1.3.5` | opt | `LGPL-3.0-or-later` | WEAK-COPYLEFT | 200 | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-libvips-linuxmusl-x64@1.3.5` | opt | `LGPL-3.0-or-later` | WEAK-COPYLEFT | 200 | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-linux-arm@0.35.6` | opt | `Apache-2.0` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@img/sharp-linux-arm64@0.35.6` | opt | `Apache-2.0` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@img/sharp-linux-ppc64@0.35.6` | opt | `Apache-2.0` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@img/sharp-linux-riscv64@0.35.6` | opt | `Apache-2.0` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@img/sharp-linux-s390x@0.35.6` | opt | `Apache-2.0` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@img/sharp-linux-x64@0.35.6` | opt | `Apache-2.0` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@img/sharp-linuxmusl-arm64@0.35.6` | opt | `Apache-2.0` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@img/sharp-linuxmusl-x64@0.35.6` | opt | `Apache-2.0` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@img/sharp-wasm32@0.35.6` | opt | `Apache-2.0 AND LGPL-3.0-or-later AND MIT` | WEAK-COPYLEFT | 200 | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-webcontainers-wasm32@0.35.6` | opt | `Apache-2.0` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@img/sharp-win32-arm64@0.35.6` | opt | `Apache-2.0 AND LGPL-3.0-or-later` | WEAK-COPYLEFT | 200 | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-win32-ia32@0.35.6` | opt | `Apache-2.0 AND LGPL-3.0-or-later` | WEAK-COPYLEFT | 200 | VERTRETBAR MIT AUFLAGE |
| `@img/sharp-win32-x64@0.35.6` | opt | `Apache-2.0 AND LGPL-3.0-or-later` | WEAK-COPYLEFT | 200 | VERTRETBAR MIT AUFLAGE |
| `@puppeteer/browsers@3.3.0` | reg | `Apache-2.0` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@puppeteer/browsers@3.3.3` | reg | `Apache-2.0` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `@swc/helpers@0.5.24` | reg | `Apache-2.0` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `acorn@8.19.2` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `adm-zip@0.6.1` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `ansi-regex@6.6.0` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `ansi-styles@6.2.3` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `base64-js@1.5.1` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `brotli@1.3.3` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `bundle-name@4.1.1` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `chromium-bidi@157.0.8090-0` | reg | `Apache-2.0` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `citty@0.2.2` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `cliui@9.0.1` | reg | `ISC` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `clone@2.1.2` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `compare-versions@6.1.1` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `css-tree@3.2.1` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `debug@4.4.3` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `default-browser@5.5.1` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `default-browser-id@5.0.1` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `define-lazy-prop@3.0.0` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `detect-libc@2.1.2` | opt | `Apache-2.0` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `devtools-protocol@0.0.1724436` | reg | `BSD-3-Clause` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `dfa@1.2.0` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `emoji-regex@10.6.0` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `esbuild@0.28.2` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `escalade@3.2.0` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `fast-deep-equal@3.1.3` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `fontkit@2.0.4` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `get-caller-file@2.0.5` | reg | `ISC` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `get-east-asian-width@1.7.0` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `giget@3.3.2` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `hono@4.13.27` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `hyperframes@0.10.46` | reg | `Apache-2.0` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `ignore@5.3.2` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `is-docker@3.0.0` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `is-inside-container@1.0.0` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `is-wsl@3.1.1` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `mdn-data@2.27.1` | reg | `CC0-1.0` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `mitt@3.0.1` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `modern-tar@0.8.7` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `ms@2.1.3` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `nanoid@3.3.20` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `open@10.2.0` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `pako@0.2.9` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `pend@1.2.0` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `picocolors@1.1.1` | reg | `ISC` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `postcss@8.5.35` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `puppeteer-core@25.19.0` | reg | `Apache-2.0` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `restructure@3.0.2` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `run-applescript@7.1.0` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `semver@7.8.6` | opt | `ISC` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `sharp@0.35.6` | opt | `Apache-2.0` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `source-map-js@1.3.0` | reg | `BSD-3-Clause` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `string-width@7.2.0` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `string-width@7.2.0` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `string-width@8.3.0` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `strip-ansi@7.2.0` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `tiny-inflate@1.0.3` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `tslib@2.9.1` | opt | `0BSD` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `typed-query-selector@2.12.4` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `undici@8.13.0` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `unicode-properties@1.4.1` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `unicode-trie@2.0.0` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `webdriver-bidi-protocol@1.0.2` | reg | `Apache-2.0` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `wrap-ansi@9.0.2` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `ws@8.23.2` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `wsl-utils@0.1.0` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `y18n@5.0.8` | reg | `ISC` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `yargs@18.2.1` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `yargs-parser@22.0.1` | reg | `ISC` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `yauzl@3.4.0` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |
| `zod@4.6.7` | reg | `MIT` | PERMISSIVE | 200 | NO_ACTION_REQUIRED_ATTRIBUTION_RETAINED |

## 4. Tarball-Eigenmaterial (vendored, nicht in der npm-Closure)

### 4.1 `dist/vendor` — 6 Dateien, 2 GSAP-Versionen

| Datei | Bytes | GreenSock / standard-license / GPL-Treffer | sha256 |
|---|---|---|---|
| `dist/vendor/npm/gsap@3.14.2/dist/CustomEase.min.js` | 7143 | 2 / 1 / 0 | 2dae8ef6daba66ce… |
| `dist/vendor/npm/gsap@3.14.2/dist/MotionPathPlugin.min.js` | 22002 | 2 / 1 / 0 | aa5f955ca4ce3095… |
| `dist/vendor/npm/gsap@3.14.2/dist/gsap.min.js` | 72779 | 3 / 1 / 0 | c174bfce53a72941… |
| `dist/vendor/npm/gsap@3.15.0/dist/CustomEase.min.js` | 7143 | 2 / 1 / 0 | 466e426a5c60c21c… |
| `dist/vendor/npm/gsap@3.15.0/dist/MotionPathPlugin.min.js` | 22002 | 2 / 1 / 0 | ace44a07c6c179f5… |
| `dist/vendor/npm/gsap@3.15.0/dist/gsap.min.js` | 72927 | 3 / 1 / 0 | 92bb9a96476f983d… |

**Lizenz-Befund (Fakt):** Alle sechs Dateien tragen im Kopf:

```
/*!
 * GSAP 3.14.2        (bzw. 3.15.0 / CustomEase / MotionPathPlugin)
 * https://gsap.com
 * @license Copyright <2025|2026>, GreenSock. All rights reserved.
 * Subject to the terms at https://gsap.com/standard-license.
 */
```

- **Kein SPDX-Identifier**, keine MIT-/Apache-/GPL-Nennung im Header, **kein Lizenzvolltext** des GSAP-Standardvertrags im Tarball.
- Die Bezeichnung „GSAP Standard License“ ist damit header-belegt; die **Bedingungen** sind nur per URL referenziert. Upstream-CREDITS (Cell A, portiert) ordnet sie als „not an OSI“ ein — **[AUSLEGUNG nur insoweit, als die Einstufung „nicht OSI“ übernommen wird; der Vertragstext selbst wurde in G3 nicht bewertet]**.
- `dist/vendor/**` wird mit ausgeliefert (`package.json.files = ["bin","dist"]`).

### 4.2 `dist/skills/**` — 251 Dateien

- Wurzeln: `dist/skills/hyperframes`, `dist/skills/hyperframes-cli`, `dist/skills/media-use`
- Dateitypen: `.mjs` 102, `.md` 77, `.html` 26, `.mp3` 19, `.mts` 11, `.woff2` 6, `.py` 5, `.txt` 3, `.json` 2
- **3 `SKILL.md`** (`dist/skills/hyperframes/SKILL.md`, `dist/skills/media-use/SKILL.md`, `dist/skills/hyperframes-cli/SKILL.md`), **13 `FRAME.md`** (Frame-Presets), **61 weitere Markdown** (References/CREDITS/LUT-README), **5 Python-Helfer**, **102 `.mjs`**-Skripte, **26 `.html`** (davon 13 `frame-showcase.html`), 2 `.json`, 3 `.txt` (OFL).
- Entwarnung zur Endung `.mts` (11 Dateien): es sind ausschließlich **`.d.mts`-Typdeklarationen** (`dist/skills/media-use/scripts/lib/*.d.mts`), **keine** Video-Container — die Zählung „Video-Dateien: 0“ in §4.4 bleibt korrekt.
- **Lizenzabdeckung:** In den `SKILL.md`/`FRAME.md` steht **keine** eigene Lizenzangabe; die Abdeckung folgt aus der **Paketlizenz Apache-2.0** (`package.json.license`, `files=["bin","dist"]`) — Skills sind Teil des Distributionsumfangs. **Drei belegte Ausnahmen** mit Fremdrecht: OFL-Fonts (§4.3), Pixabay-SFX (§4.4), Google-Fonts-Verweise in den `frame-showcase.html` (13 Dateien).
- Python-Helfer (`extract-audio-data.py`, `lyria-recipe.py`, `trusted_program.py`, `gemini-auth.py`, `gemini-auth_test.py`) tragen **keine** Fremdlizenz-Header; `lyria-recipe.py` nutzt optional `google-genai` **zur Laufzeit** (nicht gebündelt).

### 4.3 Fonts — 6 woff2, 3 Familien, OFL-Texte mitgeliefert

| Datei | Bytes |
|---|---|
| `dist/skills/hyperframes/assets/frame-presets/code-editorial/fonts/JetBrainsMono-700.woff2` | 21908 |
| `dist/skills/hyperframes/assets/frame-presets/code-editorial/fonts/JetBrainsMono-400.woff2` | 21168 |
| `dist/skills/hyperframes/assets/frame-presets/code-editorial/fonts/Inter-700.woff2` | 24356 |
| `dist/skills/hyperframes/assets/frame-presets/code-editorial/fonts/Inter-400.woff2` | 23664 |
| `dist/skills/hyperframes/assets/frame-presets/code-editorial/fonts/EBGaramond-700.woff2` | 23076 |
| `dist/skills/hyperframes/assets/frame-presets/code-editorial/fonts/EBGaramond-400.woff2` | 21704 |

| Familie | Lizenztext im Tarball | SPDX |
|---|---|---|
| EB Garamond | `dist/skills/hyperframes/assets/frame-presets/code-editorial/fonts/OFL-eb-garamond.txt` (4.519 B) | `OFL-1.1` |
| Inter | `…/OFL-inter.txt` (4.477 B) | `OFL-1.1` |
| JetBrains Mono | `…/OFL-jetbrains-mono.txt` (4.524 B) | `OFL-1.1` |

Jeder OFL-Text enthält Copyright-Zeile + vollständigen SIL-OFL-1.1-Text. **Abdeckung: vollständig für die 6 ausgelieferten Dateien.**

**Zusatzbefund [FAKT]:** Der Render-/Studio-Pfad lädt zusätzlich **Google Fonts zur Laufzeit** (`fonts.googleapis.com`, `fonts.gstatic.com` in `dist/chunk-VOZX4DO4.js`, `dist/chunk-H4FAL5OD.js`, `dist/chunk-GHNKREJK.js`, `dist/chunk-FYL7H7LY.js`; 13 `frame-showcase.html`). Diese Fontdateien werden **nicht** mitgeliefert (keine OFL-Beilage nötig), sind aber eine **Netz-/Determinismus-Abhängigkeit** (Cell-C-Thema, §8/G3-O7).

### 4.4 Medien/Assets

| Bereich | Anzahl | Lizenzbefund |
|---|---|---|
| Audio (`.mp3`) | **19** | **Pixabay Content License** laut `dist/skills/media-use/audio/assets/sfx/CREDITS.md` (kein SPDX-Identifier; kommerzielle Nutzung ohne Attribution erlaubt — so die CREDITS-Aussage; die Lizenz-URL ist im Tarball **nicht** archiviert) |
| Video (`.mp4/.webm/.mov`) | **0** | — |
| Bilder (`.svg`) | 7 | Studio-Favicon + 6 Timeline-Icons (eigenes Werk, Apache-2.0) |
| Fonts (`.woff2`) | 6 | OFL (§4.3) |

<details><summary>19 SFX-Dateien</summary>

| Datei | Bytes |
|---|---|
| `dist/skills/media-use/audio/assets/sfx/whoosh.mp3` | 18390 |
| `dist/skills/media-use/audio/assets/sfx/whoosh-short.mp3` | 18390 |
| `dist/skills/media-use/audio/assets/sfx/whoosh-cinematic.mp3` | 177408 |
| `dist/skills/media-use/audio/assets/sfx/typing.mp3` | 26852 |
| `dist/skills/media-use/audio/assets/sfx/sparkle.mp3` | 57678 |
| `dist/skills/media-use/audio/assets/sfx/riser.mp3` | 321024 |
| `dist/skills/media-use/audio/assets/sfx/pop.mp3` | 23040 |
| `dist/skills/media-use/audio/assets/sfx/ping.mp3` | 26400 |
| `dist/skills/media-use/audio/assets/sfx/notification.mp3` | 78576 |
| `dist/skills/media-use/audio/assets/sfx/key-press.mp3` | 3909 |
| `dist/skills/media-use/audio/assets/sfx/impact-bass-2.mp3` | 82944 |
| `dist/skills/media-use/audio/assets/sfx/impact-bass-1.mp3` | 67709 |
| `dist/skills/media-use/audio/assets/sfx/glitch-3.mp3` | 99072 |
| `dist/skills/media-use/audio/assets/sfx/glitch-2.mp3` | 112128 |
| `dist/skills/media-use/audio/assets/sfx/glitch-1.mp3` | 84427 |
| `dist/skills/media-use/audio/assets/sfx/error.mp3` | 51827 |
| `dist/skills/media-use/audio/assets/sfx/click.mp3` | 11702 |
| `dist/skills/media-use/audio/assets/sfx/click-soft.mp3` | 11702 |
| `dist/skills/media-use/audio/assets/sfx/chime.mp3` | 27309 |

</details>

**Hinweis:** Die SFX sind nicht Spielraum für Spekulation — die CREDITS.md ist eine **Behauptung des Upstream** über die Herkunft. G3 hat sie gelesen und zitiert, aber **nicht** gegen Pixabay-CDN/Hashes verifiziert (kein Live-Abruf nötig/gewollt) → im Restrisiko geführt.

### 4.5 Lizenz-/Notice-Dateien im Tarball — vollständige Liste

| Datei | Inhalt | Bewertung |
|---|---|---|
| `dist/contract/LICENSE-Unicode.txt` | Unicode License V3 (Copyright © 1991-2026 Unicode, Inc.) | permissiv, **mitgeliefert** ✅ |
| `…/fonts/OFL-eb-garamond.txt` | OFL-1.1 + Copyright | ✅ |
| `…/fonts/OFL-inter.txt` | OFL-1.1 + Copyright | ✅ |
| `…/fonts/OFL-jetbrains-mono.txt` | OFL-1.1 + Copyright | ✅ |
| `dist/skills/media-use/audio/assets/sfx/CREDITS.md` | Pixabay-Herkunft + Lizenz-URL | ✅ (kein Volltext) |
| **Root-`LICENSE`** | — | **FEHLT** ❌ |
| **`NOTICE`** | — | **FEHLT** ❌ |
| **`THIRD-PARTY-NOTICES`** | — | **FEHLT** ❌ |
| **GSAP-Lizenz-/Notice-Text** | — | **FEHLT** ❌ (Monorepo hat `assets/GSAP-NOTICE.txt`, das Tarball nicht — G1/Cell-A-Beleg, im Tarball per Suche bestätigt) |

### 4.6 In Bundles einkompiliertes Drittmaterial (nicht in der Closure!)

| Fund | Beleg | Lizenz | Status |
|---|---|---|---|
| **mediabunny 1.66.0** | `dist/studio/assets/index-DLbgeNir.js`: 70 × Banner `Copyright (c) 2026-present, Vanilagy and contributors … Mozilla Public License, v. 2.0`, Version `const qf="1.66.0"; Pr="Mediabunny v${qf}"` | **MPL-2.0** | **offen → G3-O2** |
| **GSAP 3.15.0 im Studio-Bundle** | `dist/studio/assets/index-BHsxQUtc.js`: 3 Banner (`GSAP 3.15.0`, `CSSPlugin 3.15.0`, `paths 3.15.0`) | GSAP Standard License | **offen → G3-O1** |
| **React 19** | `index-BHsxQUtc.js` enthält `react-dom`/`react.production`; `bun.lock.tag:441-442,480-481` pinnt `react`/`react-dom` 19 | MIT | Notice-Lücke → G3-O6 |
| **W3C DOMException-Polyfill** | `index-Dv67Vrl6.js`: `Copyright (c) 2026 World Wide Web Consortium · SPDX-License-Identifier: Apache-2.0` | Apache-2.0 | Banner erhalten ✅ |
| **content-type** | `index-Dv67Vrl6.js`: `Copyright(c) 2015 Douglas Christopher Wilson · MIT Licensed` | MIT | Banner erhalten ✅ |
| **cssesc (postcss-selector-parser)** | `dist/chunk-FYL7H7LY.js`: `Bundled license information: … cssesc v3.0.0 … MIT` | MIT | Banner erhalten ✅ |
| **Unicode-Daten** | `dist/contract/unicode-15.1.0.json` + `LICENSE-Unicode.txt` | Unicode-3.0 | ✅ |

**MPL-Suchfalle (dokumentiert, weil sie Reproduktion betrifft):** Ein zusammenhängender `grep "Mozilla Public License"` liefert **0 Treffer**, weil der Banner zeilenumbrochen ist (`…terms of the Mozilla Public
 * License, v. 2.0…`). Belegt wurde mit `grep -c 'Mozilla Public'` = **70** und `grep -c 'mozilla.org/MPL/2.0'` = **70**. **Der MPL-Volltext ist nicht im Tarball** — nur Kurzform + URL.

## 5. Namens-Überschneidung (gsap / fontkit / sharp / OFL)

| Frage | Befund | Beleg |
|---|---|---|
| Ist GSAP eine npm-Dependency der Closure? | **NEIN** — kein `gsap`-Eintrag unter den 127 Namen | `package-lock.audit.json` (127 Namen geprüft) |
| Woher kommt GSAP dann? | ausschließlich **vendored** in `dist/vendor/npm/gsap@3.14.2|3.15.0` **plus** einkompiliert ins Studio-Bundle | Tarball-Grep; Upstream: `bun.lock.tag:1733` `gsap@3.15.0`, `:1735` `gsap-3.14.2 = npm:gsap@3.14.2`; Tarball-`package.json.devDependencies` `"gsap-3.14.2": "npm:gsap@3.14.2"` |
| GSAP-Lizenz aufgelöst? | **NEIN**, nur Header-belegt (Standard License, non-OSI), Volltext fehlt | §4.1 |
| `fontkit@2.0.4` | **MIT**, aufgelöst (HTTP 200) | Registry |
| `sharp@0.35.6` | **Apache-2.0**, optional, aufgelöst | Registry |
| libvips | **LGPL-3.0-or-later**, 10 optionale Plattformpakete | Registry |
| mediabunny | **nicht in der Closure** (Studio-Workspace-Dependency) → `bun.lock.tag:421,1909` `mediabunny@1.66.0` | Registry/lock |
| OFL in der Closure? | **keine** OFL-npm-Komponente; OFL betrifft nur die 3 vendorten Font-Familien (Texte vorhanden) | §4.3 |

## 6. Kommerzielle Nutzung erzeugter Inhalte (Fakten + markierte Auslegung)

**Fakten:**
1. `package.json.license = "Apache-2.0"`; Root-`LICENSE` (Git-Tag-Spiegel, sha256 `4259155f…`) = Apache License 2.0 **mit** Fußzeile `Copyright 2026 HeyGen, Inc.`.
2. Apache-2.0 §2/§3/§4 gewährt eine weltweite, unentgeltliche, nicht-exklusive Lizenz auf Code-Nutzung/-Änderung/-Weitergabe; bei Weitergabe: Lizenzkopie, Copyright-/Attributionshinweise erhalten, Änderungen kennzeichnen, NOTICE weiterreichen (falls vorhanden).
3. **Kein Wasserzeichen im Renderpfad** (siehe unten) und **keine Lizenz-/Tier-Gate-Logik** im Renderer belegt.
4. Der gerenderte MP4-Inhalt ist **Nutzerinhalt**: Input-Assets (Clips, Stimmen, Musik, Bilder) stammen aus dem UGC-Workspace und behalten ihre eigenen Rechte.
5. **GSAP im Renderpfad unterliegt nicht Apache-2.0**, sondern der GSAP Standard License → dessen Bedingungen sind **nicht** im Tarball und werden in G3 **nicht** interpretiert.

**[AUSLEGUNG]** Die Apache-2.0 des Projekts deckt Code-Nutzung und Weitergabe der Software; die kommerzielle Nutzung der **gerenderten MP4s** ist davon getrennt zu beurteilen, weil sie Nutzerinhalte sind (Input-Rechte bleiben beim Nutzer). Eine Aussage „kommerzielle Nutzung des Outputs ist lizenzseitig frei“ ist **nicht** belegbar, solange die GSAP-Standard-License-Frage offen ist und die Rechte an Input-Assets beim Nutzer liegen. → **keine pauschale Freigabe.**

### 6.1 Wasserzeichen-Prüfung (Stichprobe, Suchbegriffe dokumentiert)

| Suchbegriff/Datei | Ergebnis |
|---|---|
| `watermark` über `dist/**` (js/mjs/md/html/json) | Treffer nur in: `dist/studio/assets/index-BHsxQUtc.js` (53 — UI-Widget `dv-watermark`, `createWatermarkComponent`), `dist/chunk-2CN7O4I6.js` (4), `dist/chunk-QGCXALFM.js` (3), `dist/chunk-GHNKREJK.js` (1) = **alle `highWaterMark` (Node-Stream-Option)**, `dist/commands/layout-audit.browser.js` (1 = Kommentar „watermark-style text“) |
| Render-/Capture-Pfad geprüft | `dist/render-7BIXJYZP.js`, `dist/render-G4DT7D5F.js`, `dist/render-PPHVGKQR.js`, `dist/render-batch-S7723ZAA.js`, `dist/capture-YR55FHYD.js`, `dist/cli.js` → **0 Wasserzeichen-Treffer** (`grep -c -i watermark dist/render-G4DT7D5F.js` = 0) |
| `Trial` (13 Treffer in `render-G4DT7D5F.js`) | ausschließlich `deParallelRouterTrial*`-Flags (Performance-Breaker), **kein** Lizenz-Trial |
| `dist/billing-VMAAY4XJ.js`, `dist/plan-52KMWRJA.js` | keine Wasserzeichen-Referenzen |

**Befund:** Kein Einbrennen eines Wasserzeichens im Renderpfad belegt. Die Cloud-/Plan-Pfade (`cloud-*.js`, `api2.heygen.com`) sind separate, hier nicht aktivierte Wege (Cell D).

## 7. Weitergabepflichten für die UGC-Integration

### 7.1 Muss mitgeliefert werden

| # | Pflicht | Quelle/Beleg |
|---|---|---|
| 1 | **Apache-2.0-Volltext** (Spiegel, sha256 `4259155f…`, 10.763 B) im Runtime-Artefakt | LICENSE-Spiegel; Tarball enthält ihn **nicht** |
| 2 | **Copyright-Vermerk** „Copyright 2026 HeyGen, Inc.“ sichtbar führen | LICENSE Zeile 178 |
| 3 | **NOTICE** nur falls vorhanden/erzeugt (Upstream: keine NOTICE) — eigene `THIRD-PARTY-NOTICES` ersetzt sie nicht | G1/Cell A (`NOTICE` → 404) |
| 4 | **GSAP-Hinweis/Beilage** für 6 vendor-Dateien + Studio-Bundle | §4.1, §4.6 |
| 5 | **MPL-2.0-Beilage + Quellverfügbarkeit** für mediabunny 1.66.0 in `dist/studio/assets/index-DLbgeNir.js` | §4.6 |
| 6 | **Unicode-Lizenz** unverändert ausliefern | `dist/contract/LICENSE-Unicode.txt` |
| 7 | **3 OFL-Texte** bei Weitergabe der woff2 | §4.3 |
| 8 | **Pixabay-CREDITS + Lizenz-URL/Textstand** archivieren | §4.4 |
| 9 | **Attribution der 113 permissiven Komponenten** (Name, Version, SPDX, Copyright) aus der JSON generiert | §3.4 |
| 10 | **Änderungskennzeichnung** (§4(b) Apache) bei gepatchten HyperFrames-Dateien | falls HF-02 patcht |

### 7.2 Copyleft-Folgen

- **MPL-2.0 (mediabunny):** File-level Copyleft — geänderte MPL-Dateien bleiben MPL, Quellform der Dateien bereitstellen; **kein** Zwang, das Gesamtwerk zu lizenzieren.
- **LGPL-3.0 (libvips via sharp):** dynamische Einbindung zulässig bei (i) beiliegendem LGPL-Text, (ii) Austauschbarkeit der Bibliothek, (iii) keine Modifikation ohne Quelloffenlegung. **Prüfpunkt HF-02:** Bindungsart/Binary-Modalität von sharp + libvips.
- **GPL/AGPL:** **0 Treffer** in der Closure; würde bei späterem Auftreten **BLOCK** für die Weitergabe des Gesamtartefakts bedeuten.
- **GFDL:** im gesamten Artefakt **nicht vorhanden** (keine Dokumentationslizenz (GFDL) vorhanden).

### 7.3 Konkrete HF-02-Auflagen (L1–L8)

| ID | Auflage |
|---|---|
| **HF02-L2** | `LICENSE`-Mirror (Apache-2.0, sha256 `4259155f…`) im Runtime-Artefakt unter stabilem Pfad + Hash im Runtime-Manifest; CI-Gate prüft den Hash. |
| **HF02-L1** | `THIRD-PARTY-NOTICES.md` **generiert** aus `g3-license-inventory.json` (113 permissive + 14 weak getrennt; Roh- und Normalform; Registry-URL). |
| **HF02-L3** | GSAP-Disposition dokumentieren + Lizenzhinweis beilegen (6 vendor-Dateien + Studio-Bundle). Ohne Entscheid bleibt GSAP offener Punkt. |
| **HF02-L4** | MPL-2.0-Compliance mediabunny: Lizenztext + Quellverweis/Quellarchiv der MPL-Covered Files. |
| **HF02-L5** | LGPL-Beilage + Bezugsweg-Text für libvips (nur installierte Plattformvariante) + Austauschbarkeit dokumentieren. |
| **HF02-L6** | OFL-Texte + Pixabay-CREDITS unverändert mitliefern; Hashes im Runtime-Manifest. |
| **HF02-L7** | Kein Google-Fonts-Fetch im Offline-/Determinismus-Profil; falls Fonts lokal gebündelt werden → OFL-Beilage erweitern. |
| **HF02-L8** | Notices-Generator deterministisch (sortiert, keine Zeitstempel-Drift) + CI-Diff-Gate. |

## 8. Ungelöste/inkompatible Komponenten mit Disposition

| ID | Komponente | Klasse | Disposition | Begründung |
|---|---|---|---|---|
| **G3-O1** | `gsap@3.14.2` + `gsap@3.15.0` (vendored + Studio-Bundle) | NON-OSI (GSAP Standard License) | **BLOCK** bis Owner-/Rechtsentscheidung + Lizenztext-Beilage | Kein SPDX, Volltext fehlt; **nicht weglassbar** (Timeline-Engine + CustomEase/MotionPathPlugin im dist-Bundle) → „OPTIONAL WEGLASSEN“ ist **nicht** belegbar |
| **G3-O2** | `mediabunny@1.66.0` (MPL-2.0, einkompiliert) | WEAK-COPYLEFT | **VERTRETBAR MIT AUFLAGE** | 70 Banner belegen MPL; Quellverfügbarkeit organisieren |
| **G3-O3** | `@img/sharp-libvips-*@1.3.5` (10×) | WEAK-COPYLEFT | **VERTRETBAR MIT AUFLAGE** | LGPL-Binaries, dynamisch; Text + Quellbezug |
| **G3-O4** | 19 Pixabay-SFX | NON-SPDX | **VERTRETBAR MIT AUFLAGE** | CREDITS + Lizenz-URL archivieren |
| **G3-O5** | Fehlende Root-`LICENSE`/`NOTICE` | DISTRIBUTION-GAP | **BLOCK bis Spiegelung** | HF02-L2 |
| **G3-O6** | `dist/studio/assets/*.js` (React 19 u. a. ohne Banner) | NOTICE-GAP | **VERTRETBAR MIT AUFLAGE** | Attribution aus Upstream-Lock (`bun.lock.tag`) erzeugen, **nicht** aus dem Tarball raten |
| **G3-O7** | Google-Fonts-Runtime-Fetch | NETWORK/ASSET | **VERTRETBAR MIT AUFLAGE** | Offline-Profil; OFL-Beilage nur bei lokalem Bundling |
| **G3-O8** | Dockerfile/FFmpeg/Chromium (`dist/docker/Dockerfile.render`) | SYSTEM-BINARY | **OFFEN, außerhalb G3-Closure** | System-/Container-Herkunft = G1-Zuständigkeit; hier nur benannt |

**Kein `NOASSERTION` in der Closure.** Kein `COPYLEFT`. Keine pauschale Freigabe für G3-O1/O5.

## 9. Teilverdikt G3

| Kriterium | Ergebnis |
|---|---|
| 127/127 Closure aufgelöst mit belegter Quelle | **JA** (127/127, HTTP 200, Lock↔Registry 0 Abweichungen, Integrity 127/127) |
| Vendored-Material (GSAP / skills / fonts) geklärt | **NEIN** — GSAP-Disposition offen (G3-O1), MPL-Beilage fehlt (G3-O2), LICENSE/NOTICE fehlt (G3-O5) |

**⇒ ZELLVERDIKT: `BLOCKED` (fail-closed).**

Der **Closure-Teil ist PASS-fähig** (vollständig, quellenbelegt, reproduzierbar); die Zelle als Ganzes bleibt blockiert, weil das Tarball Drittmaterial enthält, dessen Bedingungen nicht im Artefakt stehen (GSAP) und dessen Beilagen fehlen (MPL, Apache-LICENSE, Notices).

**Freigabe-Bedingungen (Unblock):**
1. Owner-/Security-Entscheid zur **GSAP Standard License** protokolliert (Beilage + Nutzungsumfang).
2. **HF02-L1…L8** umgesetzt und per Hash belegt.
3. **MPL-2.0-Quellverweis** für mediabunny vorhanden.

**Nicht betroffen:** keine GPL/AGPL-Komponente in der Closure → keine Copyleft-Infektion des Gesamtartefakts belegt.

## 10. Reproduktion (Kommandos + Exit Codes)

```bash
# 1. Closure aus dem Audit-Lock extrahieren (127 Einträge)
python3 /tmp/opencode/hf01-g3-tmp/extract-closure.py            # exit 0

# 2. Registry-Einzelabruf (126 unique, read-only, kein install)
python3 /tmp/opencode/hf01-g3-tmp/fetch-registry.py             # exit 0 · 126/126 HTTP 200

# 3. Integration + Tarball-Inventur + JSON schreiben
python3 /tmp/opencode/hf01-g3-tmp/build-inventory.py            # exit 0 · 127 Komponenten

# 4. Reine Verifikation (Hashes, Zähler, Negativtests)
bash /tmp/opencode/hf01-g3-tmp/verify-g3.sh                     # exit 0
```

Verifikationslauf (alle Exit Codes 0, Ausnahme = beabsichtigter Negativtest):

```
sha256 tarball                              exit=0  7c80e1de…eb77  (== G1)
sha256 audit-lock                           exit=0  e73dd530…d085b (== G1)
sha256 LICENSE-mirror                       exit=0  4259155f…436b8 (== G1)
closure entries + klassen                   exit=0  127 127 {'PERMISSIVE':113,'WEAK-COPYLEFT':14,'COPYLEFT':0,'FONT-OFL':0,'UNKNOWN-NOASSERTION':0}
registry-abrufe ok                          exit=0  126 126
tarball dateien                             exit=0  818
vendor/skills/fonts/audio                   exit=0  6 251 6 19
root LICENSE im tarball                     exit=0  0
GPL/AGPL Text im Tarball                    exit=0  (leer)
Standard-Lizenz-Header GSAP                 exit=0  7 Dateien
MPL-Banner (mediabunny)                     exit=1  0    <- grep-Falle (umbrochener Banner), korrekt: 'Mozilla Public' = 70
Watermark im Renderpfad                     exit=0  0
json parse + zaehler-summe                  exit=0  ok BLOCKED
```

## 11. Evidence-Pfade

| Artefakt | Pfad | sha256 |
|---|---|---|
| Dieses Dokument | `docs/security/hyperframes/G3-LICENSE-INVENTORY.md` | sha256 dieser Datei steht im Handoff-Report (Selbsthash nicht möglich) |
| Maschinen-JSON | `docs/security/hyperframes/g3-license-inventory.json` | `8b401ff8e613e28a0e47286e1d54c728f079eb60ed628814e6cc4f2ff8f91b2c` |
| Closure (Eingang) | `docs/security/hyperframes/hyperframes-0.10.46.package-lock.audit.json` | `e73dd530…d085b` |
| Tarball (Eingang) | `/tmp/opencode/hf01-g1-tmp/hyperframes-0.10.46.tgz` | `7c80e1de…eb77` |
| Entpacktes Tarball | `/tmp/opencode/hf01-g1-tmp/extract/package` | 818 Dateien |
| LICENSE-Spiegel | `/tmp/opencode/hf01-g1-tmp/LICENSE-tag.txt` | `4259155f…436b8` |
| Registry-Rohantworten | `/tmp/opencode/hf01-g3-tmp/registry-licenses.json` | 126 Datensätze |
| Closure-Rohextrakt | `/tmp/opencode/hf01-g3-tmp/closure-127.json` | 127 Datensätze |
| Fetch-Log | `/tmp/opencode/hf01-g3-tmp/fetch.log` | 126 Zeilen |
| Skripte | `/tmp/opencode/hf01-g3-tmp/{fetch-registry,build-inventory,build-report}.py`, `verify-g3.sh` | — |

## 12. Restrisiken & Grenzen

1. **Registry-Feld ist Metadatum, kein Lizenzvertrag.** Ein `license`-String im npm-Manifest ist eine Angabe des Publishers; G3 belegt damit die *Angabe*, nicht den Vertragstext je Komponente (kein Volltext-Download von 127 Lizenzen).
2. **GSAP-Vertragstext nicht bewertet** — nur Header + URL belegt. G3 entscheidet nicht, ob die Standard License die geplante Nutzung deckt.
3. **Pixabay-Herkunft unverifiziert** — CREDITS.md-Behauptung zitiert, nicht gegen Quellen geprüft (kein Live-Abruf).
4. **Bundled Third-Party außerhalb von `dist/vendor`** (Studio-Bundles) ist über Banner/Marker belegt, **nicht** vollständig inventarisiert: vollständige Attribution erfordert den Upstream-Buildgraph (`bun.lock.tag`), der nicht Teil der npm-Closure ist. → G3-O6.
5. **Kein Bit-Vergleich** des Tarball-Inhalts gegen einen Rebuild (Rebuild-Bitidentität ist Reproduzierbarkeits-Grenze, nicht Lizenz-Grenze).
6. **System-/Containerbinaries** (FFmpeg, Chromium, Dockerfile-Basis) sind nicht Teil der npm-Closure → G3-O8/G1.
7. **Keine Rechtsberatung:** „VERTRETBAR MIT AUFLAGE“ ist eine technische Compliance-Einordnung mit konkreten Auflagen, keine rechtliche Freigabe.

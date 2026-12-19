# HF01-G7 — Security Refresh (Final Artifact)

- **Task-ID:** HF01-G7
- **MECE Cell:** G7 (Final Security Refresh)
- **Gate:** HF-01 Security Gate Resolution
- **Branch:** `feature/hf-production-engine`
- **Start HEAD (beobachtet, vor Lesen):** `686fee4d7f5905cfd8082a5cdd5713554845b04b`
- **End HEAD (beobachtet, nach Writes):** `e70db58216cee4ab3d5907b883a0fe3f7d87a209`
- **HEAD drift:** ja (paralleler Writer); keine Src-Dateien berührt.
- **UTC (Refresh):** 2026-12-16T00:26:59Z (OSV batch) / 2026-12-16T00:28:39Z (Report-Ende)
- **Scope:** read-only ausser `docs/security/hyperframes/G7-SECURITY-REFRESH.md`, `docs/security/hyperframes/g7-osv-refresh.json`, `docs/security/hyperframes/hyperframes-0.10.46.sbom.cdx.final.json` (korrigierte SBOM, wegen Namens/PURL-Abweichung erforderlich) und Helper unter `/tmp/opencode/hf01-g7-tmp/`.
- **Keine Commits, keine Installation im Repo, kein `npm audit fix`, keine Src-Edits.**

## 1) Finales Artefakt (G1)

| Feld | Wert |
|---|---|
| Ausgewählt | `hyperframes@0.10.46` (npm registry tarball) |
| Tarball | `https://registry.npmjs.org/hyperframes/-/hyperframes-0.10.46.tgz` |
| Tarball sha256 (G1/Soll) | `7c80e1deef66ee7b73485472641b7e430e9cf6168c66acaddedc51a215a2eb77` |
| Tarball sha1 (G1/Soll) | `dd6a84bf4c988c1f5613cae6ae75ce7e6a0c1398` |
| Closure | 127 Lock-Einträge (non-root) = 69 regular + 58 optional; 126 unique name@version (string-width@7.2.0 doppelt installiert) |
| Lock sha256 (G1/Soll) | `e73dd530dd437da15bf519c89d6dcdfa2e39408badc966756fa4efc3c01d085b` |
| SBOM (historisch) sha256 (G1/Soll) | `68dc8163ae967d8a3a2763bf1359f0d495c13859280272a7041c31a6edc9de85` |
| HAUPT-Closure (Monorepo-Pin a8f4367) | **explizit ausserhalb** des finalen Artefakts; HIGH-belastet (G2: 38 Distinct Advisories / 15 betroffene name@version im Pin) — nicht Teil von G7-PASS. |

## 2) SBOM-Verifikation (historisch) + Korrektur

### 2.1 Abgleich historischer SBOM (`hyperframes-0.10.46.sbom.cdx.json`) gegen Lock

| Prüfpunkt | Ergebnis |
|---|---|
| SBOM Komponenten | 127 |
| Lock non-root Einträge | 127 |
| Lock unique name@version | 126 |
| SBOM unique name@version | 127 (durch Namens-Mangling aufgebläht) |
| Fehlende Lock-Einträge in SBOM (name,version) | 0 fehlend, aber 3 **falsch benannt** (siehe unten) |
| Zusätzliche SBOM-Einträge (name,version) | 0 extra, aber 3 **falsch benannt** (siehe unten) |
| Lizenzfelder vorhanden (SBOM) | 127/127 haben `licenses` |
| Hashes in SBOM | 0/127 (keine `hashes`-Felder; Integrität nur als Property `audit:integrity`) |
| PURL vorhanden | 127/127 |

**Abweichung (Finding, nicht überschrieben):** 3 verschachtelte (nested) Komponenten sind im historischen SBOM mit Parent-Pfad-Prefix als `name`/`purl` eingetragen, statt mit dem realen Paketnamen:

| Lock-Pfad (real) | SBOM name (historisch, falsch) | SBOM purl (historisch, falsch) | Korrekt (name / purl) |
|---|---|---|---|
| `node_modules/cliui/node_modules/string-width` | `cliui/string-width` | `pkg:npm/cliui/string-width@7.2.0` | `string-width` / `pkg:npm/string-width@7.2.0` |
| `node_modules/wrap-ansi/node_modules/string-width` | `wrap-ansi/string-width` | `pkg:npm/wrap-ansi/string-width@7.2.0` | `string-width` / `pkg:npm/string-width@7.2.0` |
| `node_modules/puppeteer-core/node_modules/@puppeteer/browsers` | `puppeteer-core/@puppeteer/browsers` | `pkg:npm/puppeteer-core/%40puppeteer/browsers@3.3.0` | `@puppeteer/browsers` / `pkg:npm/%40puppeteer/browsers@3.3.0` |

Auswirkung: Name/PURL-Matching für diese 3 Komponenten schlägt gegen Registry/OSV-Paketidentität fehl (falsche Paketnamen). Komponentenanzahl und Lizenzabdeckung sind unverändert; die 3 realen Pakete (`string-width@7.2.0`, `@puppeteer/browsers@3.3.0`) sind ohnehin anderweitig korrekt im SBOM vertreten (`string-width@8.3.0`, `@puppeteer/browsers@3.3.3`) bzw. die Duplikate nur falsch benannt.

### 2.2 Lizenzabgleich SBOM vs G3

- G3-Inventar (`g3-license-inventory.json`): 127/127 Einträge, identische Multimenge (name,version,lockPath) wie Lock. `spdxExpressionNormalized` vorhanden für 127/127.
- G3 class counters: `PERMISSIVE=113, WEAK-COPYLEFT=14, COPYLEFT=0, FONT-OFL=0, UNKNOWN-NOASSERTION=0`.
- Lock-License == G3 normalized für alle 127 (0 Differenzen). 4 SPDX-Ausdrücke (AND) vorhanden: `@img/sharp-wasm32@0.35.6`, `@img/sharp-win32-arm64@0.35.6`, `@img/sharp-win32-ia32@0.35.6`, `@img/sharp-win32-x64@0.35.6`.
- Historische SBOM trägt diese 4 als `license.id` mit Ausdrucks-String (funktional äquivalent, nicht ideal für CycloneDX-Ausdrucksfeld); korrigierte SBOM verwendet `expression` für AND/OR-Ausdrücke.
- **Keine Lizenzlücken** in SBOM/G3 gefunden (0 missing).

### 2.3 Korrigierte SBOM (neu erzeugt, historisch nicht überschrieben)

- Datei: `docs/security/hyperframes/hyperframes-0.10.46.sbom.cdx.final.json`
- Format: CycloneDX 1.5, generiert aus Lock + G3-Lizenzen (`hf01-g7-manual+python`).
- Korrekturen: reale Paketnamen/PURLs für die 3 nested Einträge; `bom-ref` eindeutig pro Lock-Pfad; `hashes` (SHA-512, hex, aus Lock-Integrity base64 dekodiert) für 127/127; `audit:lockPath` Property; Lizenzen aus G3 `spdxExpressionNormalized` (expression-Feld bei AND/OR).
- Selbstprüfung: 127 Komponenten, 126 unique name@version, 0 Pfad-Mismatches, 0 Namens/Versions/Hash/Optional-Mismatches, 3 fixierte Einträge bestätigt.

## 3) OSV-Refresh (neu, 2026-12-16)

| Feld | Wert |
|---|---|
| Endpoint (batch) | `https://api.osv.dev/v1/querybatch` |
| Endpoint (single) | `https://api.osv.dev/v1/query` |
| Zeitpunkt (UTC) | 2026-12-16T00:26:59Z (Start) / 2026-12-16T00:27:01Z (Ende) |
| Ecosystem | npm |
| Queries | 126 (unique name@version aus finaler Lock-Closure) |
| Responses | 126 |
| HTTP Status (batch) | 200 |
| Treffer (hits) | **0** |
| Rohe Treffer-IDs | `[]` |
| Per-Vuln GET /v1/vulns/{id} | nicht nötig (hit_count==0) |

**Sanity-Check (Methodik):** `ws@8.22.1` (ecosystem npm) via `POST /v1/query` → HTTP 200, 1 Treffer: `GHSA-37g9-w4hg-h9qr` (aliases `["CVE-2026-140009"]`, modified `2026-12-01T18:30:04.110817884Z`). **PASS** (erwartete ID geliefert).

**Abdeckung:** OSV-Query liefert GHSA-IDs (und OSV-IDs wo vorhanden); für Treffer wäre Aliasse/Severity per GET /v1/vulns/{id} nachgezogen worden. Kein Treffer → keine GHSA-Lücke beobachtet.

## 4) npm audit Refresh (isolierte G6-Runtime)

Ausführung **nur** in `/tmp/opencode/hf01-g6-tmp/runtime` (read-only Advisory-Abfrage, kein install, kein fix).

| Feld | Wert |
|---|---|
| Kommando | `cd /tmp/opencode/hf01-g6-tmp/runtime && npm audit --json > /tmp/opencode/hf01-g7-tmp/npm-audit-refresh.json 2> /tmp/opencode/hf01-g7-tmp/npm-audit-refresh.stderr` |
| Exit Code | `0` |
| auditReportVersion | 2 |
| vulnerabilities.total | 0 |
| vulnerabilities.critical | 0 |
| vulnerabilities.high | 0 |
| vulnerabilities.moderate | 0 |
| vulnerabilities.low | 0 |
| vulnerabilities.info | 0 |
| dependencies.total | 127 |
| dependencies.prod | 70 |
| dependencies.optional | 58 |
| dependencies.dev | 0 |

Hinweis: `npm audit` Exit != 0 bei Funden wäre normal gewesen; hier 0 = keine Funde. `prod=70` ist der npm-audit-Zähler (inkl. Root-Paket-Zählweise) vs. G1/Lock `69 regular + 58 optional = 127 non-root` — kein Widerspruch zum Closure-Inhalt, nur unterschiedliche Zählbasis.

## 5) Prüfsummen-Verifikation (sämtlich)

### 5.1 Tarball

| Feld | Soll (G1-Manifest / Registry) | Ist (neu berechnet) | Match |
|---|---|---:|:---:|
| tarball sha256 | `7c80e1deef66ee7b73485472641b7e430e9cf6168c66acaddedc51a215a2eb77` | `7c80e1deef66ee7b73485472641b7e430e9cf6168c66acaddedc51a215a2eb77` | YES |
| tarball sha1 | `dd6a84bf4c988c1f5613cae6ae75ce7e6a0c1398` | `dd6a84bf4c988c1f5613cae6ae75ce7e6a0c1398` | YES |
| tarball bytes | `9177719` | `9177719` | YES |
| npm view `dist.integrity` | `sha512-MckyJzFvTk4r31/O9+Uq3+yNmQAzLgqvEFimCzM8C/SnCeM3lNn29l5Xgt/aMj4Cwa0pUjfi4kV4tp9bU9xTuw==` | `sha512-MckyJzFvTk4r31/O9+Uq3+yNmQAzLgqvEFimCzM8C/SnCeM3lNn29l5Xgt/aMj4Cwa0pUjfi4kV4tp9bU9xTuw==` | YES |
| npm view `dist.shasum` | `dd6a84bf4c988c1f5613cae6ae75ce7e6a0c1398` | `dd6a84bf4c988c1f5613cae6ae75ce7e6a0c1398` | YES |
| npm view `dist.tarball` | `https://registry.npmjs.org/hyperframes/-/hyperframes-0.10.46.tgz` | `https://registry.npmjs.org/hyperframes/-/hyperframes-0.10.46.tgz` | YES |

Quelle lokal: `/tmp/opencode/hf01-g1-tmp/hyperframes-0.10.46.tgz` (9177719 bytes).

### 5.2 Repo-Artefakte (sha256 neu berechnet)

| Datei | Soll (G1-Manifest) | Ist (neu berechnet) | Match |
|---|---|---:|:---:|
| `hyperframes-0.10.46.package-lock.audit.json` | `e73dd530dd437da15bf519c89d6dcdfa2e39408badc966756fa4efc3c01d085b` | `e73dd530dd437da15bf519c89d6dcdfa2e39408badc966756fa4efc3c01d085b` | YES |
| `hyperframes-0.10.46.sbom.cdx.json` (historisch) | `68dc8163ae967d8a3a2763bf1359f0d495c13859280272a7041c31a6edc9de85` | `68dc8163ae967d8a3a2763bf1359f0d495c13859280272a7041c31a6edc9de85` | YES |
| `hyperframes-0.10.46.npm-audit.json` | `469e57a3dca5b0b7859db68543e611ff9378be4df2d69554c6e71b5bae8d90fe` | `469e57a3dca5b0b7859db68543e611ff9378be4df2d69554c6e71b5bae8d90fe` | YES |
| `g1-artifact-manifest.json` | (kein G1-Sollfeld; Referenz) | `a8019fcc1e057804802b0d64d4d44fd670735941ba6a43f0bc9745f11291cb84` | N/A (berechnet) |
| `g3-license-inventory.json` | (kein G1-Sollfeld; Referenz) | `8b401ff8e613e28a0e47286e1d54c728f079eb60ed628814e6cc4f2ff8f91b2c` | N/A (berechnet) |
| `g2-cve-dedup.json` | (kein G1-Sollfeld; Referenz) | `564516abc8f509d5f14be47fcf866ac26a23e3a03c912ab45f5599892e685ef1` | N/A (berechnet) |

Keine Abweichung bei G1-referenzierten Artefakten.

### 5.3 Binaries (runtime-manifest.local-crostini.json vs Ist)

Manifest: `docs/security/hyperframes/runtime-manifest.local-crostini.json` (verifiedAt 2026-12-15, env Crostini/Debian trixie, kernel 6.6.147-09648-g97ef00d8a343 x86_64).

| Binary | Manifest-Pfad | Manifest-Version | Manifest sha256 | Ist sha256 (neu berechnet) | Match | Status (Manifest) |
|---|---|---|---|---:|:---:|---|
| node | `/home/kaishinglo/.local/node/bin/node` | 22.23.5 | `2f822d544601dfff107f57d945b649d15c5bf6302595735a6bd9cdc7ee9669bd` | `2f822d544601dfff107f57d945b649d15c5bf6302595735a6bd9cdc7ee9669bd` | YES | VERIFIED_LOCAL |
| bwrap | `/usr/bin/bwrap` | 0.12.0 | `573236e5328ac2ebb08f59ae3a9805b4f8d12bdef14be8af4450d5463294985f` | `573236e5328ac2ebb08f59ae3a9805b4f8d12bdef14be8af4450d5463294985f` | YES | VERIFIED_LOCAL |
| prlimit | `/usr/bin/prlimit` | 2.41.5 | `06275e616ca2b721482aeb564260489be3fdc6d5f86836b4a78e96485845f060` | `06275e616ca2b721482aeb564260489be3fdc6d5f86836b4a78e96485845f060` | YES | VERIFIED_LOCAL |
| ffmpeg | `/usr/bin/ffmpeg` | 7.1.5-0+deb13u1 | `e8a8d46f5225f3062cec7c07fb145d58ae73c603cb740dcd5bad34bfb54e455a` | `e8a8d46f5225f3062cec7c07fb145d58ae73c603cb740dcd5bad34bfb54e455a` | YES | VERIFIED_LOCAL |
| ffprobe | `/usr/bin/ffprobe` | 7.1.5-0+deb13u1 | `cefc5f81c0b18429cdbf8fa5a89e1e9c759235e10f93f9b329ff1b2fdff26f46` | `cefc5f81c0b18429cdbf8fa5a89e1e9c759235e10f93f9b329ff1b2fdff26f46` | YES | VERIFIED_LOCAL |
| chromium | `/usr/bin/chromium` | 156.0.8078.79 | `2c8d32d29dc6781c35ae196ea83299d507ac88fc339301abe74672feda299779` | `2c8d32d29dc6781c35ae196ea83299d507ac88fc339301abe74672feda299779` | YES | VERIFIED_LOCAL |

**Hyperframes (Manifest):** `path=null`, `sha256=null`, `approved=false`, `status="MISSING_BLOCKED"`, source=`"npm:hyperframes@0.10.46 (not installed; no approved download/install performed)"` (wörtlich aus Manifest).

**Hyperframes (G6-Provisionierung, extern / nicht im Writer-Manifest):** `/tmp/opencode/hf01-g6-tmp/runtime/node_modules/hyperframes/bin/hyperframes.mjs` (1366 bytes, executable) — sha256 `b30fac200fa399517e97f43e4d674102deca5909bb8ef07912248f08b2a8ef50`; `package.json` name=`hyperframes` version=`0.10.46`. Zusatz: `bin/hyperframes-localize-fonts.mjs` sha256 `2b9388946cd63c6ba3bdcdc8b24ec020615b1ce37b4de96aec7c5b931cb3e8ea`. Diese Provisionierung ist **extern/tmp**, nicht durch das Writer-Manifest autorisiert/abgedeckt; Manifest-Status bleibt `MISSING_BLOCKED` (korrekt für den nicht-installierten Zielzustand).

## 6) Abgleich G2 → G7

| Dimension | G2 (2026-12-15) | G7 (2026-12-16) | Delta |
|---|---|---|---|
| OSV endpoint | `https://api.osv.dev/v1/querybatch` | `https://api.osv.dev/v1/querybatch` | gleich |
| Closure | 126 unique name@version (npm hyperframes@0.10.46) | 126 unique name@version (gleiche Lock) | gleich |
| Queries / Responses | 126 / 126 | 126 / 126 | gleich |
| HTTP status | 200 | 200 | gleich |
| Hits / raw IDs | 0 / [] | 0 / [] | **keine Änderung** |
| Sanity ws@8.22.1 | GHSA-37g9-w4hg-h9qr / CVE-2026-140009 (HTTP 200) | GHSA-37g9-w4hg-h9qr / CVE-2026-140009 (HTTP 200) | gleich |
| npm audit (Closure) | 0 vulns (total/critical/high/moderate/low/info=0) | 0 vulns (total/critical/high/moderate/low/info=0), exit 0 | gleich |
| SBOM vs Lock | (nicht G2-Fokus) | 3 nested Name/PURL-Mismatches im historischen SBOM erkannt; korrigierte SBOM erzeugt | **neu dokumentiert** |

**Bewertung:** Keine neuen Advisories für Closure-Pakete seit G2. OSV-Ergebnis deckungsgleich (0 Treffer).

## 7) Kommandos & Exit Codes

| # | Kommando (read-only) | Exit |
|---:|---|---:|
| 1 | `git -C /tmp/opencode/hf-prod-engine rev-parse HEAD` (Start) | 0 |
| 2 | `python3` Lock/SBOM/G3 Struktur-Parse (kein Schreibzugriff) | 0 |
| 3 | `sha256sum`/`sha1sum` Tarball `/tmp/opencode/hf01-g1-tmp/hyperframes-0.10.46.tgz` | 0 |
| 4 | `python3` sha256 Repo-Artefakte (lock/sbom/audit/g1/g3/g2) | 0 |
| 5 | `npm view hyperframes@0.10.46 dist.integrity dist.shasum dist.tarball --json` | 0 |
| 6 | `sha256sum` Binaries (node,bwrap,prlimit,ffmpeg,ffprobe,chromium) | 0 |
| 7 | `sha256sum` provisionierter hyperframes Binärdateien (G6 runtime) | 0 |
| 8 | `cd /tmp/opencode/hf01-g6-tmp/runtime && npm audit --json > /tmp/opencode/hf01-g7-tmp/npm-audit-refresh.json 2> ...stderr` | 0 |
| 9 | `curl -sS -o /tmp/opencode/hf01-g7-tmp/osv-batch-response.json -w "%{http_code}" -X POST https://api.osv.dev/v1/querybatch ...` | 0 (curl), HTTP 200 |
| 10 | `curl -sS -o /tmp/opencode/hf01-g7-tmp/osv-sanity-ws.json -w "%{http_code}" -X POST https://api.osv.dev/v1/query ...` (ws@8.22.1) | 0 (curl), HTTP 200 |
| 11 | `python3` SBOM-Regeneration (schreibt nur neue Datei `hyperframes-0.10.46.sbom.cdx.final.json`) | 0 |
| 12 | `python3` Verifikation korrigierte SBOM vs Lock | 0 |
| 13 | `git -C /tmp/opencode/hf-prod-engine rev-parse HEAD` (Ende) | 0 |

Alle Kommandos ohne `install`, ohne `audit fix`, ohne Src-Mutation.

## 8) Evidence-Pfade

- Dieser Report: `docs/security/hyperframes/G7-SECURITY-REFRESH.md`
- OSV-Refresh JSON: `docs/security/hyperframes/g7-osv-refresh.json`
- Korrigierte SBOM: `docs/security/hyperframes/hyperframes-0.10.46.sbom.cdx.final.json`
- Historische SBOM (unverändert): `docs/security/hyperframes/hyperframes-0.10.46.sbom.cdx.json`
- Lock (Quelle): `docs/security/hyperframes/hyperframes-0.10.46.package-lock.audit.json`
- G1 Manifest: `docs/security/hyperframes/g1-artifact-manifest.json`
- G2 Dedup/OSV-Baseline: `docs/security/hyperframes/g2-cve-dedup.json`, `docs/security/hyperframes/G2-CVE-REMEDIATION.md`
- G3 Lizenzinventar: `docs/security/hyperframes/g3-license-inventory.json`
- Runtime-Manifest (Binaries): `docs/security/hyperframes/runtime-manifest.local-crostini.json`
- G6 Provisioning (extern, tmp): `/tmp/opencode/hf01-g6-tmp/runtime/` (nur gelesen)
- G7 Helper/Raw: `/tmp/opencode/hf01-g7-tmp/osv-queries.json`, `osv-batch-response.json`, `osv-sanity-ws.json`, `npm-audit-refresh.json`, `npm-audit-refresh.stderr`

## 9) Teilverdikt G7

**VERIFIED_PASS (G7, Closure hyperframes@0.10.46 npm)**

Begründung (alle Kriterien erfüllt):
- SBOM-Abgleich vollständig durchgeführt: 127/127 Komponenten geprüft; 3 Namens/PURL-Abweichungen (nested) identifiziert, historisch nicht überschrieben, korrigierte SBOM `hyperframes-0.10.46.sbom.cdx.final.json` aus Lock+G3 erzeugt und gegen Lock verifiziert (0 Mismatches). Lizenzfelder 127/127 vorhanden, keine Lücken.
- OSV-Refresh (2026-12-16T00:26:59Z): 126/126 Queries, HTTP 200, **0 Treffer**, Roh-IDs leer. Sanity `ws@8.22.1` → `GHSA-37g9-w4hg-h9qr` PASS.
- npm audit (isolierte G6-Runtime): 0 Vulnerabilities (alle Schweregrade 0), Exit 0.
- Alle Prüfsummen matchen (Tarball sha256/sha1 + npm view integrity/shasum, Lock/SBOM-historisch/npm-audit sha256 gegen G1, 6/6 Runtime-Binaries gegen Manifest). Hyperframes-Binary im Manifest korrekt `MISSING_BLOCKED`; G6-tmp-Provisionierung separat belegt.

**Explizite Grenzen / nicht Teil dieses PASS:**
- **HAUPT-Closure (Monorepo-Pin `a8f4367`, bun.lock) bleibt ausserhalb** und ist HIGH-belastet (G2: 38 Advisories / 15 betroffene name@version) — kein Bestandteil des finalen Artefakts und nicht durch G7 freigegeben.
- Historische SBOM enthält 3 falsche nested Namen/PURLs (korrigierte SBOM bereitgestellt); Downstream-Tooling sollte `hyperframes-0.10.46.sbom.cdx.final.json` verwenden.
- npm audit ist kein vollständiger OSV/NVD-Scan (nur ergänzend; OSV-Querybatch ist der primäre Refresh).
- Sigstore/Provenienz-Kette nicht kryptografisch neu verifiziert (G1-Boundary bleibt).
- Runtime-Binary-Match belegt Hash-Gleichheit zum lokalen Manifest, nicht eine unabhängige Upstream-Repro-Build-Verifikation.

## 10) Blocker

- **Keine G7-Blocker** für die finale Closure `hyperframes@0.10.46` (npm).
- **Bekannte, ausserhalb G7 liegende Blocker/Risiken (nicht neu):** Monorepo-Pin HIGH-belastet (nicht selektiert); historisches SBOM-Naming-Defekt (durch `*.sbom.cdx.final.json` korrigiert, aber Downstream muss final-Datei nutzen); Hyperframes-Binary im Writer-Manifest `MISSING_BLOCKED` (G6-tmp nur extern provisioniert).

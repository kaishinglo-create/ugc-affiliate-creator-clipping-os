# HF-01 Security Gate Resolution — Consolidated Report

**Task:** HF-01 Security Gate Resolution (G1–G8) auf Basis der Owner-Freigabe „Development only"
(HF-01 = PASS-WITH-CONDITIONS akzeptiert; Commit/Push auf Feature-/Audit-Branches und Draft-PR freigegeben;
**keine** produktive HyperFrames-Integration vor Gate-Erfüllung, kein Merge, kein Push auf `main`, kein Deployment).
**Datum:** 2026-12-15/16 (UTC-Laufzeit der Zellen)
**Basis:** `origin/main` `f5025c57ac068ea0a77720d1382e4be44bf04e7d` (PR #161) ·
**Zielbranch:** `feature/hf-production-engine` · **Draft-PR:** #164 (OPEN, Draft, unverändert nicht gemergt)
**Maschinenlesbare Matrix:** `docs/security/hyperframes/gate-matrix.json`

## 1. Verdikt in einem Blick

| Gate | State | Kernevidenz |
|---|---|---|
| G1 Artifact Selection | **VERIFIED_PASS** | `G1-ARTIFACT-SELECTION.md`, `g1-artifact-manifest.json` |
| G2 CVE Remediation | **VERIFIED_PASS** | `G2-CVE-REMEDIATION.md`, `g2-cve-dedup.json`, `G7-SECURITY-REFRESH.md` |
| G3 License Inventory | **OWNER_APPROVAL_REQUIRED** | `G3-LICENSE-INVENTORY.md`, `g3-license-inventory.json`, `G3-GSAP-DECISION-PACKET.md`, `GSAP-STANDARD-LICENSE.txt`, `LICENSE.hyperframes-apache.txt`, `THIRD-PARTY-NOTICES.md` |
| G4 Free-Only Guard | **VERIFIED_PASS** | `src/hyperframes-freeonly-guard.ts`, `src/hyperframes-contract.ts`, `src/hyperframes-sandbox.ts`, `tests/hyperframes-freeonly-guard.test.ts` |
| G5 Sandbox/STOP | **IN_PROGRESS** | `src/hyperframes-runtime.ts`, `src/hyperframes-sandbox.ts`, `G45-IMPLEMENTATION-REVIEW.md`, `G6-BENCHMARK.md` (Probe fehlt) |
| G6 Hardware Benchmark | **BLOCKED** | `G6-BENCHMARK.md`, `g6-benchmark-results.json`, `scripts/hf-benchmark.mjs` |
| G7 Final Security Refresh | **VERIFIED_PASS** | `G7-SECURITY-REFRESH.md`, `g7-osv-refresh.json`, `hyperframes-0.10.46.sbom.cdx.final.json` |
| G8 Acceptance | **VERIFIED_PASS** | `gate-matrix.json`, `00-RECONCILIATION.md`, Roadmap-Dateien; CI grün auf `bd76263` (s. §9) |

**HF-02 ist damit NICHT vollständig abgenommen.** Erfüllte Gates: G1, G2, G4, G7, G8.
Offen: G3 (Owner-Entscheidung GSAP), G5 (E2E-Probe + echter Budget-Anschluss), G6 (3 Punkte).

## 2. Task 00 — Reconciliation (`00-RECONCILIATION.md`)

- **Zwei Stände geprüft:** `audit/hf-01-hyperframes-security` (nur 7 untracked Audit-Docs auf `f5025c5`, nie committed — **keine** Runtime) und `feature/hf-production-engine` (alleinige Runtime in `src/hyperframes-runtime.ts` + `hyperframes-contract.ts` + `hyperframes-sandbox.ts` + Manifest/FFprobe-Querschnitt, Commits `d9c119a`/`c92f353`/`7a36b0b`/`2791b29`/`322e441`/`425ddce`/`851cc09`/`878cf0f`/`1eab63c`/`f083644`/`686fee4`/`e70db58` durch parallelen HF-02-Writer, plus MECE-Doc-Commits `665a30d`/`2b91878`/`4e75eff`).
- **Konsolidierung:** Ein Zielbranch (`feature/hf-production-engine`), ein Draft-PR (#164), eine Runtime, eine Queue (`HYPERFRAMES_RENDER` in bestehender Job-Engine, `src/hyperframes-render.ts`). Pin-Audit-Artefakte hash-identisch portiert nach `hf01-pin-audit-20261215/` (8/8 SHA256-Matches). Audit-Branch bleibt lokale Provenienz — nicht gepusht (kein zweiter PR), nicht gelöscht.
- **Diskrepanz:** Owner-referenzierter Commit `040a638f8e5f4060d0067055d96430718abdd3dc` existiert **weder lokal noch auf GitHub** (`git cat-file` Exit 128, GH-API 422). Maßgeblich ist der tatsächliche HEAD-Verlauf oben; aus `040a638` wurde keine Freigabe abgeleitet.
- **Koordination:** Während der Wellen committete der parallele Writer live in denselben Worktree. Alle MECE-Zellen arbeiteten mit disjunkten Dateien, Src-Edits ausschließlich als gezielte Reparatur auf dem jeweils aktuellen HEAD, Parent-Commits nur mit expliziten Pfadlisten (kein `add -A`, kein Force-Push, kein Rebase).

## 3. G1 — Artifact Selection (VERIFIED_PASS)

Ausgewählt (keine Floating-Pins): **npm-Tarball `hyperframes@0.10.46`** —
`https://registry.npmjs.org/hyperframes/-/hyperframes-0.10.46.tgz`, 9.177.719 B,
SHA256 `7c80e1deef66ee7b73485472641b7e430e9cf6168c66acaddedc51a215a2eb77`,
shasum `dd6a84bf4c988c1f5613cae6ae75ce7e6a0c1398`,
integrity `sha512-MckyJzFvTk4r31/O9+Uq3+yNmQAzLgqvEFimCzM8C/SnCeM3lNn29l5Xgt/aMj4Cwa0pUjfi4kV4tp9bU9xTuw==`.
Git-Anker: Tag `v0.10.46` (lightweight) → `3eaf9df9fe76660a16ca1715b683817d8ee8c83e`.
Closure: **127 Einträge = 69 regulär + 58 optional** (Audit-Lock SHA256 `e73dd530…`), kein dev.
Nicht gewählt: Tag als Installweg (nur Provenienz), Pin `a8f4367…` (12 Commits nach Tag, kein npm-Artefakt, Monorepo-Closure 1021).
Neuere Releases: zum Prüfzeitpunkt keine (npm `latest` = GitHub `latest` = 0.10.46).
Kleinste Runtime: CLI-`render` mit 18 Direkt-Deps; externe Binaries Node/FFmpeg/ffprobe/Chromium gepinnt zu verifizieren (System hier: Node 22.23.5/FFmpeg 7.1.5/Chromium 156 ≠ Upstream-Docker-Pins — keine stillschweigende Gleichsetzung). Tarball enthält **keine** Root-LICENSE → Spiegelung (`LICENSE.hyperframes-apache.txt`, SHA256 `4259155f…b8`) jetzt im Repo vorhanden.

## 4. G2 — CVE Remediation (VERIFIED_PASS für das gewählte Artefakt)

- **Dedupe:** 44 OSV-Zeilen (Pin) → **38 distinkte Advisories** (GHSA-Primärschlüssel, Aliase via `GET /v1/vulns/{id}` 38/38 konsolidiert) auf **15 betroffenen `name@version`**.
- **Mapping auf die 0.10.46-Closure:** **0/15** vulnerable Pin-Versionen enthalten. `ws` liegt fixiert als 8.23.2 vor (via `puppeteer-core`, GHSA-37g9-w4hg-h9qr Fix ≥8.23.0 erfüllt), `esbuild` 0.28.2 (Fix 0.28.1), `semver` 7.8.6; `tar@7.5.22`/`onnxruntime-node`, `cross-spawn`, `css-what`, `fast-xml-parser`, `glob`, `minimatch`, `uuid` u. a. **nicht in der Closure** (Lockfile-Negativbelege) → Disposition 38/38 `EXCLUDED-BY-ARTIFACT-WAHL`, keine `audit-fix --force`-Aktion, keine Advisory-Ausnahme.
- **Erreichbarkeit:** `ws@8.23.2` ist über den CDP-Render-Pfad erreichbar — in fixierter Version. Alle Pin-HIGHs (`ws`, `tar`-Cluster) sind im gewählten Artefakt nicht vorhanden; der Monorepo-Pin `a8f4367` bleibt unverändert HIGH-belastet und ist explizit **nicht** freigegeben.
- **Refresh (G7):** OSV-Querybatch 2026-12-16T00:26:59Z: 126/126 Antworten, **0 Treffer**; Sanity `ws@8.22.1 → GHSA-37g9-w4hg-h9qr` PASS; `npm audit` isoliert: 0 (alle Schweregrade).

## 5. G3 — License Inventory (OWNER_APPROVAL_REQUIRED)

- **Closure:** 127/127 Komponenten lizenzaufgelöst per Registry-Einzelabruf (126/126 HTTP 200): **113 permissive** (MIT 82, Apache-2.0 21, ISC 6, BSD/CC0/0BSD u. a.), **14 weak-copyleft** (ausschließlich optionale `@img/sharp-libvips-*` LGPL-3.0-or-later + gemischte sharp-Varianten), **0 copyleft, 0 NOASSERTION**.
- **Vendored Material (nicht entscheidungsreif):** GSAP 3.14.2 + 3.15.0 (`dist/vendor`, 6 Dateien + 3 Banner im Studio-Bundle) unter der **Standard „No Charge" License** von Webflow (Volltext gesichert: `GSAP-STANDARD-LICENSE.txt`, SHA256 `5f6259b3…293`): kommerzielle Nutzung erlaubt, aber **Prohibited Uses** (code-freie visuelle Animations-Builder mit Webflow-Konkurrenz) und Notice-Erhalt sind zu prüfen. mediabunny MPL-2.0 (im Studio-Bundle), Fonts OFL-1.1 (im Artefakt mit Texten), Pixabay-SFX-CREDITS, Unicode-Lizenz — Auflagen L1–L8 in `G3-LICENSE-INVENTORY.md`.
- **Jetzt im Repo:** Apache-LICENSE-Spiegel + `THIRD-PARTY-NOTICES.md` (aus der G3-JSON generiert; GSAP darin ausdrücklich als `OWNER_DECISION_PENDING` markiert).
- **Offen (G3-O1):** Owner-Entscheidung zu GSAP-Optionen **A** (Standard License akzeptieren + Abgrenzung dokumentieren; Zell-Empfehlung) / **B** (GSAP-Pfade ausschließen, nur nach G6-Smoke-Beleg) / **C** (schriftliche Webflow-Zustimmung einholen) / **D** (GSAP-freie Produktlinie). Details: `G3-GSAP-DECISION-PACKET.md`. Bis dahin bleibt G3 `OWNER_APPROVAL_REQUIRED` — keine pauschale Freigabe, keine Rechtsberatung.

## 6. G4/G5 — Free-Only Guard, Sandbox, STOP (G4 VERIFIED_PASS / G5 IN_PROGRESS)

Umsetzungskette: Writer-Skeleton (Governance-Callbacks, Workspace-Containment, process-group Kill, Manifest-/FFprobe-Gates, bwrap+prlimit-Sandbox `2791b29`, Callback-Rename `7a36b0b` behebt engine-hardening-CI-Fehler) + MECE-Reparaturen (`4e75eff`):
- **Allowlist:** nur `render` mit festen Args; `HYPERFRAMES_BIN`-Env-Override entfernt; **gepinntes Absolut-Binary Pflicht** (Manifest- oder `allowedBinaries`-Pfad, sonst `BINARY_NOT_PINNED` vor Spawn; `BINARY_PATH_MISMATCH` gegen Manifest).
- **Budget:** `getBudgetDecision` ist jetzt Pflicht-Callback (fail-closed bei Fehlen/Fehler). **Restlücke:** Der Engine-Caller (`src/hyperframes-render.ts`) übergibt noch einen always-true-Stub — der echte Anschluss an ein Budgetsystem steht auf diesem Branch aus (kein Budget-Modul vorhanden); Runtime erzwingt die Schnittstelle, die Entscheidung selbst ist bis zur Verdrahtung ein Platzhalter.
- **Netz/Telemetrie/Downloads:** bwrap `--unshare-net` (technische Netzisolation, kein reines Opt-out-Vertrauen) + prlimit (cpu/as/nproc/fsize); zusätzlich Opt-out-Envs (`HYPERFRAMES_NO_TELEMETRY`, `DO_NOT_TRACK`, `HYPERFRAMES_NO_UPDATE_CHECK`, `HYPERFRAMES_NO_AUTO_INSTALL`, `HYPERFRAMES_SKIP_SKILLS`, `HYPERFRAMES_NO_OPTIONAL_INSTALL`) in Runtime- **und** Sandbox-Env; `HYPERFRAMES_BROWSER_PATH`/`HYPERFRAMES_FFMPEG_PATH` aus verifiziertem Manifest; HTML-Remote-Scan (http/https/`//`/`file:` in Attribut-/CSS-/JS-URL-Kontexten blockiert, `data:` erlaubt, Cap 10 MiB fail-closed).
- **Sandbox/STOP:** PID/IPC/UTS-Namespaces, `--die-with-parent`, ro-Binds + Workspace-/Home-/Tmp-Binds, `SANDBOX_UNAVAILABLE` fail-closed vor Spawn; STOP/Kill-Switch (workspace-scoped im Caller)/Lease/Budget via Heartbeat (1 s, Fehler → `LEASE_LOST`), Prozessgruppen-Kill TERM→KILL (5 s), unveränderliche Artefakte (`link()` no-clobber, EEXIST, SHA256/Bytes-Evidence), ausschließlich bestehende Job-Engine (`HYPERFRAMES_RENDER`, keine zweite Queue). Kein `--no-sandbox` im Code; Chromium-Sandbox bleibt Hopfensache des Browsers in der Sandbox (E2E-Probe ausstehend, s. G6).
- **Tests (lokal, Repair-Zelle):** Typecheck Exit 0; Vitest Runtime 8, Guard 7, Sandbox 8 (inkl. realer bwrap-Egress-Tests), Manifest 2 — alle PASS. CI-Läufe auf früheren Heads bestätigten Sandbox-/Runtime-Tests grün (siehe Matrix-CI-Historie in `00-RECONCILIATION.md`).

## 7. G6 — Hardware Benchmark (BLOCKED, Teilmessung VERIFIED)

Direkt-CLI-Baseline auf Intel Celeron N3350 (2 Kerne, 6.4 GiB, ~0.45 GiB available, Last ~5), FFmpeg 7.1.5, Chromium 156, gepinntem `hyperframes@0.10.46` (isoliert provisioniert, Spot-Checks 10/10):
**8/9 Profile gemessen, alle ffprobe-PASS** (h264, Soll-Auflösung/-Dauer ±0, 30 fps): Wall 87–254 s (System stark belegt — Werte sind Umgebungsmomentaufnahmen), Peak-RSS **0,83–1,10 GiB**, CPU 9,7–18,6 s; **byte-identische** Wiederholung 480x854/5s (SHA256 `78e7cb81…`).
**BLOCKED:** `1080x1920/30s` (Zeitbox), Paralleltest (2× gleichzeitig), Runtime-Pfad-Probe (`MODULE_NOT_FOUND: zod` zum Probezeitpunkt durch fehlende Worktree-Deps — kein `SANDBOX_UNAVAILABLE`-Ergebnis, daher kein E2E-Nachweis des gehärteten Pfads). Chromebook/Mini-PC/Produktion: keine Fremdwerte — Ableitung nur als Prüfauftrag (Peak-RSS ~1,1 GiB + Chromium-VA beachten; 1080p30 ist auf dieser Klasse der Engpass, ungemessen).

## 8. G7 — Final Security Refresh (VERIFIED_PASS)

- **SBOM-Abgleich:** Historische CycloneDX (`68dc8163…`) hatte 3 falsche nested Namen/PURLs bei `string-width`/`@puppeteer/browsers` → korrigierte maßgebliche SBOM `hyperframes-0.10.46.sbom.cdx.final.json` (SHA256 `e8ba56ca…31b`) aus Lock+G3-Lizenzen regeneriert, 127/127 Pfade, 0 Mismatches, SHA-512-Hashes aus Lock-Integrity. Historische Datei unverändert belassen.
- **Advisories:** OSV-Refresh (s. §4) + isoliertes `npm audit --json` = 0/0/0/0/0/0 (127 Deps).
- **Prüfsummen:** Tarball (SHA256+SHA1+Bytes+Registry-integrity), Audit-Lock, SBOMs, npm-audit-JSON sowie Binaries Node/bwrap/prlimit/ffmpeg/ffprobe/chromium gegen Writer-Manifest — **alle YES**. HyperFrames-Binary im Writer-Manifest weiterhin `MISSING_BLOCKED` (G6-Provisionierung extern unter `/tmp`, sha256 `b30fac20…ef50` dokumentiert) — Provisionierung ins Manifest ist HF-02-Aufgabe, kein G7-Fehler.

## 9. G8 — Acceptance, CI, Roadmap (VERIFIED_PASS nach grüner CI auf `bd76263`)

- **Matrix:** `gate-matrix.json` (States nur aus der erlaubten Menge; 27 Evidence-Pfade existenzgeprüft, 0 fehlend; SHA256 `09265527…94093`).
- **Roadmap:** `MASTER_ROADMAP.md`, `PROGRESS.json` (JSON-validiert), `docs/autonomous-build/STATE.md` auf den Gate-Stand aktualisiert (HF-01 PASS-WITH-CONDITIONS akzeptiert, Artefakt gepinnt, G1/G2/G4/G7 VERIFIED, G3 Owner-Entscheid, G5 IN_PROGRESS, G6 BLOCKED partiell, PR #164 Draft).
- **CI:** Auf HEAD `4e75eff` rot nur wegen ESLint `no-unused-vars` (`os`) in `scripts/hf-benchmark.mjs:21` — in `bd76263` behoben. **CI auf `bd76263` grün** (Abruf 2026-12-16T01:10Z): `check` SUCCESS (Run 49689405935, 4m43s), `historical-upgrade-fixture` SUCCESS (49689405810), `monitoring` SUCCESS (49689405827). Die Gate-Matrix wurde danach mit diesem CI-Snapshot aktualisiert und G8 auf `VERIFIED_PASS` gehoben (doc-only Folgecommit; Vor-Snapshot unter `ci.previousSnapshot` erhalten).

## 10. Governance-Einhaltung

Keine Merges, kein Push auf `main`, keine Deployments, keine kostenpflichtigen Aktionen, keine Produktions-DB-Änderungen (die HF-02-Migration im Branch ist Teil des parallelen Writer-Standes, nicht dieser Gate-Welle, und wurde nicht deployed), kein Live-Publishing, PR #143 unangetastet, Dirty-Haupt-Checkout (295 Einträge, HEAD `5e8f8a4`) und Recovery-Snapshots/Stashes unangetastet, STOP/Kill-Switch-Code unverändert erhalten (engine-hardening-Test grün über den dokumentierten Callback-Vertrag). Alle Downloads waren gepinnt+hashverifiziert (npm-Tarball, OSV/Registry-Metadaten); keine Installation im UGC-Repo (Provisionierung nur isoliert unter `/tmp` für G6/G7-Lesungen).

## 11. Offene Owner-Entscheidungen / nächste Schritte

1. **G3-O1 GSAP** — Option A–D wählen (Packet §5). Ohne Entscheidung keine produktive Integration.
2. **G6-Reste** — 1080x1920/30s, Paralleltest und E2E-Runtime-Probe (mit vorhandenen Deps) in frischer Zeitbox nachholen; danach G5/G6 neu bewerten.
3. **Budget-Anschluss** — Caller-Stub durch echte Budgetentscheidung ersetzen (Budgetsystem auf Branch bringen oder Writer-Integration vervollständigen).
4. **Provisionierung** — HyperFrames-Binary ins Writer-Manifest aufnehmen (Hash+Pfad, `MISSING_BLOCKED` auflösen) inkl. LICENSE-Spiegel/Notices im Runtime-Artefakt (Dateien liegen jetzt im Repo).
5. **HF-02-Abnahme** erst nach G3-Entscheid + G6-Resten + G5-Abschluss + grüner CI auf dem dann finalen Head. Kein Auto-Start der Integration vor diesen Punkten.

## 12. Evidence-Index (Auswahl)

| Datei | Inhalt |
|---|---|
| `00-RECONCILIATION.md` | Task-00-Inventar, Hash-Tabelle, 040a638-Diskrepanz, CI-Historie |
| `G1-ARTIFACT-SELECTION.md` + `g1-artifact-manifest.json` | Artefaktwahl + Pin-Manifest |
| `G2-CVE-REMEDIATION.md` + `g2-cve-dedup.json` | 44→38 Dedupe, Closure-Mapping, Dispositionen |
| `G3-LICENSE-INVENTORY.md` + `g3-license-inventory.json` | 127/127 Lizenzinventur |
| `G3-GSAP-DECISION-PACKET.md` + `GSAP-STANDARD-LICENSE.txt` | GSAP-Karte, Lizenztext, Optionen A–D |
| `LICENSE.hyperframes-apache.txt` + `THIRD-PARTY-NOTICES.md` | Spiegel + Notices (GSAP pending markiert) |
| `G45-IMPLEMENTATION-REVIEW.md` | Review der Writer-Implementierung, 8 Reparaturpunkte |
| `G6-BENCHMARK.md` + `g6-benchmark-results.json` + `scripts/hf-benchmark.mjs` | Messprotokoll + Rohdaten |
| `G7-SECURITY-REFRESH.md` + `g7-osv-refresh.json` + `*.sbom.cdx.final.json` | Refresh + korrigierte SBOM |
| `gate-matrix.json` | Maschinenlesbare G1–G8-Matrix |
| `hf01-pin-audit-20261215/` | Portierte HF-01-Pin-Evidence (Zellen A–E, Decision, SPDX) |

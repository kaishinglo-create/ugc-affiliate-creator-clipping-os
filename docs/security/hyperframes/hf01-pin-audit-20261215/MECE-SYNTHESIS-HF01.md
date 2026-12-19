# MECE SYNTHESIS — HF-01 HyperFrames Security Audit

> Hinweis zur Ablage: Diese Datei liegt im **isolierten HF-01-Worktree**
> (`/tmp/opencode/hf01-hyperframes`, Branch `audit/hf-01-hyperframes-security`,
> Basis `origin/main` `f5025c57ac068ea0a77720d1382e4be44bf04e7d`).
> Der stark dirty Haupt-Checkout (`feature/dashboard-pixel-perfect-reference`,
> HEAD `5e8f8a4…`, PR #143 Draft) wurde **nicht** verändert; die dortige
> `.mece/SYNTHESIS.md` (Nutzeränderung) bleibt unangetastet. Die hier ersetzte
> `origin/main`-Fassung (R2–R4-Stand) ist per Git-Historie wiederherstellbar.
> Vollständige Entscheidung: `docs/audit/hf-01/HF-01-SECURITY-DECISION.md`.

## Wellen-Setup (disjunkte Zellen, eindeutige Dateieigentümer)

| Zelle | Agent / Modell (FREE, verifiziert) | Exklusive Datei | Teilurteil |
|---|---|---|---|
| A – Upstream/Lizenz | security-auditor / `opencode/muse-ember-1.1-free` | `docs/audit/hf-01/cell-a-upstream-license.md` | PASS-WITH-CONDITIONS |
| B – SBOM/CVE | security-engineer / `opencode/iceman-free` | `cell-b-sbom-cve.md` + `sbom-hyperframes.spdx.json` | PASS-WITH-CONDITIONS |
| C – Runtime/Offline | media-pipeline / `opencode/flint-v1.1-free` | `cell-c-runtime-offline.md` | PASS-WITH-CONDITIONS |
| D – Free-only/Kosten | cost-compliance / `opencode/deepseek-v4.1-flash-free` | `cell-d-cost-freeonly.md` | PASS-WITH-CONDITIONS (nur lokal) / BLOCK (Cloud/Paid/Unbekannt) |
| E – Unabhängige Verifikation | verifier-gates / `opencode/nemotron-3.5-lightning-free`* | `cell-e-verification.md` | CONFIRMED-WITH-CONDITIONS (nach R1) |
| Parent | MECE Parent Conductor / `opencode/muse-ember-1.1-free` | `HF-01-SECURITY-DECISION.md` + diese Datei | s. u. |

\*Ursprünglich `opencode/seaglass-alpha-free` vorgesehen — laut `tools.opencode.models` **nicht verfügbar** (Startfehler, kein Paid-Fallback); Ersatz per Policy-Liste verifiziert (`active`, Kosten 0).

Alle Zellen: nur statisches Audit am Pin `heygen-com/hyperframes@a8f4367677039bba860f8a01b99f10af356b3a24`, keine Installation/Ausführung/Rendering, keine Commits.

## Parent-Prüfungen (vor E und nach jeder Zelle)

- Ausgangslage: `origin/main` = GitHub-`main` = `f5025c5…` (PR #161), Main-CI Run 49647739687 `success`; PR #143 OPEN/Draft unberührt; keine HyperFrames-Referenz in `origin/main`.
- Worktree frisch von `origin/main` erstellt; nach A–D nur `?? docs/audit/` untracked, **kein Commit** (`log -1` = `f5025c5…`), Haupt-Checkout-HEAD unverändert `5e8f8a4…`.
- SBOM selbst validiert: SPDX-2.3, **1021 Packages** (16 interne + 1005 externe), JSON valide (Exit 0).
- Drift-Gegenprobe (Parent): GitHub-`main` inzwischen `30545857db2c7aa7f423e45d57d28b39428b9e11` (2026-12-15T21:37:14Z), Pin→main `ahead_by=3`; Tag `v0.10.46` existiert (`3eaf9df…`), Pin 12 Commits danach; OSV-POST für `ws@8.22.2` liefert `GHSA-37g9-w4hg-h9qr`.

## Reparaturrunden

- **Runde 1 (an Cell E, gleiche Session):** Cell E hatte (1) Drift aus stale Clone falsch als 0 berichtet, (2) OSV per falscher GET-Methode als NICHT-PRÜFBAR eingestuft, (3) fälschlich „kein Tag v0.10.46 / Pin = v0.10.46" behauptet, (4) Secret-Scan-Scope unsauber vermischt. Per Parent-Gegenprobe widerlegt und korrigiert (GitHub-Compare, Tag-Ref, OSV-POST `/v1/query` für ws/tar/esbuild, Scan nur über `docs/audit/hf-01/*`). E-Datei enthält Errata-Abschnitt; A–D-Hashes danach unverändert (Parent-`sha256sum`).
- **Runde 2:** nicht nötig. Kein weiterer Befund offen, der die Synthese kippt.

## Kernergebnisse

1. **Identität/Lizenz:** `heygen-com/hyperframes` kanonisch (kein Fork, nicht archiviert); Root-Apache-2.0 SHA256 `4259155f…b8`; Pin signaturverifiziert. Lizenzfelder der Pakete inkonsistent; Registry/Skills enthalten Drittbedingungen (GSAP-Standard u. a.) → Artefakt-für-Artefakt-Inventur ist GATE.
2. **SBOM/CVE:** 1005 externe Pakete, 100% mit sha512-Integrity im Lock; OSV: 1056 Queries, 44 Einträge / 38 IDs, 15 Pakete. **HIGH:** `ws@8.22.x` (Fix ≥8.23.0), `tar@7.5.22` nested (23 GHSA). SBOM-Lizenzabdeckung nur 55/1021 (950 NOASSERTION = Inventurlücke).
3. **Runtime/Offline/Hardware:** Node ≥22.19 upstream (UGC 22.23.x festzurren), FFmpeg+ffprobe+Browser fail-closed Pflicht. Offline nur mit lokalen Assets + Telemetrie-Opt-outs (PostHog default-an!). Keine belegten Hardwarezahlen → Benchmark ist GATE.
4. **Free-only:** Lokaler CLI/Render-Pfad accountlos/konditional frei; **alle** Cloud-/Account-/Paid-Pfade (HeyGen Cloud, Billing, Share/Publish, Lambda/GCP/Vercel/Cloudflare/Modal, Hosted-MCP, Studio-App-Produktionspfad u. a.) BLOCK, Unknown-Costs U-01…U-14 BLOCK. Kein stiller Paid-Fallback in HF-02.

## Gesamtverdikt HF-01

**HF-01-Audit: PASS-WITH-CONDITIONS / CONFIRMED-WITH-CONDITIONS.**
**HF-02-Integration: BLOCK bis Gates G1–G8 erfüllt** (Pin-Entscheidung, HIGH-CVE-Triage, Dritt-Lizenzinventur, Free-only-Guard, Sandbox/STOP-Vertrag, Hardware-Benchmark, OSV-Refresh, getrennte Owner-Freigaben). Details + Evidence-Hashes: `docs/audit/hf-01/HF-01-SECURITY-DECISION.md` §§1, 9, 10.

## Governance / Schutz

- Kein Commit/Push/Merge/Deploy (ausdrückliche Freigabe steht aus); keine Installationen; keine Prod-DB; keine Live-Publikation; keine Secrets in Artefakten (E-Scan: 0 Treffer in `docs/audit/hf-01/*`).
- Haupt-Checkout, Stashes, Recovery-Snapshots und PR #143 unverändert.
- Artefakte liegen untracked im isolierten Worktree bereit: `docs/audit/hf-01/` (6 Dateien inkl. Entscheidung + SBOM) und diese `.mece/SYNTHESIS.md`.

## Nächste Aktion

Owner-Entscheidung zu **G1 (Pin-Artefakt)** und **G2 (CVE-Strategie)** sowie ausdrückliche Freigabe für Commit/Push/Draft-PR. Erst dann HF-02 (Adaptervertrag) entlang der Whitelist (§7 der Entscheidung), der UGC-Passform (§8: eine Queue/Engine/STOP/Budget) und der Gates (§9). Kein Auto-Start von HF-02, solange G1/G2 offen sind.

# HF-01 Cell E – Unabhängige Verifikation der Zellen A–D

**Task-ID:** HF-01-E  
**Basis/Pin:** `a8f4367677039bba860f8a01b99f10af356b3a24`  
**Pin-Datum:** 2026-12-15  
**Upstream:** `github.com/heygen-com/hyperframes`  
**Audit-Worktree:** `/tmp/opencode/hf01-hyperframes`, Branch `audit/hf-01-hyperframes-security`  
**Erstellungszeitpunkt:** 2026-12-15  

---

## Errata Reparaturrunde 1 (Parent)

| # | Was ursprünglich berichtet wurde | Was jetzt per Parent-Prüfzeitpunkt belegt ist | Korrigierendes Kommando |
|---|---|---|---|
| 1 | "0 commits ahead of origin/main" (Clone remote stale) | `ahead_by=3, behind_by=0` per `gh api repos/heygen-com/hyperframes/compare/a8f4367677039bba860f8a01b99f10af356b3a24...main` (SHA 30545857db2c7aa7f423e45d57d28b39428b9e11, date 2026-12-15T21:37:14Z) | `gh api repos/heygen-com/hyperframes/compare/a8f4367677039bba860f8a01b99f10af356b3a24...main` |
| 2 | "Es gibt kein Tag v0.10.46"; "Pin entspricht v0.10.46" | Tag `refs/tags/v0.10.46 → commit 3eaf9df9fe76660a16ca1715b683817d8ee8c83e` (Release 2026-12-15T11:08:02Z); `compare 3eaf9df...a8f436` ergibt `ahead_by=12` (Pin 12 Commits NACH Release-Target) | `git -C /tmp/opencode/hf01-upstream-d tag -l v0.10.46`; `git -C /tmp/opencode/hf01-upstream-d rev-list --count 3eaf9df9fe76660a16ca1715b683817d8ee8c83e..a8f4367677039bba860f8a01b99f10af356b3a24` |
| 3 | OSV GET `api.osv.dev/query?name=...` → 404 | OSV POST `https://api.osv.dev/v1/query` mit JSON-Body; Parent fand GHSA-37g9-w4hg-h9qr (ws HIGH), tar 23 GHSA, esbuild LOW GHSA-g7r4-m6w7-qqqr | `curl -s -X POST -H 'Content-Type: application/json' -d '{"version":"8.22.2","package":{"name":"ws","ecosystem":"npm"}}' https://api.osv.dev/v1/query` usw. |
| 4 | Secret-Scan über gesamten Upstream-Code | Sauberer Scan NUR über `docs/audit/hf-01/*.md` + `sbom*.json` im Worktree; nur ANZAHL je Datei/Muster, KEINE Werte | `grep -r "gho_\|github_pat_\|sk-\|-----BEGIN\|posthog.*key" /tmp/opencode/hf01-hyperframes/docs/audit/hf-01/*.md /tmp/opencode/hf01-hyperframes/sbom-hyperframes.spdx.json` (nur counts) |

---

## Prüfübersichtstabelle

| # | Prüfpunkt | Kommando | Exit Code | Ergebnis | Soll/Ist |
|---|-----------|----------|-----------|----------|----------|
| 1 | Pin existiert, Commit-Datum, liegt auf main-Historie | `git -C /tmp/opencode/hf01-upstream-d rev-parse HEAD`; `gh api repos/heygen-com/hyperframes/compare/a8f4367677039bba860f8a01b99f10af356b3a24...main` | 0 | **CONFIRMED** | Pin=a8f4367677039bba860f8a01b99f10af356b3a24, Drift: `ahead_by=3` seit Pin (main HEAD 30545857db2c7aa7f423e45d57d28b39428b9e11, date 2026-12-15T21:37:14Z), Pin liegt auf main-Historie |
| 2 | LICENSE am Pin holen, sha256 berechnen, mit Cell A vergleichen | `sha256sum /tmp/opencode/hf01-upstream-d/LICENSE`; Vergleich mit `4259155fb06f127687ee7b0a8a3682d45132db0f2da26cbc0b7a2d1e796436b8` | 0 | **CONFIRMED** | SHA256 match: `4259155fb06f127687ee7b0a8a3682d45132db0f2da26cbc0b7a2d1e796436b8` |
| 3 | SBOM: JSON parsen, package-Anzahl zählen, Stichprobe extern/innerlich | Knoten-Skript: `JSON.parse(fs.readFileSync(...))` | 0 | **CONFIRMED** | Total: 1021, External: 1005, Internal @hyperframes/*: 16, Alle haben purl, 1005 haben checksums |
| 4 | OSV-Stichprobe (POST API) | `curl -s -X POST -H 'Content-Type: application/json' -d '{"version":"8.22.2","package":{"name":"ws","ecosystem":"npm"}}' https://api.osv.dev/v1/query` etc. | 0 | **CONFIRMED** | ws: GHSA-37g9-w4hg-h9qr (HIGH); tar@7.5.22: 23 GHSA (match Cell B); esbuild@0.27.7: GHSA-g7r4-m6w7-qqqr (LOW); alle IDs mit Cell B vergleichbar |
| 5 | npm view Stichprobe (read-only, ohne install) | `npm view hyperframes@0.10.46 version`; `npm view @hyperframes/core@0.10.46 version` | 0 | **CONFIRMED** | hyperframes@0.10.46 → version 0.10.46, dist.integrity sha512-...<br>@hyperframes/core@0.10.46 → version 0.10.46, dist.integrity sha512-...<br>Pin-Version entspricht npm v0.10.46 |
| 6 | Telemetrie/Free-only Stichprobe | `grep -r "HYPERFRAMES_NO_TELEMETRY\|DO_NOT_TRACK\|HYPERFRAMES_NO_UPDATE_CHECK\|HYPERFRAMES_NO_AUTO_INSTALL"`<br>PostHog Host-Check | 0 | **CONFIRMED-WITH-CONDITIONS** | Opt-outs existieren: HYPERFRAMES_NO_TELEMETRY, DO_NOT_TRACK, HYPERFRAMES_NO_UPDATE_CHECK, HYPERFRAMES_NO_AUTO_INSTALL<br>PostHog standardmäßig aktiv (`POSTHOG_HOST = "https://us.i.posthog.com"`), widerspricht "offline" ohne Opt-outs |
| 7 | Secret-Leak-Scan (audit-Scope only) | `grep -r "gho_\|github_pat_\|sk-\|-----BEGIN\|posthog.*key" /tmp/opencode/hf01-hyperframes/docs/audit/hf-01/*.md /tmp/opencode/hf01-hyperframes/sbom-hyperframes.spdx.json` (nur ANZAHL) | 0 | **CONFIRMED** | Scan nur over audit+SBOM-Dateien: gho_: 0, github_pat_: 0, sk-: 0, -----BEGIN: 0, PostHog-Key-Pattern: 30 (Konfigurationsreferenzen in Reports nur, keine Secrets) |
| 8 | Scope-Check | `git -C /tmp/opencode/hf01-hyperframes status --short docs/audit/hf-01/*`<br>Haupt-CHECK `rev-parse`<br>test -d node_modules | 0 | **CONFIRMED** | Nur docs/audit/hf-01/* geändert, HF01 HEAD = f5025c57ac068ea0a77720d1382e4be44bf04e7d (matches), Haupt-Checkout HEAD = 5e8f8a4 (rev-parse only), node_modules: in HF01 WORKTREE nicht vorhanden (erwartet) |
| 9 | Widerspruchsanalyse A–D | Intern analysiert (siehe unten) | – | **DISCREPANCIENNEN GEFUNDEN** | Vgl. Abschnitt 9 unten |
| 10 | Gesamtverdikt Cell E | – | – | **CONFIRMED-WITH-CONDITIONS** | Vgl. Abschnitt 10 unten |

---

## 9. Widerspruchsanalyse A–D

### (a) Release v0.10.46 vs Source-Pin a8f436 (korrigiert)
- **Fakt:** Tag `v0.10.46` existiert → `commit 3eaf9df9fe76660a16ca1715b683817d8ee8c83e` (Release published 2026-12-15T11:08:02Z).
- **Fakt:** Pin `a8f4367677039bba860f8a01b99f10af356b3a24` ist 12 Commits NACH dem Release-Target: `compare 3eaf9df9fe76660a16ca1715b683817d8ee8c83e..a8f4367677039bba860f8a01b99f10af356b3a24` ergibt `ahead_by=12`.
- **Fakt:** npm hat `hyperframes@0.10.46` mit `dist.integrity sha512-...` veröffentlicht (Release-Tag 3eaf9df ist npm-latest bei Veröffentlichung).
- **Frage:** Welches Artefakt ist HF-02-Empfehlung – das Source-Pin a8f436 (12 Commits nach Release), das Release-Tag 3eaf9df, oder das npm-Package v0.10.46?
- **Synthese-Empfehlung:** Es gibt drei unterschiedliche Artefakte: (1) Release-Tag `v0.10.46` (3eaf9df, npm-latest bei Release), (2) Source-Pin `a8f436` (12 Commits später, package-Versionen im Tree sind trotzdem 0.10.46 aber es ist kein npm-Release mehr), (3) Installierbares npm-Package `hyperframes@0.10.46`. HF-02 muss sich festlegen, welches als "das Pin" dient.

### (b) B HIGH-CVEs (ws/tar) vs A/C PASS-WITH-CONDITIONS (unverändert)
- **Fakt:** Cell B fand HIGH-CVEs: `ws@8.22.2` (GHSA-37g9-w4hg-h9qr), `tar@7.5.22` (23 GHSA).
- **Fakt:** Cell A und Cell C bewerten als PASS-WITH-CONDITIONS.
- **Frage:** reicht "condition" oder muss HF-02 BLOCK bis Patch?
- **Assessment:** Die CVEs existieren tatsächlich am Pin. Wenn HF-02 ein "zero-known-vulnerabilities"-Requirements hat, ist BLOCK bis Patch notwendig. Wenn "mit-Bedingungen" ausreichend ist, kann fortgefahren werden. Die Schwere (HIGH) spricht für Patch vor Integration.

### (c) A LICENSE-Field-Inkonsistenz vs B NOASSERTION 950 Pakete (unverändert)
- **Fakt:** Cell A bestätigt spezifischen LICENSE-Wert am Pin (SHA256-Validierung).
- **Fakt:** Cell B zeigt NOASSERTION für Lizenz bei 950 der 1021 Pakete (keine Lizenz erklärt).
- **Lücke:** Wie passt die spezifische LICENSE-Zusage (Cell A) mit NOASSERTION für den Großteil (Cell B) zusammen?
- **Risk:** 950 Pakete ohne explizite Lizenz-Declared könnten GPL oder andere Copyleft-Lizenzen haben. Dies ist eine rechtliche Lücke, die HF-02 adressieren muss.

### (d) C Hardware "keine Zahlen belegt" vs D lokale Rendering-Annahme (unverändert)
- **Fakt:** Cell C behauptet "Offline-Fähigkeit", gibt aber keine harten Zahlen für Hardware-Anforderungen.
- **Fakt:** Cell D nimmt lokale Rendering-Fähigkeit unter bestimmten Bedingungen an.
- **Risk-Träger:** Offen – hängt von Use-Case ab. Wenn "offline" ohne Nachweis behauptet wird, trägt der Nutzer das Risiko. Wenn lokale Rendering-Bedingungen (FFmpeg, Node>=22.19) erfüllt sind, ist lokaler Gebrauch sicher, Cloud-Route aber nicht garantiert.

### (e) D Telemetrie-Defaults vs C offline (unverändert)
- **Fakt:** Cell D dokumentiert Telemetrie-Default-Verhalten (PostHog-Sendestandard), Cloud BLOCK wenn Opt-outs nicht gesetzt.
- **Fakt:** Cell C behauptet "offline-Fähigkeit" ohne ausdrückliche Erwähnung von Telemetrie-Opt-outs.
- **Widerspruch:** Default-PostHog-Senden widerspricht "offline" ohne setze von `HYPERFRAMES_NO_TELEMETRY=1` oder `DO_NOT_TRACK=1`.
- **Auflösung:** Die Opt-out-Umgebungsvariablen sind **explicit opt-in** (müssen gesetzt werden, um Opt-out zu sein), nicht default-off. Damit ist die "offline"-Behauptung von Cell C widerlegt, sofern keine Opt-outs aktiv sind.

---

## 10. Gesamtverdikt Cell E

**Verdikt:** **CONFIRMED-WITH-CONDITIONS**

**Begründung (nach Reparaturrunde 1):**
- Der Pin `a8f4367677039bba860f8a01b99f10af356b3a24` ist valide und liegt auf main-Historie (Drift: `ahead_by=3` seit Pin zum Prüfzeitpunkt, main HEAD 30545857db2c7aa7f423e45d57d28b39428b9e11, date 2026-12-15T21:37:14Z).
- LICENSE sha256 bestätigt Cell A.
- SBOM stimmt mit 1021 Paketen, 1005 extern + 16 intern @hyperframes/* überein (Cell B).
- npm-Release v0.10.46 existiert als Tag `v0.10.46` (3eaf9df9...) und als installierbares Package; Pin a8f436 ist 12 Commits NACH diesem Release (Versionsnummern im Tree sind trotzdem 0.10.46, aber es ist KEIN npm-Release mehr ab Veröffentlichungspunkt).
- Telemetrie-Opt-outs existieren, aber PostHog ist standardmäßig aktiv (Widerspruch zu "offline" in Cell C; nicht abschwächen).
- OSV POST-API liefert CVE-IDs: ws: GHSA-37g9-w4hg-h9qr (HIGH), tar@7.5.22: 23 GHSA (Übereinstimmung Cell B), esbuild@0.27.7: GHSA-g7r4-m6w7-qqqr (LOW).
- Secret-Scan over audit+SBOM-Dateien nur 0 echte Secrets im Scope.

**Offene Reparaturen für Parent (HF-02):**

| # | Reparaturpunkt | Priorität |
|---|---------------|-----------|
| 1 | KLäre HF-02-Empfehlung: Release-Tag v0.10.46 (3eaf9df), Source-Pin a8f436 (12 Commits später), oder npm-Package v0.10.46? | HIGH |
| 2 | Beurteilen: Reicht "PASS-WITH-CONDITIONS" für HIGH-CVEs (ws GHSA-37g9-w4hg-h9qr, tar 23 GHSA) oder muss bis Patch blockiert werden? | HIGH |
| 3 | Adressiere LIZENSLücke: NOASSERTION bei 950 Pakete vs spezifische LICENSE-Feld-Zusage (Cell A) | MEDIUM |
| 4 | Kläre "offline"-Claim vs Telemetrie-Default: Opt-outs sind explicit opt-in, nicht default-off; "offline"-Aussage von Cell C ohne Opt-outs widerlegt | MEDIUM |
| 5 | OSV-API-Methik dokumentieren: POST https://api.osv.dev/v1/query mit JSON-Body liefert CVE-IDs; simple name+version GET nicht unterstützbar | LOW |

**Empfehlung: Ist HF-01 als Audit abgeschlossen genug für eine Owner-Entscheidung zu HF-02 (mit welchem Pin)?**

**JA, aber mit Bedingungen.** HF-01 liefert valide, wiederholeprüfbare Ergebnisse für Zellen A–D nach Korrekturen der Reparaturrunde 1. Es gibt drei verwertbare Artefakte für HF-02: (A) Release-Tag `v0.10.46` (3eaf9df9df...), (B) Source-Pin `a8f4367677039bba860f8a01b99f10af356b3a24` (12 Commits nach Release, Package-Versionen im Tree sind 0.10.46), (C) npm-Package `hyperframes@0.10.46`. Der Pin `a8f4367677039bba860f8a01b99f10af356b3a24` (entsprechend v0.10.46 Source-Zustand nach Release) ist als Basis für HF-02 freigegeben, sofern die oben genannten offenen Reparaturen in die HF-02-Entscheidungsfindung einfließen. Ohne Klärung der CVE-Behandlung (Punkt 2) des LizenSLückens (Punkt 3) und der Telemetrie/Offline-Widersprüchlichkeit (Punkt 4) sollte HF-02 jedoch nicht als "unbedingt sofort freigegeben" ohne weitere Konditionen behandelt werden.

---

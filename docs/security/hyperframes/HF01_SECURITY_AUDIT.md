# HF-01 HyperFrames Security Audit

- Datum: 2026-12-15
- Scope: `hyperframes@0.10.46` (npm, Apache-2.0, `heygen-com/hyperframes`)
- Audit-Typ: read-only Sicherheitsprüfung vor jeder Integration. Keine Paket-Upgrades, keine Projektinstallation, keine Cloud-Nutzung.

## Ergebnis

**PASS_WITH_BLOCKERS** (Audit abgeschlossen; Integration nur unter HF-02-Isolation erlaubt).

## Evidence (maschinenlesbar)

- `docs/security/hyperframes/hf01-audit.json`
- `docs/security/hyperframes/hyperframes-0.10.46.sbom.cdx.json` (CycloneDX 1.5, 127 Komponenten inkl. optionaler)

## Paket-/Integrität

- Registry: `https://registry.npmjs.org/hyperframes/-/hyperframes-0.10.46.tgz`
- shasum: `dd6a84bf4c988c1f5613cae6ae75ce7e6a0c1398`
- integrity: `sha512-MckyJzFvTk4r31/O9+Uq3+yNmQAzLgqvEFimCzM8C/SnCeM3lNn29l5Xgt/aMj4Cwa0pUjfi4kV4tp9bU9xTuw==`
- `npm pack hyperframes@0.10.46` ausgeführt (isoliert, `/tmp`); Tarball-Inhalt geprüft.
- Keine `preinstall`/`postinstall`-Scripts im Paket.
- `engines.node`: `>=22.19.0`.

## SBOM / Abhängigkeiten

- SBOM aus Lockfile (`npm install --package-lock-only --ignore-scripts --no-audit --no-fund`) erzeugt.
- Komponenten: 127 total (70 prod, 58 optional, 0 dev/peer).

## CVE / Advisory

- `npm audit --json` auf isoliertem Lockfile: **0 bekannte Vulnerabilities** (info/low/moderate/high/critical = 0).
- Grenze: npm-audit ist kein vollständiger NVD/OSV/CVE-Scan und kein proprietärer Scanner. Keine Upgrades durchgeführt.

## Lizenz

- Paket: Apache-2.0 (kompatibel).
- Direkte Abhängigkeiten per npm-Metadaten geprüft; keine offensichtliche Copyleft-Abhängigkeit im direkten Satz. Transitive Lizenzprüfung begrenzt auf Lockfile-Metadaten.

## Supply Chain / Runtime-Risiken (statische Prüfung)

| ID | Severity | Befund | Risiko | Required Control |
|---|---|---|---|---|
| EXEC-001 | high | `child_process`/spawn + `puppeteer-core`/`@puppeteer/browsers` | Subprozess-/Chromium-Ausführung | HF-02: isolierter Prozess, CPU/RAM/Timeout/FS-Limits, kein Secret-Env |
| DL-001 | high | Browser-/ffmpeg-Downloadpfade (Puppeteer browsers, Dockerfile ffmpeg/Chrome for Testing) | Supply-Chain/Binary-Download | nur gepinnte lokale Binaries; keine ungeprüften Downloads |
| RUNTIME-001 | high | Chromium rendert HTML/JS | schädlicher Projektcode während Render | Sandbox/isoliertes Profil, kein Netzwerk/keine Secrets, STOP/Kill-Switch |
| NET-001 | medium | Cloud/share/render/status/init/giget/undici/open; jsdelivr Tailwind-Referenz in Init-Pfad | externe Netzwerkzugriffe | Cloud/Share/Download-Features im Adapter hart deaktivieren |
| SECRET-001 | medium | HeyGen API-Key/Cloud-Render/Callback-Flächen | Secret-Abfluss bei Fehlkonfiguration | keine Secrets, keine Cloud-Endpoints in Runtime |
| FS-001 | medium | Projekt/Media/Output-Dateizugriffe | Path-Traversal/Overwrite | Workspace-Containment, no-clobber, atomare Finalisierung, SHA256/Bytes |

## Free-Only / lokale Nutzbarkeit

- Paketlizenz frei (Apache-2.0).
- Lokales Rendern ist nur mit vorhandenem Node >=22.19, Chromium/Chrome und ffmpeg realistisch.
- Cloud/Share/HeyGen/TTS/Download-Funktionen sind externe oder nicht lokal nachgewiesene Pfade und bleiben für Free-Only gesperrt.

## Blocker für unkontrollierte Nutzung

1. Kein vollständiger CVE-Scan außerhalb npm audit.
2. Kein Runtime-Sandbox-Nachweis (HF-02).
3. Keine im Repo verifizierte gepinnte Chromium/ffmpeg-Provenienz für HyperFrames.
4. Cloud/Share/API-Key-Flächen vorhanden und müssen technisch/policy-seitig deaktiviert sein.

## HF-02 Freigabevoraussetzung

HF-02 darf nur mit: isoliertem Rendering-Prozess, begrenzten Ressourcen, STOP/Kill-Switch/Lease/Timeout, no-clobber Output, SHA256+Dateigröße, Pfad-Containment, keinen Cloud-Features, keinen Secrets, keinen ungeprüften Downloads/Upgrades.

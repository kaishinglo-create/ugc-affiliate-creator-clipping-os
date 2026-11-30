# K.8 — Gesamtabnahme und Betriebshandbuch (2026-11-30)

Branch `main` (uncommittete Änderungen), Basis `a159c83` · Freeze
`1950ec57084bc4573e89c09930145b4ce618fc5001fd9e1337f404783c2f6fc7`
(305 Dateien, `docs/testing/evidence/phase-k/source-freeze-k5-final.json`).

Dieses Dokument ist die lokale Gesamtabnahme der Phase K. Es behauptet
**keine** Produktionsfreigabe. Externe Live-Integrationen bleiben ohne echte
Zugangsdaten `EXTERNAL_BLOCKED`.

Statuslabels: `LOCAL_IMPLEMENTED`, `LOCAL_VERIFIED`, `GITHUB_INTEGRATED`,
`EXTERNAL_LIVE_VERIFIED`, `EXTERNAL_BLOCKED`, `HARDWARE_BLOCKED`,
`APPROVAL_PENDING`.

## 1. Abnahmematrix

| Paket | Status | Nachweis |
|---|---|---|
| K.1 | `LOCAL_VERIFIED` | `PHASE_K1_ACCEPTANCE.md` |
| K.2 | `LOCAL_VERIFIED` (PRs #81–102 gemergt, #100 offen) | `PHASE_K2_ACCEPTANCE.md` |
| K.3 | `LOCAL_VERIFIED` | `PHASE_K3_ACCEPTANCE.md` |
| K.4 | `LOCAL_VERIFIED` | `PHASE_K4_ACCEPTANCE.md` |
| K.5 | `LOCAL_VERIFIED` | `PHASE_K5_ACCEPTANCE.md` |
| K.6 | `LOCAL_VERIFIED` | `PHASE_K6_ACCEPTANCE.md` |
| K.7 | `LOCAL_VERIFIED` | `PHASE_K7_ACCEPTANCE.md` |
| K.8 | `LOCAL_VERIFIED` | dieses Dokument + `docs/operations/RUNBOOK.md` |

## 2. Quality Gates auf dem eingefrorenen Stand

| Gate | Ergebnis |
|---|---|
| Typecheck | PASS |
| ESLint | PASS |
| Build | PASS |
| Vollständige Suite | **446/446 in 117 Dateien**, Exit 0 |
| `qa:full` #1 | `qa-full-2026-11-30T16-12-51-788Z-65374`: 446/446, Exit 0, Watchdog aus, 851 s |
| `qa:full` #2 | `qa-full-2026-11-30T16-27-27-064Z-68504`: 446/446, Exit 0, Watchdog aus, 924 s |
| Playwright | **9/9**, Exit 0 |
| MECE-Browser | **30/30**, Exit 0 |
| Frontend | **23/23**, Exit 0 |
| Medienregression | PASS (Exit 0) |
| RLS-Audit | PASS (55 Tabellen, 0 Issues, Rolle `ugc_os_app`) |
| Secret-/Paid-Provider-Scan | PASS (567 Dateien, 3 Werte, 0 Findings) |
| K.5-Soak/Last/Restore | PASS (drill-lokal; operationales RPO/RTO `NOT_MEASURED`) |

## 3. CI

- Ausgangs-`main` war `a159c83bf8d772ce391ffeb4bf2185f6807fd859`, CI-Lauf
  `46315169349` SUCCESS.
- Der eingefrorene Stand wurde anschließend über PR #103 integriert:
  PR-Head `82955e69435bb05029c0e8105f5e56b591603c94`, Checks `check`
  (`46530264283`) und `monitoring` (`46530264235`) SUCCESS, Merge-Commit
  `84728dd4d0cb8188539268521eb1dee54d12ed83`, Post-Merge-CI `46531114625`
  SUCCESS. `origin/main` steht auf dem Merge-Commit.
- PR #100 (opt-in cgroup-Profil) wurde nach verifiziertem main als
  `superseded` geschlossen, nicht gemergt; sein Inhalt ist vollständig im
  Integrationsstand enthalten (zusätzlich Re-Fence-Prüfung, 3 statt 2 Tests).
  Nachweis: `docs/testing/evidence/phase-k/pr100-byte-compare.json`.

## 4. Offene Blocker

| Blocker | Status |
|---|---|
| Echte YouTube-/TikTok-/Instagram-OAuth-Zugänge | `EXTERNAL_BLOCKED` |
| Live-API-Anything-Provider | `EXTERNAL_BLOCKED` |
| Ollama-Cloud-Quoten und -Kosten | `NOT_MEASURED` |
| Deployment-/Hosting-Zugänge | `EXTERNAL_BLOCKED` |
| PR #100 cgroup-Profil | `CLOSED` (`superseded` durch PR #103) |
| Produktiver Controller-Start | `APPROVAL_PENDING` |
| GitHub-Branch-Schutz für `main` | nicht konfiguriert (API 404); kein Push ohne Freigabe |
| 24/7-Dauerbetrieb, realer Betriebsdaten-Restore | `NOT_MEASURED` |
| Wake-on-LAN, Firmware-Power-Loss-Schutz, garantierte Uptime | `HARDWARE_BLOCKED` |

## 5. Betriebshandbuch

`docs/operations/RUNBOOK.md` enthält reproduzierbar:

- Voraussetzungen und Pflicht-Env,
- Start/Stop/Status/Doctor der Dienste,
- Migrations- und RLS-Prüfung,
- verschlüsselte Backups, Verifikation und zwei Restore-Drills,
- vollständige QA-, Browser- und Sicherheits-Gates,
- Last-/Soak-Kommandos,
- Owner-only Workspace-Löschung,
- Fehlerbehebung und Governance-Grenzen.

## 6. Governance-Endzustand

- `docs/completion/controller/STOP` ist **aktiv**.
- Controller und Supervisor sind **gestoppt**.
- Kein Deployment, kein Publishing, kein Push/PR/Merge, keine
  kostenpflichtigen Dienste.
- Alle Änderungen bleiben uncommittet.
- Externe Live-Verifikation ist nicht erfolgt und wird nicht behauptet.

## 7. Status

**PHASE_K_GITHUB_INTEGRATION_COMPLETE / GITHUB_INTEGRATED = true** — K.1–K.8
sind lokal implementiert und verifiziert und über PR #103 mit grüner PR-CI
und grüner Post-Merge-CI in `main` integriert. Produktivfreigabe, externe
Live-Verifikation und 24/7-Betrieb bleiben offen; STOP bleibt aktiv.

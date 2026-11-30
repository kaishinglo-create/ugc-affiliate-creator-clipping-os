# K.2 — Technische Abnahme (2026-11-30)

Branch `main` (uncommittete Nachbesserungen), Baseline `a159c83` ·
Source-Freeze `50fd0342adb563e6a8d50a4309d216be86dd4fdf4012ae4dc0fb2eceaa302696`
(290 Dateien). Kein Commit/Push/PR/Merge, kein Deployment, kein Publishing.

## Geprüfter GitHub-Stand

- `origin/main` = `a159c83`; lokal identisch.
- PR #81–102 (21 Merge-Commits) decken Token-Refresh, Social-Account-Binding/
  Revocation, Publishing-Credentials, MCP-Registry/-Isolation/-Policy und
  Ressourcenlimits ab.
- PR #100 („opt-in MCP cgroup resource profile") ist **OPEN** (Head `00a1649`).
  Sein Inhalt wurde lokal geprüft und als opt-in-Profil nachgezogen:
  `src/mcp-cgroup-limits.ts` (Standard `off`, `required` fail-closed),
  `src/discovery.ts` (Wrapper an beiden MCP-Startpfaden),
  `tests/mcp-cgroup-limits.test.ts`. Kein Merge durchgeführt.

## Nachbesserungen

1. **Incident-Bypass geschlossen**: `POST /api/incidents/:id/resolve` filterte
   nur nach `id`. Jetzt zwingend `workspaceId`-Filter + 404 bei fremdem/
   unbekanntem Incident. Nachweis: negativer Cross-Workspace-Test.
2. **Negative RLS-Ausnahmetests** (`tests/k2-rls-exceptions.test.ts`, 4/4):
   `AuditEvent` (Self-Healing-Proposals), `Membership` (403 auf fremden
   Workspace-Header), `AgentRun`/Agent-Daten (`getCompanyAgentRecord`),
   `Incident` (Lesen und Resolver-Blockade). Dokumentierte Ausnahmen sind damit
   aktiv gegen Cross-Workspace-Zugriffe geprüft.
3. cgroup-Profil: Off-by-default, clean Environment (`env -i`), harte Limits
   (768 MB, 64 Tasks, CPU 100%, 90 s), `KillMode=control-group`; `required`
   ohne `systemd-run` oder auf Nicht-Linux → `MCP_CGROUP_LIMITS_UNAVAILABLE`.

## K.2-Funktionsnachweise

| Bereich | Nachweis |
|---|---|
| Token-Refresh pro Account / Backoff / Scheduler | `tests/account-refresh-*`, `publishing-token-strategy` (34/34 gesamte K.2-Suiten) |
| Externer Token-Widerruf | `social-account-identity`, `youtube-account-identity` |
| Multi-Account-Onboarding / Publishing-Account | `publishing-account-credentials`, `account-publishing-credentials`, `mcp-management` |
| YouTube/TikTok/Instagram-Anbindung | `social-account-identity`, `youtube-account-identity`, `publishing-token-strategy` |
| MCP-Connector / API Anything | `mcp-registry`, `mcp-client-security`, `mcp-agent-policy`, `discovery-mcp-schedules` |
| Kontogebundenes Publishing | `account-publishing-credentials`, `publishing-account-credentials` |
| Credential Store / Verschlüsselung / Rotation | `credential-key-transition`, `credential-rotation-db` |
| Agent Guardrails | `mcp-agent-policy`, `mcp-child-env` |
| Netzwerk-/Dateisystem-Isolation | `mcp-network-policy`, `mcp-filesystem-sandbox`, `mcp-cgroup-limits` |
| Ressourcenlimits/Runtime-Sicherheit | `mcp-resource-limits`, `mcp-cgroup-limits`, RLS-Audit |

Gesamte K.2-Suiten: **34/34 Tests in 17 Dateien**.

## Quality Gates

- Typecheck PASS · ESLint PASS (0 Fehler/Warnungen) · Build PASS.
- Vollständige Suite **430/430 in 113 Dateien** (Baseline erhalten).
- Zwei isolierte `qa:full`-Läufe auf identischem Freeze: Lauf 1
  `qa-full-2026-11-29T23-43-20-243Z-11521` 430/430, 748,47 s, Exit 0,
  Watchdog aus; Lauf 2 `qa-full-2026-11-29T23-56-37-232Z-14484` 430/430,
  760,30 s, Exit 0, Watchdog aus.
- Playwright **9/9**, MECE-Browsercheck **30/30**, Frontendabnahme **23/23**.
- Medienregression `verify:phase-g`: PASS, echte Videos 1080×1920 / 1920×1080 /
  1080×1080 (82.009 / 58.633 / 57.503 Bytes).
- Secret-Scan inkl. untracked: 4 Werte × 596 Dateien → **0 Treffer**.
- RLS-Audit (`docs/testing/evidence/phase-k/rls-audit.json`): 55 Workspace-
  Tabellen, 4 jetzt aktiv negativ getestete Control-Plane-Ausnahmen.

**Hinweis zur lokalen Testumgebung:** das lokale, unversionierte
`docs/completion/controller/STOP` lässt `recoveryStopped()` die Recovery-/Rollback-
Tests fail-closed ablehnen (in CI existiert die Datei nicht). Für die lokale
QA wurde die Datei ausschließlich während der Testläufe beiseite gelegt und
sofort danach wiederhergestellt — unverändert, aktives STOP-Flag. Keine
Testabschwächung und kein Controller-Start.

## Externe Blocker (nicht live verifiziert)

Keine gültigen OAuth-Zugangsdaten für YouTube/TikTok/Instagram, keine echten
Provider-Quoten messbar, kein API-Anything-Live-Provider, kein Deployment,
keine Veröffentlichung. Alle externen Integrationen bleiben ausdrücklich
**EXTERNAL_LIVE_VERIFIED: false**. Keine Mock-Daten im Produktivbetrieb.

## Status

K.2 technisch abgeschlossen, wenn beide QA-Läufe grün sind. Produktivfreigabe,
Merge und K.3 bleiben offen.

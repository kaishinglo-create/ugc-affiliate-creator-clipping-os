# K.6 — Security, Datenschutz, Governance (2026-11-30)

Branch `main` (uncommittete Änderungen), Basis `a159c83` · Freeze
`1950ec57084bc4573e89c09930145b4ce618fc5001fd9e1337f404783c2f6fc7`
(305 Dateien).

Bedrohungsmodell und Maßnahmen: `docs/security/THREAT_MODEL.md`.
Sicherheitsnachweise mit Lauf-IDs: `docs/security/SECURITY_EVIDENCE.md`.

Statuslabels: `LOCAL_IMPLEMENTED`, `LOCAL_VERIFIED`, `EXTERNAL_BLOCKED`,
`APPROVAL_PENDING`.

## 1. Neu implementiert: Owner-only Workspace-Löschung

`src/workspace-erasure.ts` + `POST /api/privacy/workspace-erasure`:

- Nur `OWNER` (Admins und Mitglieder erhalten 403 `INSUFFICIENT_ROLE`).
- Zusätzlich zur Session ist `X-Workspace-Id` und eine echte Mitgliedschaft
  nötig; fremde Workspaces liefern 403 `NOT_A_WORKSPACE_MEMBER`.
- Zwei Bestätigungen: `confirm: true` **und** exakter Workspace-Slug
  (`CONFIRM_REQUIRED`, `CONFIRMATION_MISMATCH`).
- Löscht in einer Transaktion `AgentRun` und `AuditEvent` explizit (diese
  Tabellen haben bewusst keine FK-Cascade zum Workspace), danach den
  `Workspace` selbst; alle übrigen workspace-scoped Tabellen kaskadieren.
- Entfernt anschließend `ugc-media/<workspaceId>/`. Dateien außerhalb dieses
  Verzeichnisses werden nur gelöscht, wenn der Pfad eindeutig als
  `ugc-media/<workspaceId>/<name>` erkennbar ist; sonst werden sie gezählt
  (`filesOutsideRoot`), nicht blind gelöscht.
- Schreibt ein globales Audit-Receipt (`workspaceId = null`,
  `workspace_erasure_completed`) mit IDs, Zählern und ohne Dateipfade. Bei
  fehlgeschlagener Medienlöschung lautet der Typ
  `workspace_erasure_media_failed` und die Route antwortet 500.
- Es wird **keine** GDPR-/Rechtskonformität behauptet
  (`legalComplianceClaimed: false`).

Test `tests/k6-workspace-erasure.test.ts` **4/4**:

1. fehlende/falsche Bestätigung löscht nichts,
2. Admin und Nicht-Mitglied werden abgewiesen,
3. vollständige Löschung inkl. nicht-kaskadierender Tabellen, Medien,
   unverändertem Fremd-Workspace und pfadfreiem Receipt,
4. unbekannter Workspace → 404.

## 2. Geprüfte bestehende Kontrollen

| Bereich | Kontrolle | Nachweis |
|---|---|---|
| Auth | Session-JWT + Membership, fail-closed ohne Secret | `tests/workspace-isolation.test.ts`, `tests/security.test.ts`, `tests/security-failclosed.test.ts` |
| RLS | 55 workspace-scoped Tabellen, FORCE RLS + Policy; 4 dokumentierte Control-Plane-Ausnahmen | `scripts/k1-rls-audit.mjs` → `rls-audit.json` |
| Secrets | kein `.env` im Repo, keine Secret-Werte in 562 gescannten Dateien, keine Paid-Provider-SDKs/-Endpunkte | `scripts/security-evidence.mjs` |
| Medien | Pfad-Containment, MIME-/Größenlimits, SSRF-Pinning bei Downloads | `tests/media-api.test.ts`, `tests/media-download*.test.ts` |
| Fehler | generische 5xx, Redaction in Logs/Antworten | `tests/media-error-redaction.test.ts` |
| KI | Tagesbudget atomar, kein stiller Fallback | `tests/ai-gateway.test.ts`, `tests/k7-free-only.test.ts` |
| Autonomie | Kill-Switch, Freigaben, Sandbox, Audit | `tests/k4-governance.test.ts` |

RLS-Audit-Ergebnis (nicht-privilegierte Rolle `ugc_os_app`, kein Superuser,
kein `BYPASSRLS`): **55 Tabellen, 0 Issues, outcome `passed`**. Die 4
Ausnahmen (`AuditEvent`, `Membership`, `AgentRun`, `Incident`) sind im Report
mit Begründung aufgeführt und durch negative Cross-Workspace-Tests abgedeckt.

Secret-/Paid-Provider-Scan: **567 Dateien, 3 Secret-Werte, 0 Findings**
(`.env` nicht getrackt, keine Paid-SDKs, keine Paid-Endpunkte im `src/`).

## 3. Datenschutz-Grenzen

Nicht abgedeckt und ausdrücklich nicht behauptet:

- Betriebs-Backups, WAL-Archive, Betriebslogs und bereits exportierte Dateien,
- externe Providerkopien (Ollama Cloud, Plattformen),
- Browser-Caches und Endgeräte,
- gesetzliche Aufbewahrungs- oder Löschfristen,
- Wiederherstellung nach einer Löschung (es gibt keinen Undo-Pfad).

## 4. Offene Restrisiken

- Kein WAF, kein mTLS, kein SIEM, kein verteiltes Rate-Limit.
- CSRF-Schutz beruht auf `SameSite=Lax` + JSON/Header-API, nicht auf
  zusätzlichen CSRF-Tokens.
- Ein-Host-Betrieb; operationales RPO/RTO bleibt `NOT_MEASURED`.
- Die lokale Umgebung kann mit einer Superuser-Rolle laufen; der
  RLS-Nachweis gilt für die nicht-privilegierte QA-Rolle `ugc_os_app`.

## 5. Quality Gates

| Gate | Ergebnis |
|---|---|
| Typecheck | PASS |
| ESLint | PASS |
| Build | PASS |
| K.6/K.7-Suiten | 9/9 PASS |
| Vollständige Suite | 446/446 in 117 Dateien (siehe K.8) |
| RLS-Audit | PASS (55 Tabellen, 0 Issues) |
| Secret-/Paid-Provider-Scan | PASS (567 Dateien, 0 Findings) |
| Zwei isolierte `qa:full`-Läufe | `qa-full-2026-11-30T16-12-51-788Z-65374` und `qa-full-2026-11-30T16-27-27-064Z-68504`, je 446/446, Exit 0 |

## 6. Status

**PHASE_K6_LOCAL_VERIFIED** — Implementierung, negative Tests, RLS-Audit,
Secret-Scan und Bedrohungsmodell liegen vor. Keine externe Live-Verifikation,
keine Rechtskonformitätsaussage, kein Commit/Push/Merge.

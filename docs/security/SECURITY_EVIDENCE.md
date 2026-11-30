# Sicherheitsnachweise — K.6/K.7

Stand: 2026-11-30 · Branch `main` mit uncommitteten Phase-K-Änderungen ·
Basis `a159c83` · Freeze
`1950ec57084bc4573e89c09930145b4ce618fc5001fd9e1337f404783c2f6fc7`
(305 Dateien).

Dieses Dokument sammelt reproduzierbare Sicherheits- und Free-only-Nachweise.
Es ist kein Zertifikat und keine Rechtskonformitätsaussage.

## 1. Gate-Übersicht

| Nachweis | Ergebnis | Evidenz |
|---|---|---|
| RLS-Audit (Rolle `ugc_os_app`, kein Superuser/BYPASSRLS) | 55 Tabellen, 0 Issues, `passed` | `docs/testing/evidence/phase-k/rls-audit.json` |
| Secret-/Paid-Provider-Scan | 567 Dateien, 3 Secret-Werte, 0 Findings | `docs/testing/evidence/phase-k/security-evidence.json` |
| K.6 Workspace-Erasure | 4/4 Tests | `tests/k6-workspace-erasure.test.ts` |
| K.7 Free-only | 5/5 Tests | `tests/k7-free-only.test.ts` |
| Auth/Isolation/Fail-closed | Suiten grün | `tests/workspace-isolation.test.ts`, `tests/security.test.ts`, `tests/security-failclosed.test.ts`, `tests/k2-rls-exceptions.test.ts` |
| Medien/SSRF/Redaction | Suiten grün | `tests/media-*.test.ts` |
| KI-Budget/Fallback | Suiten grün | `tests/ai-gateway.test.ts`, `tests/deterministic-agent-output.test.ts` |
| Isolierte `qa:full`-Läufe (nicht-privilegierte DB-Rolle) | 2× 446/446, Exit 0, Watchdog aus | `qa-full-2026-11-30T16-12-51-788Z-65374`, `qa-full-2026-11-30T16-27-27-064Z-68504` |

## 2. RLS

Der Audit liest ausschließlich `information_schema`/`pg_catalog` und schreibt
keine Daten. Ergebnis:

- Rolle: `ugc_os_app`, `superuser=false`, `bypassrls=false`
- 55 Tabellen mit `workspaceId`
- 55× `ENABLE ROW LEVEL SECURITY`, `FORCE ROW LEVEL SECURITY` und Policy
- 0 Issues

Dokumentierte Ausnahmen (kein `FORCE RLS`, durch explizite Prüfungen und
negative Tests abgesichert): `AuditEvent`, `Membership`, `AgentRun`,
`Incident`. Die Begründungen stehen im Report.

Reproduktion:

```bash
node --env-file=.env scripts/k1-rls-audit.mjs
```

## 3. Secret- und Paid-Provider-Scan

Geprüft werden getrackte und untracked Dateien (ohne `node_modules`, `.git`,
`dist`, `.env`, Evidence-Ordner). Der Scan sucht:

- die Werte von `SESSION_JWT_SECRET`, `DATABASE_URL`, `OLLAMA_API_KEY`,
  `MECE_DASHBOARD_TOKEN`, `PHASE_J_BACKUP_KEY_BASE64` in allen scanbaren
  Dateien,
- AWS-/GitHub-/Slack-/OpenAI-artige Schlüsselmuster und Private-Key-Header,
- ob `.env` getrackt ist,
- Paid-Provider-Abhängigkeiten und Paid-Endpunkte in `src/`.

Ergebnis: **0 Findings**, `.env` nicht getrackt, keine Paid-SDKs, keine
Paid-Endpunkte. Ausgegeben werden nur Zähler, niemals Secret-Werte.

Reproduktion:

```bash
node scripts/security-evidence.mjs
```

## 4. Tests

```bash
PHASE_K_RECOVERY_STOP_FILE=/tmp/opencode/k5-no-stop-global \
  node node_modules/vitest/vitest.mjs run \
  tests/k6-workspace-erasure.test.ts tests/k7-free-only.test.ts \
  tests/workspace-isolation.test.ts tests/security.test.ts \
  tests/security-failclosed.test.ts tests/k2-rls-exceptions.test.ts \
  tests/ai-gateway.test.ts tests/deterministic-agent-output.test.ts
```

Die K.6/K.7-Suiten bestehen 9/9. Die vollständige Suite besteht 446/446 in
117 Dateien; die beiden isolierten `qa:full`-Läufe werden in
`PHASE_K8_ACCEPTANCE.md` mit Lauf-IDs belegt.

## 5. Grenzen

- Keine externe Live-Verifikation (keine echten OAuth-/Provider-Zugänge).
- Kein WAF, kein SIEM, kein mTLS, kein verteiltes Rate-Limit.
- Keine Rechtskonformitätsaussage; Backups, Logs, Browser-Caches und externe
  Kopien sind von der Workspace-Löschung nicht abgedeckt.
- Operationales RPO/RTO bleibt `NOT_MEASURED` (nur drill-lokale Messungen).
- Der lokale RLS-Nachweis gilt für die nicht-privilegierte QA-Rolle; ein
  Superuser-Lauf wäre kein RLS-Nachweis.

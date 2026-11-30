# Betriebshandbuch — UGC Affiliate Creator Clipping OS

Stand: 2026-11-30 · Branch `main` mit uncommitteten Phase-K-Änderungen ·
Basis `a159c83`.

Dieses Handbuch beschreibt den **lokalen, kostenfreien** Betrieb. Es ist kein
Produktionsfreigabe-Dokument. Externe Live-Integrationen sind ohne echte
Zugangsdaten nicht verifiziert.

Statuslabels: `LOCAL_IMPLEMENTED`, `LOCAL_VERIFIED`, `GITHUB_INTEGRATED`,
`EXTERNAL_LIVE_VERIFIED`, `EXTERNAL_BLOCKED`, `HARDWARE_BLOCKED`,
`APPROVAL_PENDING`.

## 1. Voraussetzungen

- Node.js 22+, PostgreSQL 17 lokal, `psql`/`pg_dump` im `PATH`.
- `.env` mit mindestens:
  - `DATABASE_URL`
  - `SESSION_JWT_SECRET` (≥ 32 Zeichen, kein statischer Fallback)
- Optional: `APP_ENV`, `CORS_ORIGIN`, `PORT`, `TRUST_PROXY`,
  `MECE_DASHBOARD_TOKEN` (≥ 32 Zeichen, sonst 401), `OLLAMA_API_KEY`,
  `OLLAMA_MAX_DAILY_REQUESTS_PER_WORKSPACE`, `UGC_MEDIA_TMP_DIR`,
  `UGC_MEDIA_MAX_UPLOAD_BYTES`, `PHASE_K_RECOVERY_STOP_FILE`.
- Migrationen: `node node_modules/prisma/build/index.js migrate deploy`
  (oder `npm run db:migrate:deploy`).

## 2. Governance-Vorbedingungen

- `docs/completion/controller/STOP` bleibt vorhanden, solange keine
  ausdrückliche Freigabe vorliegt.
- Controller und Supervisor werden **nicht** gestartet.
- Kein Deployment, kein Publishing, kein Push/PR/Merge ohne Freigabe.
- Keine kostenpflichtigen Dienste; nur der konfigurierte freie Provider.

## 3. Start und Stopp

```bash
# Status (zeigt keine Secrets)
bash scripts/services.sh status

# Start der lokalen Dienste
bash scripts/services.sh start all

# Gezielt
bash scripts/services.sh start ugc        # App auf :3000
bash scripts/services.sh start control    # MECE-Control auf :3031
bash scripts/services.sh start browser    # Browser-Host auf :3200

# Stopp
bash scripts/services.sh stop ugc
bash scripts/services.sh stop control
bash scripts/services.sh stop browser

# Vollständiger Stopp
bash scripts/services.sh stop all
```

Vor `qa:full`, Soak- und Lasttests müssen `ugc` und `control` gestoppt sein;
der Browser-Dienst darf laufen. Der STOP-Flag bleibt aktiv. Für isolierte
Tests wird ausschließlich `PHASE_K_RECOVERY_STOP_FILE` auf eine nicht
existierende Datei gesetzt — niemals das Repository-STOP-File löschen.

### Healthchecks

```bash
curl -fsS http://127.0.0.1:3000/health
curl -fsS http://127.0.0.1:3000/ready
bash scripts/services.sh doctor
```

`/ready` prüft die Datenbank. Fehlt `DATABASE_URL`, antwortet der Dienst
fail-closed mit 503.

## 4. Datenbank und Migrationen

```bash
node node_modules/prisma/build/index.js migrate status
node node_modules/prisma/build/index.js migrate deploy
```

Die Anwendung setzt pro Workspace `app.current_workspace_id` über
`withWorkspaceTransaction`. RLS ist auf 55 workspace-scoped Tabellen aktiv
(`FORCE ROW LEVEL SECURITY`); vier Control-Plane-Tabellen sind dokumentiert
ausgenommen (`AuditEvent`, `Membership`, `AgentRun`, `Incident`).

RLS-Nachweis:

```bash
node --env-file=.env scripts/k1-rls-audit.mjs
# → docs/testing/evidence/phase-k/rls-audit.json
```

Der Nachweis ist nur mit einer nicht-privilegierten Rolle (`ugc_os_app`,
kein Superuser, kein `BYPASSRLS`) aussagekräftig. `qa:full` provisioniert
genau diese Rolle in einem temporären Cluster.

## 5. Backup, Verifikation und Restore-Drill

Voraussetzungen: `PGDATABASE`, `PGUSER`, `PHASE_J_BACKUP_KEY_BASE64`
(gleicher Schlüssel für Create/Verify/Restore), `pg_dump` im `PATH`.

```bash
# Verschlüsseltes Backup erzeugen und authentifizieren
node scripts/phase-j-backup-create.mjs /pfad/backup.ugcbak

# Backup authentifizieren (ohne Restore)
node scripts/phase-j-backup-verify.mjs /pfad/backup.ugcbak

# Restore-Drill in wegwerfbarem Docker-Container (Docker erforderlich)
PHASE_J_RESTORE_DRILL=1 node scripts/phase-j-restore-drill.mjs /pfad/backup.ugcbak
```

Der Drill verändert keine Produktionsdaten und löscht den Container wieder.
Er ist **kein** Betriebs-Restore: Provisionierung, DNS, App-Start,
Traffic-Drain und reales Datenvolumen sind nicht enthalten.

Zusätzlich steht ein migrationsbasierter Drill ohne Docker zur Verfügung:

```bash
node scripts/k5-restore-drill.mjs
# → docs/testing/evidence/phase-k/restore-drill.json
```

Er startet einen temporären PostgreSQL-Cluster, wendet alle Migrationen an,
erzeugt ein `pg_dump`, restored es, prüft Zeilen und Tabellenzahl und testet
die Persistenz nach einem abrupten Neustart. Gemessen werden nur
drill-lokale Werte; **operationales RPO/RTO bleibt `NOT_MEASURED`**.

## 6. Qualitätssicherung

```bash
# Typecheck / Lint / Build
node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json
node node_modules/eslint/bin/eslint.js .
node node_modules/typescript/bin/tsc -p tsconfig.json && \
  rm -rf dist/src/generated && cp -r src/generated dist/src/generated

# Vollständige Suite (isolierter STOP-Pfad)
PHASE_K_RECOVERY_STOP_FILE=/tmp/opencode/k5-no-stop-global \
  node node_modules/vitest/vitest.mjs run --maxWorkers=1

# Isolierte QA mit temporärem PostgreSQL und nicht-privilegierter Rolle
PHASE_K_RECOVERY_STOP_FILE=/tmp/opencode/k5-no-stop-global \
  QA_FULL_TIMEOUT_MS=2400000 \
  flock /tmp/opencode/ugc-qa-full.lock node scripts/qa-full.mjs

# Browser-/Frontend-Gates
node --env-file=.env node scripts/e2e.mjs
node --env-file=.env node scripts/phase-g-mece-browsercheck.mjs
node --env-file=.env node scripts/phase-g-frontend-acceptance.mjs
node --env-file=.env node_modules/tsx/dist/cli.mjs scripts/verify-media-runtime.ts

# Secret-/Paid-Provider-Scan
node scripts/security-evidence.mjs
```

`qa:full` verlangt gestoppte `ugc`/`control`-Dienste und schreibt Berichte
nach `/tmp/opencode/qa-full/<runId>/report.json`. Ein Lauf gilt nur als
bestanden, wenn `exitCode=0`, `outcome=passed`, alle Tests grün und der
Watchdog nicht ausgelöst wurde.

## 7. Last, Soak und Crash-Recovery

```bash
# 30-s-Lasttest (produktive Queue-Operationen)
K5_LOAD_MS=30000 node --env-file=.env \
  node_modules/tsx/dist/cli.mjs scripts/k5-load-test.ts

# 30-min-Soak
K5_SOAK_MS=1800000 \
K5_SOAK_REPORT=docs/testing/evidence/phase-k/soak-k5.json \
  node --env-file=.env node_modules/tsx/dist/cli.mjs scripts/k5-soak.ts
```

Beide Harnesses nutzen `createJob`, `claimDueJobs`, `heartbeatJob`,
`completeJob` und `recoverExpiredJobs`, erzeugen keine externen Aufrufe und
räumen ihre Test-Workspaces auf. Ein Lauf ist nur bestanden, wenn
`outcome=passed`, alle Integritätsflags true, `workerErrors=0`, `errors=[]`
und keine offenen Jobs verbleiben.

## 8. Datenschutz und Löschung

```bash
# Owner-only, unwiderruflich: Workspace inkl. Medien löschen
curl -X POST http://127.0.0.1:3000/api/privacy/workspace-erasure \
  -H 'content-type: application/json' \
  -H "cookie: <session>" -H "x-workspace-id: <workspace-id>" \
  -d '{"confirm":true,"workspaceSlug":"<slug>"}'
```

Vorher prüfen: Backups, Betriebslogs, Browser-Caches und externe
Providerkopien sind **nicht** Teil der Löschung. Es gibt keinen Undo-Pfad.
Das globale Audit-Receipt enthält IDs/Zähler, keine Dateipfade.

## 9. Bekannte Blocker

| Blocker | Status |
|---|---|
| YouTube/TikTok/Instagram OAuth und Live-API | `EXTERNAL_BLOCKED` |
| API-Anything Live-Provider | `EXTERNAL_BLOCKED` |
| Ollama-Cloud-Quoten/-Kosten | `NOT_MEASURED` |
| PR #100 (cgroup-Ressourcenprofil) | `APPROVAL_PENDING` (offen, nicht gemergt) |
| Produktiv-Deployment, Publishing, Push/Merge | `APPROVAL_PENDING` |
| 24/7-Dauerbetrieb, echtes Betriebs-RPO/RTO | `NOT_MEASURED` |
| Wake-on-LAN, Firmware-Power-Loss-Schutz | `HARDWARE_BLOCKED` |

## 10. Fehlerbehebung

- **`/ready` 503:** `DATABASE_URL` prüfen, PostgreSQL-Erreichbarkeit und
  Migrationen prüfen. Keine Secrets in Logs ausgeben.
- **401 bei Dashboard/Control:** `MECE_DASHBOARD_TOKEN` fehlt oder ist
  kürzer als 32 Zeichen (fail-closed).
- **`SESSION_JWT_SECRET`-Fehler:** Secret fehlt oder ist zu kurz; es gibt
  keinen Entwicklungs-Fallback.
- **RLS-Verweigerung (`42501`):** Query lief ohne
  `withWorkspaceTransaction`; Workspace-Kontext setzen oder dokumentierte
  Control-Plane-Ausnahme prüfen.
- **Soak meldet Harness-Fehler:** Re-Claim-Races sind bounded (3 Versuche,
  100 ms); bei Wiederholung Report und Logs sichern, nicht die Assertions
  abschwächen.
- **Ollama `402`:** externe Billing-Entscheidung; kein App-Fehler und kein
  Grund, einen kostenpflichtigen Fallback zu aktivieren.

## 11. Status

Betrieb ist **lokal verifiziert** (`LOCAL_VERIFIED`) im Rahmen der
K.5–K.8-Nachweise. Produktivbetrieb, externe Live-Verifikation und
24/7-Garantien bleiben offen.

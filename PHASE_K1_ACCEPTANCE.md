# K.1 — Technical Acceptance (2026-11-29)

Ergänzt die statische Inventar-Sicht aus `PHASE_K1_CLOSEOUT.md` um die dort
offenen Nachweise: Browser-Aktionsmatrix, detaillierte RLS-Prüfung und
E2E-Datenflussverifikation. Lokal auf `main` (`a159c83`), ohne Produktivbetrieb.

## 1. RLS-Prüfung

- Skript: `scripts/k1-rls-audit.mjs`; Report:
  `docs/testing/evidence/phase-k/rls-audit.json`
- Ergebnis: **passed** — 55 Workspace-Tabellen geprüft, Rolle `ugc_os_app`,
  `rolsuper=false`, `rolbypassrls=false`; keine echten Abweichungen.
- 4 dokumentierte Control-Plane-Ausnahmen (bewusst ohne FORCE RLS, weil
  Auth-/Audit-Pfade vor Workspace-Kontext lesen/schreiben): `AuditEvent`,
  `Membership`, `AgentRun`, `Incident`. Jede Ausnahme ist im Report mit Grund
  hinterlegt.
- Hinweis: lokale DB hatte vor der Prüfung 5 fehlende Migrationen und einen
  veralteten Prisma-Client. Nach Schema-Backup (`/tmp/opencode/k1-local-backup-schema.dump`)
  und `prisma migrate deploy` (50/50) sowie `prisma generate` ist der Stand
  konsistent; Frontend-500er verschwanden (23/23).

## 2. Browser-Aktionsmatrix

- `npm run verify:frontend` → **23/23** (alle 15 Tabs plus Phase-G/H/J-Panels,
  Fehlerzustände, keine Browser-Konsolenfehler).
- `npm run verify:mece-browser` → **30/30** (Control-Center, Auth, Tabs,
  No-Token-Leak, UGC-Link).
- Playwright (`tests/e2e/*.spec.ts`) → **9/9**.
- Damit ist die im Closeout offene „full runtime/browser action matrix"
  nachgewiesen.

## 3. E2E-Datenfluss

Gezielte Integrationstests (reale PostgreSQL, Workspace-Kontext, RLS):
`auth`, `affiliate`, `publishing`, `media-jobs`, `workspace-isolation` →
**24/24 Tests in 5 Dateien**. Abgedeckt: Signup/Login/Session, Workspace-
Isolation, Click/Conversion/Payout, Publishing-Queue/Freigabe, Medienimport
und -jobs.

## 4. Bewertung

| K.1-Kriterium | Status |
|---|---|
| Pfadbasierte Matrix implemented/partial/missing | `PHASE_K_INVENTORY.md` |
| Reproduzierbare Tests | 24/24 E2E, 23/23 Frontend, 30/30 MECE, 9/9 Playwright |
| RLS/Nicht-Superuser geprüft | `rls-audit.json`, passed |
| Browser-Aktionsmatrix | nachgewiesen |
| E2E-Datenfluss | nachgewiesen |

**K.1-Abschluss:** technisch nachgewiesen für den Repository-Stand `a159c83`.
Nicht eingeschlossen: Produktivdaten, externe Konten, echte Provider-Quoten,
Deployment und 24/7-Betrieb. STOP bleibt in Kraft.

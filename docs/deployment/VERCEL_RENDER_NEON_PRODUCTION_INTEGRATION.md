# Vercel + Render + Neon Produktions-Integrationsplan (Vorbereitung)

Stand: 2026-12-09 (Branch `feat/frontend-design-main-integration`, PR #132)  
Status: **Dokumentation/Vorbereitung only** — keine Produktionskonfiguration geändert, kein Produktionsdeploy, kein Merge nach `main`.

## 1) Ist-Stand (verbindlich prüfen vor Go-Live)

| Ebene | Plattform/Service | Rolle | Aktueller bekannter Stand |
|---|---|---|---|
| Source/CI | GitHub `kaishinglo-create/ugc-affiliate-creator-clipping-os` | Source of Truth, PR/Checks | `origin/main` enthält PR #130; PR #132 liefert Frontend/Design-Integration. |
| Frontend | Vercel Projekt `ugc-affiliate-creator-clipping-os` | Statisches UI aus `public/` | Vercel Preview auf PR-Push wurde ausgelöst (erlaubt). `vercel.json` rewritet `/api/:path*` aktuell auf `https://ugc-os-staging-backend.onrender.com/api/:path*` (**Staging-Ziel**). |
| API (Prod) | Render `ugc-os-backend` | Produktions-Fastify/Prisma API | Owner-Report: Branch `main`, Auto-Deploy aktiv, Previews aus. |
| API (Staging) | Render `ugc-os-staging-backend` | Staging-API | Owner-Report: Branch `fix/p0-ai-status-final-acceptance`, Auto-Deploy aus, Previews aus. |
| Browser Runtime | Render `ugc-browser-runtime` | Separater Browserdienst | Owner-Report: Branch `main`, Auto-Deploy aktiv, Previews aus. |
| DB (Prod) | Neon `ugc-os` | Produktions-Postgres | Nur serverseitig via Render `DATABASE_URL`. |
| DB (Staging) | Neon `ugc-os-staging` | Staging-Postgres | Nur serverseitig via Render Staging `DATABASE_URL`. |

## 2) Zielarchitektur (Produktion)

```text
Browser
  -> Vercel (public/*, Owner Cockpit Frontend)
    -> /api/* rewrite (same-origin)
      -> Render Production API (ugc-os-backend, main)
        -> Neon Production DB (ugc-os)

Staging separat:
Vercel Preview/Preview-Env -> Render Staging API -> Neon Staging DB
```

**Nicht vermischen:** Prod-Frontend darf nicht auf Staging-API/DB zeigen. Staging darf nicht auf Prod-DB zeigen.

## 3) Vercel (Frontend) – vorbereitete Produktionsfreigabe

### Erforderliche Entscheidungen (vor Merge/Prod)
1. **API-Ziel pro Umgebung festlegen**
   - Produktion: `/api/*` muss auf `https://ugc-os-backend.onrender.com/api/:path*` (oder finale Prod-API-URL) zeigen.
   - Preview/Staging: `/api/*` auf `https://ugc-os-staging-backend.onrender.com/api/:path*`.
   - Da `vercel.json` aktuell statisch Staging verdrahtet, vor Produktionsfreigabe eine explizite Env-basierte Routing-Strategie wählen (z. B. getrennte Vercel-Projekte/Envs oder kontrollierte `vercel.json`-Umstellung im freigegebenen Release-PR). **Keine stillschweigende Änderung.**
2. **Deployment-Schutz/Preview-Policy**
   - Bestätigter Side-Effect: PR-Branch-Push kann Vercel Preview triggern. Für Backup-/Dokubranches vorab Branch-/Deployment-Regel definieren.
3. **Keine Secrets im Frontend**
   - Keine `DATABASE_URL`, JWT-Secrets, Provider-Keys in `public/` oder `NEXT_PUBLIC_*`-Äquivalenten.

### Vercel Go-Live Checks
- [ ] Produktionsdomain zeigt auf gewolltes Vercel-Projekt/Environment.
- [ ] `/api/health` bzw. API-Calls aus Browser gehen same-origin auf **Prod**-API (nicht Staging).
- [ ] CORS/Cookies/Session funktionieren über Vercel-Domain + Render Prod.
- [ ] CSP/Assets laden ohne Blocker; Login/Workspace/STOP sichtbar.
- [ ] Keine Preview-Umgebung auf Prod-DB.

## 4) Render (Backend) – vorbereitete Produktionsfreigabe

### Prod-Service `ugc-os-backend`
- [ ] Branch `main`, nur geprüfte PR-Merges deployen.
- [ ] Env Vars nur in Render: `DATABASE_URL` (Neon prod), `SESSION_JWT_SECRET` (>=32), `APP_ENV=production`, `CORS_ORIGIN` auf Prod-Frontend-Domain(s), `TRUST_PROXY` passend.
- [ ] `MECE_DASHBOARD_TOKEN` nur wenn benötigt; fail-closed Verhalten beachten.
- [ ] `/health`/`/ready` grün, DB-Migrationsstatus geprüft.
- [ ] Kein Auto-Deploy für unreviewte Branches; Prod bleibt kontrolliert.

### Staging-Service `ugc-os-staging-backend`
- [ ] Eigene `DATABASE_URL` (Neon staging), eigener JWT/Secretsatz.
- [ ] CORS auf Staging/Preview-Origins begrenzt.
- [ ] STOP/Auth/RBAC wie Prod.

## 5) Neon (Datenbank) – vorbereitete Produktionsfreigabe

- [ ] `ugc-os` (Prod) und `ugc-os-staging` (Staging) strikt getrennt.
- [ ] Render Prod nutzt nur Neon Prod; Render Staging nur Neon Staging.
- [ ] Vor Release: Migrationen in Staging validieren (`prisma migrate status/deploy` im passenden Env), dann erst Prod.
- [ ] Backup/Restore-Punkt vor Prod-Migration.
- [ ] Keine DB-Credentials in Git/Vercel-Frontend-Env; nur Render Server-Env.
- [ ] Least-privilege DB-Rolle für App (kein Superuser in Prod-App-Pfad; RLS nicht durch Superuser umgehen).

## 6) Sicherheits- und Funktions-Gates vor Produktionsfreigabe

- [ ] Auth/Login/Logout/Session-Refresh auf Prod-Domain.
- [ ] Workspace-Isolation: kein Cross-Workspace-Datenleck (API + UI).
- [ ] STOP fail-closed: missing/stale/unknown snapshot zeigt UNKNOWN und blockiert Aktionen.
- [ ] Owner/Admin/Member RBAC inkl. STOP-Aktivieren/Deaktivieren.
- [ ] C01-C18 Dashboard-Views smoke auf realem Stack.
- [ ] Keine Mock-Daten/erfundene KPIs; unbekannte Werte als `—/UNBEKANNT/GEPLANT`.
- [ ] `npm run check`/CI grün, Migrationen geprüft, Secret-Scan sauber.

## 7) Konkrete Release-Reihenfolge (später, nach Freigabe)

1. PR #132 Checks grün + visuelle Owner-Abnahme.
2. Staging-Validierung auf Render Staging + Neon Staging (realer Login/STOP/Workspace).
3. Explizite Prod-Routing-Entscheidung für Vercel `/api` umsetzen (separater freigegebener Change).
4. Merge nach `main` erst nach Owner-Freigabe.
5. Render Prod Deploy (main) + Neon Prod Migration (kontrolliert).
6. Post-Deploy Smoke: Health, Login, Workspace, STOP, Dashboard, API-Fehlerquote.
7. Rollback-Plan bereit (vorheriges Render Deploy + DB-Backup-Strategie).

## 8) Explizit nicht getan

- Keine Vercel/Render/Neon-Produktionskonfiguration geändert.
- Keine Secrets erstellt/rotiert/committet.
- Kein Produktionsdeploy.
- Kein Merge nach `main`.

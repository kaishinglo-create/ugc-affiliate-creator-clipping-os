# UGC OS – Frontend Design & Plattformintegration (09.12.2026)

## Verbindliche visuelle Referenz
Die am 09.12.2026 bereitgestellte Owner-Cockpit-Ansicht (Kommandozentrale, dunkles Navy/Violett) ergänzt `docs/design/OWNER_COCKPIT.md`. Bestehende Referenzbilder bleiben maßgeblich. Kein UI-Kennwert darf erfunden werden.

## Frontend-Entscheidungen
- Bestehendes statisches Frontend `public/index.html`, `public/styles.css`, `public/dashboard.css`, `public/dashboard.js`, `public/app.js` **inkrementell** weiterentwickeln. Kein zweites Runtime- oder Navigationssystem.
- Desktop: linke feste, gruppierte Navigation; obere Breadcrumb-/Statusleiste; persistenter Workspace-/STOP-Status; vier KPI-Karten; operative Panels; rechter, einklappbarer Assistent; untere Schnellaktionen.
- Farbwelt: nahe Schwarz/Navy mit violettem Akzent, abgesetzten Karten, zurückhaltenden Rahmen; Grün nur für verifizierte positive Zustände, Rot für STOP/Fehler.
- Sechs Primärgruppen gemäß `docs/design/OWNER_COCKPIT.md`; bestehende Detailansichten und Datenaktionen erhalten.
- Mobile: Drawer-Navigation und vier Tabs; Assistent einklappbar; STOP verfügbar; keine horizontale Überbreite.
- Truth Layer: Werte nur aus autorisierten Workspace-APIs; Unbekannt, Geplant, Veraltet und Blockiert explizit anzeigen. Kein fiktiver Umsatz, keine unbestätigten Agenten oder Integrationen.
- Sicherheit: STOP, Berechtigungen und Freigabezwang werden vom Backend durchgesetzt, niemals allein durch CSS/JS. Ohne bestätigten Workspace-Snapshot fail-closed.

## Zuständigkeiten der bestehenden Deployments
| Plattform | Vorhanden | Zweck |
|---|---|---|
| GitHub | kaishinglo-create/ugc-affiliate-creator-clipping-os | Einzige Source of Truth, PR-Reviews und CI |
| Vercel | ugc-affiliate-creator-clipping-os | Statisches Frontend aus `public/` |
| Render | ugc-os-backend | Produktive API, Deployment aus `main` |
| Render | ugc-os-staging-backend | Staging-API |
| Render | ugc-browser-runtime | Gesonderter Browserdienst |
| Neon | ugc-os | Produktions-Postgres |
| Neon | ugc-os-staging | Staging-Postgres |

Stand der Untersuchung: `vercel.json` leitet `/api/:path*` nach `ugc-os-staging-backend.onrender.com` weiter. Das ist bei produktiver Frontend-Domain eine **Umgebungsgrenzen-Frage** und muss vor einer Live-Schaltung bewusst geprüft werden. Keine automatische Änderung auf Produktions-API ohne Audit zu CORS, Auth-Cookies, Workspace-Isolation und Datenbankzuordnung.

## Zielverbindung
```text
GitHub (main/PRs)
  ├─ Vercel: public/* → Browseroberfläche
  │    └─ /api/* → jeweils passende Render-API (Staging oder Produktion)
  └─ Render: Fastify/Prisma API
       └─ DATABASE_URL (nur serverseitig) → passende Neon-Datenbank
```

Secrets ausschließlich über Plattform-Environment-Variablen verwalten. Nie `DATABASE_URL`, JWT-Secrets oder API-Keys in `public/`, Vercel-Clientvariablen oder Commits schreiben. Deployments in Staging validieren, erst danach Produktion freigeben.

## Umsetzung / Abnahme
1. Bestehende Views, API-Routen, Tests und lokale Änderungen inventarisieren; Referenz bei 1440/1920/390 px vergleichen.
2. Shell und CSS-Tokens konsolidieren; Event-/API-Bindings der vorhandenen Oberfläche beibehalten.
3. Klickpfade, sechs Navigationsgruppen, Empty/Loading/Error/Stale, Keyboard/Focus und responsive Layout testen.
4. Vercel API-Rewrite und Render/Neon-Zuordnung je Umgebung sowie Health/Ready-Endpunkte verifizieren.
5. `npm run lint`, `npm run typecheck`, `npm run build`, `npm test` und `npm run verify:frontend` auf dem vollständigen Checkout ausführen; Ergebnisse dokumentieren.
6. Nur nach grüner Abnahme PR freigeben und deployen. Keine stillschweigende Aktivierung des autonomen Betriebs oder Publishing.

## Status
Dies ist ein dokumentierter Design-/Integrations-Handoff, **keine** abgeschlossene Frontend-Implementierung oder nachgewiesene Live-End-to-End-Integration.

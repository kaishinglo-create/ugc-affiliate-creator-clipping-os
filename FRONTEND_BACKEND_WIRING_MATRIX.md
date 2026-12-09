# Frontend–Backend-Wiring (Zwischenstand)

**Nicht vollständig:** Repository-weite Inventarisierung aller Aktionen, Schemas und Tests steht aus. Die folgende Teilmatrix betrifft die in diesem Schritt geprüften Verbindungen. Live-Staging nicht geprüft.

| Frontend | Aktion / Endpoint | Auth / Workspace / Rolle | Status / Nachweis |
|---|---|---|---|
| `public/app.js` / `loadView` | GET `/api/ai/status` | Session, Workspace; lesend | PARTIAL: Cockpit zeigt Status; degradierte Budgetdaten bleiben unbekannt; VM-Test `tests/frontend-controls.test.ts` |
| `public/app.js` / `loadView` | GET `/api/engine/status` | Session, Workspace; lesend | PARTIAL: Statusanzeige, nicht live verifiziert |
| `public/app.js` / `loadView` | GET `/api/security/events` | Session, Workspace; lesend | PARTIAL: letzte fünf escaped angezeigt; API max. 50; nicht live verifiziert |
| `public/app.js` / STOP | GET `/api/security/kill-switch`, POST `/activate`, POST `/deactivate` | Session, Workspace; Lesen alle Mitglieder, Aktivieren OWNER/ADMIN, Deaktivieren OWNER | PARTIAL: bestehende Backend-Kontrollen und VM-Tests; keine echte Staging-Mutation |
| `public/app.js` / Anmeldung | POST `/api/auth/login`, GET `/api/auth/me` | Session nach Login | PARTIAL: Feldlabels und Doppelklickschutz; echtes Login nicht geprüft |
| `public/app.js` / Session | POST `/api/auth/logout` | Session | PARTIAL: nicht live geprüft |
| `public/app.js` | Workspace-Wechsel | Mitgliedschaft | NOT_IMPLEMENTED: kein sicherer Selektor / vollständige Abbruch- und Zustandsisolation geprüft |

Die bestehende zentrale Funktion `api()` verwendet relative Pfade, Cookies und `X-Workspace-Id`. Timeouts, Retry-Policy, vollständige Cache-Invalidierung und Cancellation sind nicht vollständig implementiert. Andere Seiten und Aktionen sind nicht abschließend inventarisiert oder als CONNECTED bestätigt.

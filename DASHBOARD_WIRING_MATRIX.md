# DASHBOARD_WIRING_MATRIX

Scope: dashboard views touched in this checkpoint. Existing endpoints/guards were reused; no fake endpoints added.

| UI area / control | View | Endpoint / action | Method | Auth/workspace/role | State handling | Evidence / note |
|---|---|---|---|---|---|---|
| Login/signup/reset forms | auth | `/api/auth/login`, `/api/auth/signup`, `/api/auth/logout`, `/api/auth/password-reset/request`, `/api/auth/password-reset/confirm` | POST | public/auth | error/success messages | existing app.js handlers; capture flow used real signup |
| Session bootstrap | all | `/api/auth/me` | GET | session cookie | unauth -> auth screen | `loadMe()` |
| Workspace selection/profile | shell | client state + `X-Workspace-Id` on API calls | n/a | workspace membership required by backend | unknown workspace blocked by backend 403 | `api()` injects header |
| STOP status display | shell | `/api/system/kill-switch` via owner snapshot loader | GET | auth + workspace | shows AKTIV/NICHT AKTIV/UNBEKANNT only from backend state | `loadOwnerSnapshot()` + `ownerCockpit.shell()` |
| STOP activate | shell | `/api/system/kill-switch/activate` | POST | OWNER/ADMIN (UI hidden otherwise; backend enforces) | loading/error toast; refreshes snapshot | existing `handleStopActivate()` |
| STOP deactivate | shell | `/api/system/kill-switch/deactivate` + confirm | POST | OWNER only (UI hidden otherwise; backend enforces) | confirm/error/refresh | existing `handleStopDeactivate()` |
| Command Center | overview | aggregated via `loadOwnerSnapshot()`: status/summary/ops/revenue/agents/tasks/incidents | GET | auth + workspace | loading/unknown/empty states; no fake numbers | `public/dashboard.js` + `loadOwnerSnapshot()` |
| Analysen & Reports | analytics | `/api/analytics/summary`, `/api/content-posts`, `/api/analytics/sources`, `/api/affiliate/revenue`, `/api/affiliate/links` | GET | auth + workspace | panels render available data/empty | existing `loadAnalyticsData()` |
| Strategie & Ziele | strategy | owner snapshot summary/revenue | GET | auth + workspace | goals unknown when absent | no fake goals endpoint |
| Entscheidungen | decisions | `/api/approvals`; actions `/api/approvals/:id/decide` | GET/POST | auth + workspace | empty state; approve/reject buttons | loader added; action handlers exist |
| Risiken | risks | `/api/incidents`, `/api/security/events` | GET | auth + workspace | empty state | loader added |
| Publishing & Kalender | calendar | existing calendar/publishing data loaders | GET/POST | auth + workspace/roles | existing handlers | pre-existing view |
| Geschäftsübersicht | business | owner snapshot revenue + static planned KDP marker | GET | auth + workspace | KDP marked GEPLANT | no fake KDP data |
| UGC Affiliate/Creator/Clipping | radar/youtube/clipping | existing domain endpoints | GET/POST | auth + workspace | existing | pre-existing views |
| Amazon KDP | kdp | none (planned) | n/a | n/a | explicit GEPLANT/UNBEKANNT | no fabricated data |
| KI-Mitarbeiter | agents | `/api/agents`, `/api/agent-tasks`, `/api/system/agent-control` | GET/POST | auth + workspace | existing | loader exists |
| Jobs & Prozesse | jobs | `/api/engine/status`, `/api/system/operations`, `/api/system/operations/history` | GET/POST | auth + workspace | existing | loader added |
| Ressourcen & Assets | assets | `/api/assets` | GET | auth + workspace | empty state | loader added |
| Wissen & Skills | knowledge | `/api/knowledge*`, `/api/skills*` | GET/POST | auth + workspace | existing | loader exists |
| KI-Assistent | ai-chat | existing chat endpoints `/api/chat*` | GET/POST | auth + workspace + AI config | real backend; no fake provider claim | pre-existing |
| Systemkontrolle | system | `/api/system/status`, `/api/system/operations`, `/api/engine/status`, `/api/ai/*` | GET/POST | auth + workspace | existing | loader uses agents/system data |
| MCP & Integrationen | api-integrations | `/api/api-integrations`, `/api/api-integrations/health`, `/api/mcp/connectors` | GET/POST | auth + workspace | existing | pre-existing |
| Einstellungen | setup | `/api/setup/*`, `/api/integrations/*` | GET/POST | auth + workspace | existing | pre-existing |
| Audit & Protokolle | audit | `/api/security/events` | GET | auth + workspace | empty state | loader added |
| Hilfe & Dokumentation | help | none | n/a | n/a | static guidance | no fake status |
| Quick actions / mobile nav | shell | view navigation only | n/a | client-side | routes to real views | HTML only |

## Gaps / blockers
- No new backend endpoints were invented for goals/profit/KDP/channel metrics; UI shows UNBEKANNT/GEPLANT.
- Full click-through verification of every button across all 17 views was not completed in this checkpoint (only navigation screenshots + code-level wiring review).
- Role-matrix UI behavior (ADMIN/MEMBER) not re-proven here; P0.3 blocker remains.

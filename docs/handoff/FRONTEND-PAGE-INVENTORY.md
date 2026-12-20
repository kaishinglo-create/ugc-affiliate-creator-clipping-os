# FRONTEND PAGE INVENTORY (FINAL 4.0 / Emergent)

Date (UTC): 2026-12-20
Status: planning/integration inventory (evidence-based against existing backend domains)

| Page / Surface | Workspace / Group | Primary user actions | Existing backend domains (reuse) | Status |
|---|---|---|---|---|
| Login / Signup / Reset | Auth | sign in/up/reset | `/api/auth/*` | Backend present; UI integrate/polish |
| Owner Cockpit Home | Cockpit | view KPIs/status/alerts | `/api/system/status`, `/api/control/status`, `/api/orchestrator/summary`, `/api/revenue/*` | Partial |
| Approvals & Governance | Cockpit | review/decide/revoke approvals, STOP/kill-switch | `/api/approvals*`, `/api/security/*`, `/api/incidents*` | Partial |
| Agent Management | Cockpit | list/configure/diagnostic/preflight/run tasks | `/api/agents*`, `/api/agent-tasks*`, `/api/skills*` | Partial |
| Smart Setup | Cockpit | onboard/configure providers/runtimes | `/api/smart-setup/*` (existing), integrations/settings | Partial |
| Integrations/MCP | Cockpit | connect/config/test connectors | `/api/integrations*`, `/api/api-integrations*`, `/api/mcp*` | Partial |
| UGC Affiliate Workspace | Business #1 | niches/products/links/conversions/revenue | `/api/niches*`,`/api/products*`,`/api/affiliate/*` | Partial |
| Clipping Studio | Business #2 | ingest/probe/transcribe/clip/export/jobs | `/api/media/*`, `/api/upload/*`, jobs/orchestration | Partial |
| Creator Revenue Workspace | Business #3 | creators/brands/campaigns/assets/analytics | `/api/creators*`,`/api/brands*`,`/api/campaigns*`,`/api/assets*`,`/api/analytics/*` | Partial |
| Amazon KDP Workspace | Business #4 | KDP projects/listings/orders/revenue | `/api/kdp/*` | Partial (backend present, UI maturity unknown) |
| Production Studio | Cross-workspace | compose/render/queue/preview | media/video/remotion/production endpoints | Partial |
| Financial Dashboard | Cross-workspace | P&L/margin/costs/worklog/adjustments | `/api/financial/*`,`/api/revenue/*` | Partial |
| Research/Discovery | Cross-workspace | research/discovery runs/results | `/api/research*`,`/api/discovery*` | Partial |
| Publishing | Cross-workspace | schedule/publish/status | `/api/publishing*`, `/api/published-posts*` | Partial |
| Roadmap Tracker | Cockpit | show FINAL 4.0 progress/evidence | read-only from docs/API status endpoints where available | New UI over existing data/docs |
| Settings/Admin | Cockpit | profile/workspace/settings | `/api/me*`, `/api/workspaces*`, settings routes | Partial |

All pages must bind to existing APIs/contracts; missing capability => BLOCKED/NOT_CONNECTED state, not fake success.

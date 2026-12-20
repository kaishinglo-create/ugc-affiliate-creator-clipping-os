# FRONTEND-BACKEND CONTRACT MATRIX

Date: 2026-12-20

Rule: existing backend only; missing capability => BLOCKED/NOT_CONNECTED.

| Workspace | Page | Action | Endpoint | Method | Auth/Permission | STOP/Approval | Status | Responsible |
|---|---|---|---|---|---|---|---|---|
| Auth | Login | Login | `/api/auth/login` | POST | public+rate limit / none | n/a / no | PARTIAL | EMERGENT |
| Auth | Signup | Create workspace/user | `/api/auth/signup` | POST | public+rate limit / none | n/a / no | PARTIAL | EMERGENT |
| Cockpit | Governance | Activate/deactivate kill-switch | `/api/security/kill-switch/(activate|deactivate)` | POST | session / admin/owner role | global control / policy gated | PARTIAL | EMERGENT |
| Cockpit | Approvals | List/decide approvals | `/api/approvals*` | GET/POST | session / role based | enforced for side effects / yes | PARTIAL | EMERGENT |
| Cockpit | Agents | Configure/diagnose/run task | `/api/agents* /api/agent-tasks* /api/skills*` | GET/POST/PATCH | session / role based | fail-closed for side effects / some actions | PARTIAL | OPENCODE+EMERGENT |
| UGC Affiliate | Niches/Products/Links | CRUD/list | `/api/niches* /api/products* /api/affiliate/links*` | GET/POST | session+workspace / member/operator | as applicable / no | PARTIAL | EMERGENT |
| UGC Affiliate | Revenue/Attribution | View attribution/payouts/revenue | `/api/affiliate/revenue /api/affiliate/attribution /api/revenue/*` | GET/POST | session+workspace / member | n/a / no | PARTIAL | EMERGENT |
| Clipping Studio | Media Export | Export clip/batch | `/api/media/export /api/media/export/batch` | POST | session+workspace / operator | fail-closed (STOP + reservation preflight) / policy dependent | PARTIAL | OPENCODE+EMERGENT |
| Clipping Studio | Jobs/Queue | Create/process/cancel job | `/api/media/jobs*` | GET/POST | session+workspace / operator | checked in process path / no | PARTIAL | OPENCODE+EMERGENT |
| Creator Revenue | Creators/Brands/Campaigns | List/create | `/api/creators* /api/brands* /api/campaigns*` | GET/POST | session+workspace / member | as applicable / no | PARTIAL | EMERGENT |
| Amazon KDP | KDP Projects | List/manage KDP entities | `/api/kdp/*` | GET/POST/PATCH | session+workspace / role based | side effects gated / where required | PARTIAL | OPENCODE+EMERGENT |
| Production | Agnes Studio | Configure/start/status/preview | `/api/agnes/* (existing routes)` | varies | session+workspace / role based | must fail-closed / if side effect | NOT_CONNECTED | OPENCODE+EMERGENT |
| Production | HyperFrames/Render | Configure/render/status | `media/render/production endpoints` | varies | session+workspace / operator | must fail-closed / if side effect | NOT_CONNECTED | OPENCODE+EMERGENT |
| Settings | Smart Setup | scan/configure/connect | `/api/smart-setup/*` | GET/POST | session+workspace / admin/operator | where side effects / depends | PARTIAL | OPENCODE+EMERGENT |
| Settings | MCP/Integrations | connect/test/manage | `/api/mcp* /api/integrations* /api/api-integrations*` | GET/POST | session+workspace / admin/operator | side effects gated / some actions | PARTIAL | OPENCODE+EMERGENT |

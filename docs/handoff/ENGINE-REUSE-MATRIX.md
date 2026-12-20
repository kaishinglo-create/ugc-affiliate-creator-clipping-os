# ENGINE REUSE MATRIX

Date: 2026-12-20  
Canonical HEAD: `1d08ed02d82f167b9fc089d4860fbc96182a865c`

Rule: **No duplicate engines/backend/business logic.** Emergent builds UI only.

| Engine | Status | Verified | Responsible | Key APIs/Paths | Blockers |
|---|---|---|---|---|---|
| Fastify API / Backend Core | IMPLEMENTED | PARTIAL (closure-007 typecheck/build/contract PASS for scoped baseline; full runtime not freshly re-run here) | OPENCODE backend / EMERGENT frontend | /health, /ready, /api/* (321 registrations, see API-INVENTORY) | HB-001 |
| Governance / STOP / Kill-Switch | IMPLEMENTED | PARTIAL (historical evidence in repo; not freshly rerun in this session) | OPENCODE | /api/security/kill-switch, /api/security/kill-switch/activate, /api/security/kill-switch/deactivate | FINAL-03 |
| Workspace Auth / RLS Isolation | IMPLEMENTED | PARTIAL (not freshly rerun on isolated non-superuser DB here) | OPENCODE | all /api/* workspace routes | FINAL-02, FINAL-03 |
| Prisma / DB Migration Layer | IMPLEMENTED | PARTIAL (closure-007 generate PASS; no fresh migrate status on isolated DB here) | OPENCODE | prisma/schema.prisma, prisma/migrations/* | FINAL-02 |
| Smart Setup / Onboarding | PARTIAL | NOT_CONNECTED (no fresh full runtime run here) | OPENCODE backend / EMERGENT UI | /api/smart-setup/* (see API-INVENTORY) | runtime availability |
| Universal MCP Connector / Integration Center | PARTIAL | PARTIAL | OPENCODE backend / EMERGENT UI | /api/integrations*, /api/api-integrations*, /api/mcp* | external live actions blocked |
| UGC Affiliate Engine | IMPLEMENTED | PARTIAL | OPENCODE backend / EMERGENT UI | /api/niches*, /api/products*, /api/affiliate/* | FINAL-05 dependency chain |
| Clipping Studio / Media Engine | PARTIAL | PARTIAL (contract tests for reservation; runtime not fully verified here) | OPENCODE backend / EMERGENT UI | /api/media/*, /api/upload/* | FINAL-02/03/04 |
| Agnes AI Video Studio (existing integration) | PARTIAL | NOT_CONNECTED | OPENCODE backend / EMERGENT UI | /api/agnes/* or agnes-related routes in API inventory | runtime config, FINAL-05 |
| HyperFrames / Remotion / Render | PARTIAL | NOT_CONNECTED | OPENCODE backend / EMERGENT UI | media/render/production related endpoints (see inventory) | FINAL-04/05 |
| Creator Revenue Engine | PARTIAL | PARTIAL | OPENCODE backend / EMERGENT UI | /api/creators*, /api/brands*, /api/campaigns* | FINAL-05 |
| Amazon KDP Engine | PARTIAL | PARTIAL | OPENCODE backend / EMERGENT UI | /api/kdp/* | FINAL-05 |
| Financial Engine | PARTIAL | PARTIAL | OPENCODE backend / EMERGENT UI | /api/financial/*, /api/revenue/* | data/runtime verification |
| Research / Discovery / Publishing Engines | PARTIAL | PARTIAL | OPENCODE backend / EMERGENT UI | /api/research*, /api/discovery*, /api/publishing* | external live actions blocked |
| Agent / Workflow / Orchestration Engine | PARTIAL | PARTIAL | OPENCODE backend / EMERGENT UI | /api/agents*, /api/agent-tasks*, /api/skills* | model/runtime config, FINAL-03/05 |
| Browser Gateway / Playwright / Chromium | PARTIAL | PARTIAL | OPENCODE backend / EMERGENT UI | /api/browser/* | runtime install/policy |

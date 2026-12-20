# EMERGENT SCOPE (Binding)

Date (UTC): 2026-12-20
Status: BINDING
STOP: ACTIVE | FREE ONLY | LOCAL FIRST | FAIL CLOSED | NO DUPLICATE ENGINES/BACKEND/BUSINESS LOGIC

## Ownership split

### EMERGENT (Frontend + Desktop UI + API integration only)
- Premium Enterprise Dashboard (Web + Tauri 2 Desktop Shell)
- UI/UX, Design System, Navigation, Owner Cockpit
- Dashboard visualizations and state views
- Agent Management UI (uses existing backend APIs)
- 4 Business Workspaces (UGC Affiliate, Clipping Studio, Creator Revenue, Amazon KDP)
- Production Studio UI / Engine control surfaces (existing engines only)
- Media management UI, timeline UI, render queue UI
- Integrations management UI, Smart Setup UI, MCP Management UI
- Financial/Research/Publishing/Governance/Roadmap Tracker UI
- Typed API clients, frontend state management
- Loading/empty/error states, responsive layout, DE/EN, accessibility
- Frontend tests, Tauri 2 packaging, install docs

### OPENCODE (Backend + Runtime + existing engines)
- Existing backend, DB, Prisma, migrations
- Business logic, agents, orchestration, workflows
- Production engines/runtime (Agnes/HyperFrames/Remotion/FFmpeg/ClipForge etc.)
- Server-side governance/STOP/audit/auth/RLS
- API extensions/integration repairs/backend tests/runtime verification/local install

### GITHUB
- Controlled source-code exchange only. Canonical versioning. Isolated branches. Traceable integration.

## Hard prohibitions for Emergent
- No new/replacement/duplicate backend component, engine, agent orchestration, business logic, or DB architecture.
- No simulated production services where local service is missing; show BLOCKED/NOT_CONFIGURED/NOT_CONNECTED states.
- No second Financial Engine, no second Agent Orchestrator, no second MCP server, no second onboarding engine.
- No new Agnes/HyperFrames/FFmpeg/Remotion/ClipForge engines; UI only over existing contracts.
- No secrets in frontend. No production enablement.

## Handoff rule
Missing backend capability = document + mark gap; do not hide with fake UI success.

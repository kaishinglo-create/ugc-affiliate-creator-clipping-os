# FRONTEND ACCEPTANCE CRITERIA (Emergent)

Date (UTC): 2026-12-20
STOP: ACTIVE

## Global (all pages)
- Uses existing backend APIs only; no duplicate backend/engine/business logic.
- Auth/workspace scoping respected; no secret exposure in frontend.
- STOP/kill-switch/approval-gated actions show blocked state and do not fake success.
- Loading, empty, error, not-configured, blocked states implemented.
- DE/EN text support; responsive (desktop/mobile); basic accessibility (labels/focus/keyboard).
- Evidence-based: screenshots/tests/logs for claimed PASS.

## Per-surface minimum
- Auth: login/signup/reset/logout flows wired; session restore; error handling.
- Owner Cockpit: status/KPI cards render from real API responses; empty/error states.
- Governance: approvals list/decision/revoke; kill-switch status/activate/deactivate only via authorized API; STOP visible.
- Agents: list/config/diagnostic/preflight/task run surfaces; show blocked/approval-needed states.
- Smart Setup/MCP/Integrations: show real connection/config state; no fake connected.
- 4 Workspaces: core list/create flows wired to existing endpoints; domain-specific empty/error states.
- Media/Production: upload/probe/transcribe/clip/export/queue UI wired; show runtime-missing/blocked states.
- Financial/Research/Publishing: visualize existing data; no client-side duplicate calculations where backend owns logic.
- Desktop (Tauri 2): same flows work in desktop shell with local backend config.

## Release rule
Frontend phase PASS only with evidence and no backend duplication. Runtime/production gates remain separate.

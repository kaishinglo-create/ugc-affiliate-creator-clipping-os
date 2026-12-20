# DESKTOP INTEGRATION CONTRACT (Tauri 2)

Date (UTC): 2026-12-20
Scope: Emergent builds desktop shell/UI only; OpenCode owns backend/runtime.

## Contract
- Desktop app is a Tauri 2 shell over the same UGC OS frontend + existing local backend APIs.
- No embedded second backend/business logic. No duplicate DB.
- Backend base URL is local/configurable (default local Fastify instance); no hardcoded production secrets.
- Auth/session uses existing backend auth (`/api/auth/*`, session cookie/JWT flow as implemented). No secret storage in frontend code.
- STOP/kill-switch state must be visible and enforced by backend; desktop UI displays and respects blocked states.
- File/media access goes through authorized backend/media routes; no bypass of workspace isolation.
- Desktop packaging must not bundle secrets, .env, DB dumps, browser profiles, or backups.

## Required desktop capabilities
- Connect to local backend (health/ready check)
- Workspace login/session restore
- Owner Cockpit + 4 workspaces navigation
- Render/queue/job status polling via existing APIs
- Safe error/offline/not-configured states

## Non-goals
- No auto-update to unapproved endpoints
- No production deployment logic
- No direct DB access from desktop UI

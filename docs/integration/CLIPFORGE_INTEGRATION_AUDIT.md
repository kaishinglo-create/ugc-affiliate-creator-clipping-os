# ClipForge Integration Audit (UGC OS)

Date: 2026-12-10
Branch/worktree: `feature/dashboard-pixel-perfect-reference` (dirty) at `5e8f8a4` (behind `origin/main` by 19 commits)
Scope: read-only audit + safe integration foundation in current workspace. No AGPL code copied into UGC OS.

## 1) Source audit

### ClipForge upstream (inspected)
- Repo: https://github.com/xixihhhh/clipforge.git (`main`, shallow clone for audit)
- Version: `0.12.0` (`package.json`)
- License: `AGPL-3.0-only` (LICENSE/NOTICE/package.json)
- Stack: Next.js 16.2.1, React 19.2.4, TypeScript, Tailwind 4, Drizzle ORM + SQLite (`better-sqlite3`), FFmpeg, Remotion, MCP SDK, Vitest, Electron.
- MCP: `mcp/clipforge-mcp.mjs` v0.2.0, 34 tools (audited from README + tool registrations). Requires running ClipForge instance (`CLIPFORGE_BASE_URL`, default `http://localhost:3000`).
- API surface: 70+ Next routes under `src/app/api` (projects, ingest/product, topic/script, compose, variant-matrix, export-jianying, export-platform, qc, gate, mastering, tts, stock, trends, timeline/transcript edit, overlays, etc.).
- Key capabilities confirmed by code/README: product-to-video, script/storyboard, templates/recipes, presenters/characters, 5 e-commerce overlay presets, voiceover/subtitles, editor/timeline/transcript editing, QC/gate/mastering, batch, variant matrix (`dryRun`, `budgetCapUsd`), Jianying/CapCut export, OTIO/EDL/CSV/subtitles, MCP agent control.

### UGC OS target (this workspace)
- Stack: Fastify 5, TypeScript strict NodeNext, vanilla JS frontend (`public/index.html`, `dashboard.js`), Prisma/PostgreSQL, Vitest.
- Existing video/AI surfaces: `src/agnes-video-service.ts` + `/api/studio/agnes/*` routes (local dirty), `src/video/agnes.ts` and `src/video/clipforge.ts` exist on `origin/main` as staged minimal adapters; local branch is behind origin/main.
- Existing strengths to reuse: workspace auth (`requireAuthWorkspace`), STOP gate (`assertStopClear`), audit events, jobs/workflows/orchestration, media workspace, publishing, affiliate/radar/analytics routes, Owner Cockpit frontend.
- Missing for full ClipForge parity: ClipForge service orchestration boundary, project mapping persistence, full studio UI, template/overlay catalog wiring, variant matrix UI, MCP bridge registration, cross-engine provider router, campaign/media handoff, end-to-end tests.

## 2) Compatibility matrix

| Area | UGC OS (existing) | ClipForge (upstream) | Agnes (existing) | Integration decision |
|---|---|---|---|---|
| Auth/workspace | Session cookie + `X-Workspace-Id`, RLS/workspace tx | No UGC workspace model | N/A | UGC OS remains auth/system-of-record; ClipForge accessed only via server-side adapter. |
| Product/radar | Affiliate/radar/opportunity modules + APIs | Product ingest/script pipeline | N/A | UGC product/radar data passed into ClipForge ingest/script endpoints via adapter. |
| Script/strategy | AI/chat/report agents | LLM script/judge/import/dub | prompt tasks | Reuse UGC strategy + ClipForge script endpoints; no duplicate script stores. |
| Video generation | Media pipeline/FFmpeg/remotion pieces | Full compose/render pipeline | Agnes worker tasks | Shared provider contract: Agnes=scene/task generation, ClipForge=product/storyboard/compose/edit/qc/export. |
| Editor/UI | Dashboard SPA (dark cockpit) | Next.js ClipForge UI | minimal status | New dedicated `/studio/clipforge` page in UGC OS design; no iframe/embed. |
| Templates/overlays | none | 5 overlay presets + recipes/templates | none | Local preset mirror + upstream proxy when configured. |
| Variants | none specific | N×M variant matrix (`dryRun`, `budgetCapUsd`) | none | UGC endpoint proxies dry-run preview; paid execution blocked by policy/approval. |
| Jobs/monitoring | jobs/workflows/orchestration/stop | batch/task routes | task status | Map ClipForge jobs into UGC job/task views; persist external refs (follow-up). |
| Media library | media workspace/assets/download/release | project assets/outputs | task outputs | Use UGC media as canonical store; import/export refs via adapter (follow-up). |
| MCP/agents | MCP registry/client/policy/skills | 34-tool MCP server wrapping HTTP API | N/A | Register ClipForge MCP server as external MCP endpoint; no fake tool names. |
| Analytics/publishing | analytics/publishing modules | export/publish helpers | none | UGC publishing/analytics remain canonical; ClipForge exports attach to UGC campaigns/assets. |
| License | MIT repo | AGPL-3.0-only | separate service | **Separate-service boundary only.** No code import/copy. Run ClipForge as independently deployed service; UGC OS integrates via HTTP/MCP. |

## 3) AGPL / legal gate (mandatory)

Status: **BLOCKED FOR CODE IMPORT / UNRESOLVED FOR IN-PROCESS INTEGRATION**.

- ClipForge is AGPL-3.0-only. UGC OS is MIT-licensed. Copying/modifying ClipForge source into this repo or shipping a combined derivative without satisfying AGPL obligations creates license conflict.
- Safe path implemented for foundation: UGC OS talks to ClipForge as a separately deployed service via HTTP adapter (`src/video/clipforge-adapter.ts`) and guarded proxy endpoints. No upstream source copied.
- Still required before production/network use: legal review of deployment topology, network interaction, source-offer obligations for any modified ClipForge deployment, attribution/NOTICE preservation, and corresponding source availability for modified ClipForge service.
- Do not claim AGPL compliance without counsel/review.

## 4) Implemented in this workspace (foundation slice)

- `src/video/clipforge-adapter.ts`: separate-service ClipForge HTTP adapter (config, health, projects list/get/create, voices, overlay preset metadata mirror, variant-matrix dry-run preview, guarded proxy GET/POST, redacted errors, STOP checks).
- `src/video/provider-router.ts`: shared provider contract + explicit Auto Select rules (Agnes vs ClipForge).
- `src/index.ts`: auth-guarded studio endpoints:
  - `GET /api/studio/clipforge/status`
  - `GET /api/studio/video/providers`
  - `POST /api/studio/video/select`
  - `GET/POST /api/studio/clipforge/projects`
  - `GET /api/studio/clipforge/projects/:id`
  - `GET /api/studio/clipforge/voices`
  - `GET /api/studio/clipforge/overlay-presets`
  - `POST /api/studio/clipforge/projects/:id/variant-matrix/preview` (forces `dryRun:true`)
  - `GET/POST /api/studio/clipforge/proxy` (allowlisted paths only, STOP on POST)
  - `GET /studio/clipforge` full-page studio route
- `public/clipforge-studio.html|css|js`: dedicated ClipForge Studio full page (Owner Cockpit dark-violet style, left tool sidebar, center canvas/storyboard/preview, right agent/provider/diagnostics panel, bottom timeline, fullscreen mode, real API wiring, no fake metrics).
- `public/index.html`: navigation link to ClipForge Studio.
- Tests: `tests/clipforge-adapter.test.ts`, `tests/video-provider-router.test.ts`.

## 5) Not completed / blockers

- Full ClipForge feature parity (all upstream pages/workflows/editor internals) is not reimplemented inside UGC OS; it requires a running ClipForge service and deeper project-mapping/persistence work.
- Local branch is behind `origin/main` (19 commits, includes ClipForge/Agnes staging PRs). Dirty worktree prevents safe rebase/merge.
- No ClipForge service configured in this environment (`CLIPFORGE_BASE_URL`/`CLIPFORGE_ENABLED` not set). External clone done for audit only.
- No DB migrations added for ClipForge project mapping tables in this slice.
- MCP server registration/execution wiring into UGC agent runtime needs follow-up (registry entries + policy + credential-free local config).
- Agnes cross-engine handoff uses existing local adapter; reconcile with origin/main `src/video/agnes.ts` before merge.
- Paid/external provider calls, live publishing, OAuth flows: not executed.

## 6) Safe next steps

1. Reconcile local dirty branch with `origin/main` without destructive git (owner-approved merge/rebase flow).
2. Add Prisma model for `ClipforgeProjectMap` (workspaceId, campaignId, clipforgeProjectId, status, metadata) + migration + RLS/audit.
3. Add UGC-side job records for ClipForge actions (create/compose/qc/export/variant preview) with STOP checks and idempotency keys.
4. Register ClipForge MCP server in MCP registry as disabled-by-default local config (`command: node`, args `mcp/clipforge-mcp.mjs` or `npx -y clipforge-mcp` only with explicit approval/download policy decision).
5. Wire Product Radar selection -> ClipForge ingest/script project creation.
6. Add Playwright/e2e smoke for `/studio/clipforge` and contract tests for proxy allowlist.
7. Obtain legal review for AGPL separate-service deployment.

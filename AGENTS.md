# AGENTS

UGC Affiliate Creator Clipping OS — standalone Fastify/TypeScript app. No CarryOS dependency.

- Stack: Node 22+ (see `package.json` engines), TypeScript strict (`NodeNext`), Fastify, Prisma 7, PostgreSQL, Vitest.
- Source: `src/index.ts`, modules `src/jobs.ts`, `src/orchestration.ts`, `src/workflows.ts`; shared libs `lib/`, Prisma schema `prisma/`.
- Generated Prisma client lives in `src/generated/prisma`; never edit. `npm install` runs `prisma generate`.

## Commands (verified from `package.json`)

These `.bin` entries may be non-executable in this Android/Termux environment; prefer Node entrypoints when needed.

- Lint: `node node_modules/eslint/bin/eslint.js .` (or `npm run lint`)
- Typecheck: `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json` (or `npm run typecheck`)
- Build: `node node_modules/typescript/bin/tsc -p tsconfig.build.json && rm -rf dist/src/generated && cp -r src/generated dist/src/generated && mkdir -p dist/scripts && cp scripts/free-models.json dist/scripts/free-models.json` (or `npm run build`)
- Tests: `node node_modules/vitest/vitest.mjs run` (or `npm test`)
- Single test: `node node_modules/vitest/vitest.mjs run tests/<file>.test.ts`
- Full local gate: `npm run check` (`typecheck && build && test`; may require Node entrypoint workaround in this env)
- Dev server: `node node_modules/tsx/dist/cli.mjs watch src/index.ts` (or `npm run dev`)
- Prisma validate/status: `node node_modules/prisma/build/index.js validate` / `migrate status` (or `npm run db:generate` to regen client+build)
- Deploy migrations: `npm run db:migrate:deploy` (uses `scripts/deploy-migrations.mjs`)
- Other repo scripts of note: `npm run verify:media`, `npm run verify:phase-g`, `npm run verify:frontend`, `npm run test:e2e`, `npm run qa:full` (see `package.json`)

## Environment

Required: `DATABASE_URL`, `SESSION_JWT_SECRET` (32+ in every environment; no static dev fallback). Optional/common: `APP_ENV`, `CORS_ORIGIN`, `PORT`, `OLLAMA_API_KEY`, `TRUST_PROXY`, `MECE_DASHBOARD_TOKEN`, `OLLAMA_MAX_DAILY_REQUESTS_PER_WORKSPACE`. Notes (from current codebase behavior): `MECE_DASHBOARD_TOKEN` fail-closed (401) if absent or < 32 chars; `TRUST_PROXY` fail-closed unless explicitly set (`loopback`, a hop count, or `true`/`1`); `OLLAMA_MAX_DAILY_REQUESTS_PER_WORKSPACE` defaults to 100, `0` disables Ollama.

## Architecture and invariants

- Workspace auth: signup/login sets session cookie; requests use `X-Workspace-Id`. `requireAuthWorkspace` rejects missing/invalid membership.
- Data access uses `withWorkspaceTransaction(workspaceId, (tx) => ...)`, which sets audit `app.current_workspace_id` and enforces RLS for workspace-scoped models.
- Never put secrets in frontend; Ollama key is read only in `src/ollama.ts`.
- Unknown API paths under `/api/*` return structured JSON 404.
- STOP/kill-switch and side-effect safety are load-bearing (many `tests/stop-*`, `tests/media-route-stop-guards.test.ts`, `src/stop-gate.ts`). Do not weaken STOP enforcement or bypass approval gates.

## Testing notes

- Integration tests require PostgreSQL and valid `DATABASE_URL`/`SESSION_JWT_SECRET`.
- Local superuser (e.g. `u0_a304`) can bypass FORCE RLS behavior seen in CI; `tests/workspace-isolation.test.ts` RLS assertions may behave differently locally than in CI (non-superuser `ugc_os_app`). Treat CI semantics as the reference for RLS proof.
- Ollama cloud credit exhaustion yields `402` in practice; that is an external billing condition, not an app bug.

## Change discipline (always)

- **Preserve all existing work.** Do not discard uncommitted changes. This repo often has a dirty worktree; inspect before editing.
- Never run destructive git: no `git reset --hard`, no `git clean`, no force push, no destructive checkout, no deleting stashes/worktrees/branches, no uncontrolled DB changes.
- No commit, push, merge, deploy, production changes, secret creation/exposure, paid/external live actions, or unapproved downloads/installs unless explicitly instructed and approved per policy below.
- Do not weaken tests, skip required gates to “pass”, or fabricate results/evidence. Fix root causes.
- Keep changes consistent with surrounding code; treat unfamiliar files/changes as potentially user work.

## Master Execution (A–Z autonomous program) — honor when present

This repository is operated under an **AUTONOMOUS MASTER EXECUTION A–Z** program (historical Phases A–T + U–Z acceptance categories). Follow the **authoritative sources in-repo** (do not invent requirements):

- Canonical controller/state: `UGC_OS_MASTER_EXECUTION_STATE.json`, `scripts/master-execution-controller.mjs`, `scripts/master-execution-controller.selftest.mjs`, `scripts/validate-master-execution-state.mjs`.
- Key planning/completion docs (examples): `UGC_OS_MASTER_COMPLETION_PLAN.md`, `UGC_OS_PHASE_TRACEABILITY_MATRIX.md`, `UGC_OS_DEPENDENCY_GRAPH.md`, `UGC_OS_BLOCKER_REGISTER.md`, plus `docs/audit/master-a-t/`, `docs/audit/phase-a-c/`, `docs/completion/master-a-t/`, `docs/planning/`, `docs/design/`.
- Owner decisions (binding): **OD-001–OD-007** (controller activation/use, KDP/Creator scope per decisions, Financials from real/clearly labeled data only, free-only local runtime; integrations prepared but external live actions need separate approval after security sign-off; production activation only after full technical acceptance + separate owner approval). Do not expand permissions or bypass gates.

**Controller workflow (use existing CLI, verify syntax):** `validate`, `status`, `plan`, `next`, `explain`, `doctor`, `claim`, `checkpoint`, `complete`, `fail`, `block`, `recover`, `release` via `node scripts/master-execution-controller.mjs …`. Validate state with `node scripts/validate-master-execution-state.mjs` (or the controller’s validate path as implemented). Respect claims/ownership, approval gates, and fail-closed behavior on unknown/conflicting state. Prefer `next`/`explain` before changing work tied to controller tasks.

**Safety boundaries (non-negotiable):**
- Free-only: no paid APIs/cloud/credits, no unapproved downloads/installs. Unknown cost ⇒ block.
- STOP + kill-switch: enforce before/around side effects (dispatch, media/publish/automation flows, retries/recovery). Many STOP-focused tests exist; preserve them.
- No external live actions (no real publishing, no live OAuth flows, no real payments) unless explicitly approved outside this environment’s normal constraints — default is local/mocked/safe paths only.
- Production deploy/release is out of scope without separate owner approval.

**Evidence discipline:** when doing controller-tracked work, record what was run (commands, outcomes), respect Evidence Contract expectations in repo docs, and do not mark VERIFIED/PASS without sufficient evidence.

## Owner Cockpit — binding design

For all frontend work follow [Owner Cockpit Design](docs/design/OWNER_COCKPIT.md). The owner-approved **Graphite/Navy base with Platinum and Cyan accents** is the visual target (no Dark-Violet design). Six main groups with detail views, exception prioritization, Truth Layer, and permanent STOP/workspace display remain binding. Verify local state before changes, preserve existing behavior, and be able to demonstrate visual/functional acceptance criteria. PNG references are linked from that doc. No production release or changes to existing phase gates implied by UI work alone.
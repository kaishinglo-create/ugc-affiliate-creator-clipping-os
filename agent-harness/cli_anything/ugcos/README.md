# cli-anything-ugcos

Stateful CLI harness for **UGC OS** (Fastify/TypeScript backend + dashboard).

It follows the CLI-Anything pattern: a command-line interface agents can use to operate the real software. This harness calls the **real UGC OS HTTP API** for runtime operations and the **real master-execution-controller.mjs** for controller operations.

## What it wraps (real software)
- UGC OS Fastify API (`/health`, `/ready`, `/api/*`) via HTTP
- `scripts/master-execution-controller.mjs` via `node` (status/validate/plan/next/doctor/explain/claim/checkpoint/complete/fail/block/recover/release/run)
- Local master execution state (`UGC_OS_MASTER_EXECUTION_STATE.json`) read-only inspection
- Local quality gates via Node entrypoints (Termux-safe): typecheck/lint/build/test/controller-validate/controller-selftest
- Local repo metadata (`package.json`, scripts)

## Install

```bash
cd /home/kaishinglo/ugc-affiliate-creator-clipping-os/agent-harness
pip install -e .
```

Verify:
```bash
which cli-anything-ugcos
cli-anything-ugcos --help
```

## Stateful session
Session is stored as JSON (default `~/.ugcos-cli/session.json`, override with `--session-file` or `UGCOS_SESSION_FILE`).

```bash
cli-anything-ugcos session set --base-url http://127.0.0.1:3000 --workspace-id <ws> --token <jwt>
cli-anything-ugcos --json session show
```

## Command groups
- `session` — show/set/clear persisted session
- `health`, `ready`, `status` — server/session status
- `auth` — login/me/logout against real API
- `get` — common resources (jobs, workflows, approvals, integrations, products, etc.)
- `api` — generic real API call (`GET/POST/PUT/PATCH/DELETE <path>`)
- `controller` — run real master execution controller (including explain/claim/checkpoint/complete/fail/block/recover/release) and read local state/blockers
- `quality` — run local quality gates via Node entrypoints
- `repo` — repo info / run npm scripts

## Master A-Z workflow examples

```bash
# inspect next executable task
cli-anything-ugcos --json controller next --repo-root /home/kaishinglo/ugc-affiliate-creator-clipping-os
cli-anything-ugcos --json controller explain A-001 --repo-root /home/kaishinglo/ugc-affiliate-creator-clipping-os

# read-only local state summary
cli-anything-ugcos --json controller state --repo-root /home/kaishinglo/ugc-affiliate-creator-clipping-os
cli-anything-ugcos --json controller blockers --repo-root /home/kaishinglo/ugc-affiliate-creator-clipping-os

# run quality gates (Termux-safe node entrypoints)
cli-anything-ugcos --json quality list
cli-anything-ugcos --json quality run typecheck --repo-root /home/kaishinglo/ugc-affiliate-creator-clipping-os
```

## JSON mode
Use `--json` for agent consumption:
```bash
cli-anything-ugcos --json get jobs
cli-anything-ugcos --json controller status
```

## Notes
- API commands require a running UGC OS server.
- Controller commands require Node and the repo present locally.
- Mutating controller commands change real master execution state; use intentionally.
- No secrets are printed in full; tokens are masked in `session show`.

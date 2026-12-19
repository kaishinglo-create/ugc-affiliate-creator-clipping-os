---
name: "cli-anything-ugcos"
description: "Stateful CLI harness for UGC OS - operate the real UGC OS Fastify API and local master-execution-controller via command line."
---

# cli-anything-ugcos

A stateful CLI harness for **UGC OS** (`ugc-affiliate-creator-clipping-os`). It talks to the real running UGC OS server over HTTP and invokes real local controller scripts.

## Prerequisites
- Python 3.10+
- UGC OS repo available locally (for controller commands)
- Node.js >= 22 for controller commands
- A running UGC OS server for API commands (`npm run dev` / `npm start`)

## Install
```bash
cd agent-harness
pip install -e .
```

## Usage

```bash
# help
cli-anything-ugcos --help

# interactive REPL (default when no subcommand)
cli-anything-ugcos

# session
cli-anything-ugcos session set --base-url http://127.0.0.1:3000 --workspace-id <id>
cli-anything-ugcos session show
cli-anything-ugcos --json session show

# health/status
cli-anything-ugcos health
cli-anything-ugcos ready
cli-anything-ugcos status

# auth (calls real /api/auth/*)
cli-anything-ugcos auth login --email user@example.com --password '...'
cli-anything-ugcos auth me

# resources (real API)
cli-anything-ugcos --json get jobs
cli-anything-ugcos --json get workflows
cli-anything-ugcos --json get approvals

# generic API call
cli-anything-ugcos --json api GET /api/system/status
cli-anything-ugcos --json api POST /api/tasks --data '{"title":"demo"}'

# master controller (real local tool)
cli-anything-ugcos controller status
cli-anything-ugcos controller next
cli-anything-ugcos controller plan
cli-anything-ugcos controller validate
cli-anything-ugcos controller doctor
cli-anything-ugcos controller explain A-001
cli-anything-ugcos controller state          # read-only local state summary
cli-anything-ugcos controller blockers        # read-only blocked tasks
cli-anything-ugcos controller claim A-001 --actor agent
cli-anything-ugcos controller checkpoint A-001 --note "..."
cli-anything-ugcos controller complete A-001 --evidence docs/... 
cli-anything-ugcos controller fail A-001 --reason "..."
cli-anything-ugcos controller block A-001 --reason "..."
cli-anything-ugcos controller recover A-001 --note "..."
cli-anything-ugcos controller release
cli-anything-ugcos controller run <any-controller-args...>

# local quality gates (Termux-safe node entrypoints)
cli-anything-ugcos quality list
cli-anything-ugcos quality run typecheck
cli-anything-ugcos quality run lint
cli-anything-ugcos quality run test

# repo info
cli-anything-ugcos repo info
```

## Agent guidance
- Always use `--json` for machine-readable output.
- Use `session set` to configure base URL/token/workspace before API calls.
- Check exit codes (0 success, non-zero failure).
- Controller commands execute the real `scripts/master-execution-controller.mjs` via Node.
- Mutating controller commands (`claim/checkpoint/complete/fail/block/recover/release`) change real controller state; use only when intended.
- `controller state`/`controller blockers` are read-only local inspections of `UGC_OS_MASTER_EXECUTION_STATE.json`.
- Quality gates use Node entrypoints (works in Termux environments where `.bin` may be non-executable).
- Do not invent credentials; use environment-provided tokens/passwords.

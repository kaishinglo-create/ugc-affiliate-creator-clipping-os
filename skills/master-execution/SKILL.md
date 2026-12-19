---
name: master-execution-runbook
description: Runbook for UGC OS Master Execution (A–Z) using the existing master controller, safety rules, and evidence discipline.
---

# Master Execution Runbook (UGC OS)

Use this when working on controller-tracked tasks in this repo.

## Sources of truth
- `UGC_OS_MASTER_EXECUTION_STATE.json`
- `scripts/master-execution-controller.mjs`, `scripts/master-execution-controller.selftest.mjs`, `scripts/validate-master-execution-state.mjs`
- `UGC_OS_MASTER_COMPLETION_PLAN.md`, `UGC_OS_PHASE_TRACEABILITY_MATRIX.md`, `UGC_OS_DEPENDENCY_GRAPH.md`, `UGC_OS_BLOCKER_REGISTER.md`
- `docs/audit/master-a-t/`, `docs/audit/phase-a-c/`, `docs/completion/master-a-t/`, `docs/planning/`, `docs/design/`

## Controller commands (verify in script if unsure)
Run from repo root:
- Validate: `node scripts/validate-master-execution-state.mjs`
- Controller: `node scripts/master-execution-controller.mjs <cmd>` (common: `status`, `plan`, `next`, `explain <TASK_ID>`, `doctor`, `claim ...`, `checkpoint ...`, `complete ...`, `fail ...`, `block ...`, `recover ...`, `release ...`)

Workflow: `validate` → `next`/`explain` → (claim if needed) → implement+test → `checkpoint`/`complete` or `fail`/`block`. Respect claims, approval gates, fail-closed on unknown/conflicting state.

## Non-negotiable safety
- Preserve worktree; no destructive git, no push/merge/deploy/prod changes.
- Free-only: no paid APIs/credits/downloads/installs without approval; unknown cost => block.
- STOP/kill-switch enforced around side effects (dispatch, media, publish, automation, retries/recovery). Do not weaken STOP tests/gates.
- No external live actions (real publishing/OAuth/payments) by default.
- No weakening tests or fabricating evidence. Fix root causes.

## Evidence (minimum)
For controller-tracked work, record: task/requirement IDs, files changed, commands run, exit codes/results, evidence paths, risks. Do not mark VERIFIED/PASS without sufficient evidence.

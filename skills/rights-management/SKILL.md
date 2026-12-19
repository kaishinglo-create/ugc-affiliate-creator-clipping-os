---
name: rights-management
version: 1.0.0
status: LOCAL_SIMULATED_ADAPTER
---
# rights-management

Provider abstraction: local simulated adapter only; no external paid call.
Input: JSON object with workspaceId, taskId and task-specific parameters.
Output: JSON object with status, simulated=true, provider, estimatedCostCents, evidence.
Permissions: local filesystem within workspace scratch; no network by default.
Error handling: INVALID_INPUT, PROVIDER_NOT_CONFIGURED, BUDGET_UNKNOWN -> fail closed.
Cost check: estimatedCostCents=0 for simulated adapter; real provider costs UNKNOWN until configured.
Assigned agents: content-producer, quality-controller, api-auditor.
Tests: tests/missing-skills.test.ts.
Evaluation: contract validation + simulated task round-trip; no live model claim.

# UGC OS Master Completion Plan (A–T)

**Status:** ACTIVE / EVIDENCE-BASED (created 2026-12-09, local worktree)
**Branch:** `feature/dashboard-pixel-perfect-reference` @ `5a8cd3e49ea10bc30e6b090ac4c8092d03c4db57` (dirty WIP preserved)
**Sources (repo):** `docs/autonomous-build/STATE.md`, `ACCEPTANCE.md`, `DECISIONS.md`, `PHASE-23.md`, `PHASE_H_*`, `PHASE_I_*`, `docs/design/OWNER_COCKPIT.md`, `docs/testing/evidence/*`, code/tests in worktree. Historical phase definitions A–K/L/M/N/R/T are partially reconstructed from STATE/PHASE docs; where not explicitly documented, status is marked UNKNOWN/NOT_VERIFIED (no invented history).

## Global gates (must remain true)
- Preserve existing WIP; no push/merge/deploy/prod; no secrets; no paid resources.
- STOP fail-closed, workspace isolation, RBAC, audit, free-only enforcement.
- No fake data/tests/pass claims. Unknown stays unknown.

## Phase map (A–T)

| Phase | Scope (reconstructed) | Current status | Evidence / notes | Next action |
|---|---|---|---|---|
| A | Baseline/local app foundation | PARTIAL/VERIFIED historical | `STATE.md`, `ACCEPTANCE.md` Phase 1-2 | Re-verify against current worktree/gates |
| B | Core workflows/API/UI baseline | PARTIAL | STATE history, smoke 18/18 routes render | Full API contract/wiring audit |
| C | Automation/jobs/orchestration | PARTIAL | jobs/orchestration modules + tests exist; not fully re-verified this run | Run full gates |
| D | Product workflows (Affiliate/Creator/Clipping/KDP shells) | PARTIAL | routes/views exist; KDP planned | Per-area fullstack acceptance |
| E | Release/readiness hardening | PARTIAL | prior phases in STATE; CI/preview evidence external | Full local gates + evidence |
| F | Observability/health/incident | PARTIAL | Phase J/K/L refs in STATE | Re-verify |
| G | Security/governance baseline | PARTIAL | STOP/auth/RLS/workspace checks exist; P0.3 PRs #127/#128 | STOP full caller/race revalidation |
| H | Prep/architecture hardening | PARTIAL | `PHASE_H_*` docs | Traceability audit |
| I | Self-healing/improving/security governance design | IMPLEMENTED_UNVERIFIED (docs+code mixed) | `PHASE_I_*` docs | Map doc claims to code/tests |
| J | Health/Incident monitor | PARTIAL | STATE mentions Phase J | Verify endpoints/UI/tests |
| K | GitHub/local integration | PARTIAL | STATE mentions Phase K | Verify |
| L | Self-learning (local) | PARTIAL | STATE Phase L in_progress/abnahme notes | Verify real learning loops + safety |
| M | Creator business (phase prep/impl) | NOT_STARTED/PARTIAL | STATE: Analyse abgeschlossen, Implementierung nicht gestartet | Define tasks/contracts |
| N | Clipping/Creative Studio | PARTIAL | clipping routes exist; full E2E unknown | Fullstack audit |
| O | Financial intelligence | NOT_STARTED/UNKNOWN | not evidenced in this run | Reconstruct from repo docs |
| P | Hardware/models | PARTIAL | local Ollama/runtime pieces exist | Verify runtime/model mgmt |
| Q | Mobile company control | PARTIAL | mobile nav/responsive partial | Responsive 5-viewports x 18 |
| R | Amazon KDP business | PARTIAL/PLANNED | KDP UI marked GEPLANT; no full business backend evidenced | Build per contract, keep honest |
| S | Cross-business intelligence | NOT_STARTED/UNKNOWN | not evidenced | Reconstruct/plan |
| T | Production readiness | BLOCKED (gates/owner approval) | visual owner approval missing; full gates incomplete | Complete gates + owner review |

## Dashboard (current critical path)

| Task-ID | Status | Notes |
|---|---|---|
| DASH-A01-A04 | PARTIAL | Geometry improved; no full reference delta matrix. |
| DASH-B01-B06 | PARTIAL / PASS B IMPLEMENTED_WITH_OPEN_ISSUES | Stagnation 13.558%/22.725 (same mask). No owner acceptance. |
| DASH-C-VIS-01..07 | NOT_STARTED | Component-by-component Pass C pending. |
| DASH-D-VIS | NOT_STARTED | Pass D pending. |
| DASH-C01-C18-SMOKE | VERIFIED_PASS (smoke) | 18/18 routes render, 0 page errors, 0 API 5xx, 1 console error = expected initial 401 before auth. |
| DASH-C01-C18-FULL | NOT_STARTED | Per-view API contract/RBAC/isolation/actions/empty/error/responsive evidence missing. |
| DASH-D01 | NOT_STARTED | Wiring matrix missing. |
| DASH-D02 | NOT_STARTED | Role/STOP/workspace browser matrix missing. |
| DASH-D03 | PARTIAL | `stopPathExists()` fail-closed added; `tsc --noEmit` exit 0; full caller/race/worker/scheduler revalidation pending. |
| DASH-D04-D07 | NOT_STARTED | Full gates/responsive/reports/final package missing. |

## Immediate next executable tasks
1. Build reference delta matrix (1672x941) for command-center components and map to Pass C fixes.
2. Execute Pass C (C-VIS-01..07) with real data/unknown states; produce pass-c evidence set.
3. Execute Pass D; produce pass-d evidence set.
4. Run full D01 wiring matrix and C01-C18 fullstack per-view audits.
5. Run full gates (clean install/prisma validate/tsc/eslint/build/full vitest/playwright/secret/dependency audit) and record exit codes.
6. Complete STOP full revalidation (callers, races, worker/scheduler/browser runtime, restart/resume).
7. Continue A–T reconstruction + implementation by dependency.

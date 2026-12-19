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

## Phase A–C Audit Integration (2026-12-09)
- Detailed A-C audit artifacts: `docs/audit/phase-a-c/` (01-10 + `05-PHASE-A-C-GAP-REGISTER.json` + `AUDIT_EXECUTION_STATE.json`).
- Master execution state now includes requirement-level A-001..A-012, B-001..B-010, C-001..C-009 (replaces coarse A-BASELINE/B-CORE/C-AUTOMATION). Validator PASS.
- Immediate P0 sequence: fix browser-gateway STOP contract (`BLK-AC-001`) -> STOP caller/race matrix (`BLK-AC-002`) -> D01 contract/wiring matrix (`BLK-AC-003`) -> targeted jobs/orchestration/workflows/scheduler/publishing suites -> full gates.

## Remotion Video Production Engine (cross-phase, PROPOSED)

- **Status:** PROPOSED — machine-readable draft in `docs/planning/REMOTION_ROADMAP_PROPOSAL.json` (`PROPOSED_NOT_ACTIVE`). No master-state activation in this repair cell; activation needs a separate controller/owner decision (see BLK-REM-001 in `UGC_OS_BLOCKER_REGISTER.md`).
- **No new phases U–Z.** P1–P7 are a cross-phase workstream mapped onto existing primary phases: **P1/P2/P3 → N, P4 → C, P5 → D, P6 → G, P7 → T**. Global gates above remain unchanged.
- All draft tasks are `NOT_STARTED` with `evidence: []` — no completion is claimed here.

| Remotion stage | Draft task | Primary phase | Bulk | Priority | Hard dependencies | Scope (short) | Status |
|---|---|---|---|---|---|---|---|
| P1 Discovery | MT-055 | N | B19-REMOTION-VIDEO-PRODUCTION-ENGINE | P1 | — (soft inputs only: MT-040, MT-004, P-HARDWARE) | Architecture inventory, FFmpeg-vs-Remotion boundary, license/free-only assessment, runtime facts, agent-skills review, integration points, design-token source (F-11) | NOT_STARTED |
| P2 Local PoC | MT-056 | N | B19-REMOTION-VIDEO-PRODUCTION-ENGINE | P1 | MT-055 | Isolated local render in `my-video/`: 30s trailer, 1920x1080, 30 fps, 900 frames, MP4; design tokens + Inter; released assets only; visionary scenes marked as concept | NOT_STARTED |
| P3 Templates | MT-057 | N | B19-REMOTION-VIDEO-PRODUCTION-ENGINE | P1 | MT-056 | Reusable templates (trailer, affiliate, shorts, faceless, clipping, book trailer, subtitles, intro/outro, CTA, data visualization) in 16:9 / 9:16 / 1:1 | NOT_STARTED |
| P4 Integration | MT-058 | C | B19-REMOTION-VIDEO-PRODUCTION-ENGINE | P1 | MT-057, MT-060, MT-048, MT-004 | Local render-job contract on durable queue/worker/workflow: parameters, status, progress, errors, output paths, timeouts/retries/idempotency, safe workspace paths, audit + approval hooks | NOT_STARTED |
| P5 Studio | MT-059 | D | B19-REMOTION-VIDEO-PRODUCTION-ENGINE | P2 | MT-058 | Video Studio views on existing frontend: preview, template/asset selection, configuration, timeline, queue/export QA, approval handover; real local data only | NOT_STARTED |
| P6 Security & Governance | MT-060 | G | B19-REMOTION-VIDEO-PRODUCTION-ENGINE | P0 | MT-056, MT-001, MT-002 | STOP fail-closed caller matrix for the render path (start/retry/resume/scheduler/worker), workspace isolation, approved paths only, free-only execution, no controller bypass | NOT_STARTED |
| P7 Verification | MT-061 | T | B18-QUALITY-GATES-RELEASE | P1 | MT-058, MT-059, MT-060 | Evidence package: MP4 artifact, render command, measured duration/CPU/RAM/size/resolution/frames, quality review, failure paths, gate results, license assessment, changed files, open blockers | NOT_STARTED |

Design tokens `#060813/#15182A/#9164FA/#A855F7/#C084FC/#34D399/#FFFFFF` plus Inter are recorded as a **user specification** until MT-055 evidences an authoritative repo source (BLK-REM-005). MT-061 stays in existing bulk B18 (gate-task precedent); MT-055..MT-060 form new bulk B19.

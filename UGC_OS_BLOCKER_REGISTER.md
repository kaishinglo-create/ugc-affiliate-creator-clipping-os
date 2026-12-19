# UGC OS Blocker Register

**Generated:** 2026-12-09

| ID | Severity | Phase/Task | Blocker | Evidence | Impact | Unblock action | Owner |
|---|---|---|---|---|---|---|---|
| BLK-001 | HIGH | T / DASH-B06 | Visual delta remains 13.558% / 22.725 (same mask) vs reference; no owner visual acceptance | `command-center-pass-b-final-metrics.json` | Dashboard not visually accepted | Execute Pass C/D using delta matrix; get owner review | Codex/OpenCode + Owner |
| BLK-002 | HIGH | D / DASH-D01 | Wiring matrix not complete (frontend->API->service->DB/runtime->audit) | no matrix artifact yet | Cannot claim fullstack completeness | Build matrix from routes/UI/tests | Codex |
| BLK-003 | HIGH | D / DASH-C01-C18-FULL | Only smoke evidence exists; no per-view fullstack RBAC/workspace/action/error/contract evidence | `c01-c18-smoke-results.json` | Functional acceptance incomplete | Run per-view audits with real auth roles/workspaces | Codex |
| BLK-004 | HIGH | G / DASH-D03 | STOP security revalidated only partially (unit test + tsc) | `src/stop-gate.ts`, test pass | Cannot claim full fail-closed coverage | Audit all callers; test races/workers/scheduler/restart/EPERM/EIO | Codex |
| BLK-005 | MEDIUM | D/Q | Responsive matrix 18 views x 5 viewports missing | none | Responsive acceptance incomplete | Capture matrix | Codex |
| BLK-006 | MEDIUM | D | Full quality gates not run (full eslint/build/vitest/playwright/prisma validate/secret/dependency audit) | partial gates only | Release confidence incomplete | Run and record exits | Codex |
| BLK-007 | MEDIUM | R | Amazon KDP end-to-end business flow not implemented (UI marked GEPLANT) | dashboard/business/kdp views | KDP incomplete | Implement contracts/workflows/tests | Codex/Product |
| BLK-008 | MEDIUM | M/N/O/S | Creator/Clipping/Financial/Cross-business phases not fully evidenced/implemented | STATE/traceability matrix | Master plan incomplete | Reconstruct and execute by dependency | Codex |
| BLK-009 | LOW | G | Initial 401 console error before auth appears in smoke | smoke consoleErrors | Expected noise if pre-auth; must stay classified | Keep auth bootstrap flow; ensure no post-auth 401s | Codex |
| BLK-010 | INFO | ENV | Full CI/preview/deploy not executed locally | policy | External production confidence limited | Run in CI/staging when approved | Owner/CI |

## Closed this run
| ID | Was | Evidence |
|---|---|---|
| CLD-001 | CSP inline-style violations in dashboard/app JS | CSP smoke after fix: 0 CSP violations, only expected initial 401 pre-auth |
| CLD-002 | TS blocker for missing `stopPathExists` export | `tsc --noEmit` exit 0; stop-gate test pass |
| CLD-003 | Command-center runtime render break (`campaignCard/empty/systemStatusPanel`) | overview renders; realfullstack screenshots captured |

## Phase A–C Audit Blockers (2026-12-09)
| ID | Severity | Phase/Task | Blocker | Evidence | Impact | Unblock action | Owner |
|---|---|---|---|---|---|---|---|
| BLK-AC-001 | P0 | C-003/G | Browser gateway STOP enforcement mismatch: click/navigate returns ok under STOP | `tests/browser-gateway-stop.test.ts` FAIL (1/1), `docs/audit/phase-a-c/07-PHASE-A-C-TEST-REPORT.md` | External/browser side effects may bypass STOP | Fix/align browser-gateway STOP contract; rerun stop-gate+browser-gateway+caller matrix | Codex |
| BLK-AC-002 | P0 | C-003/C-006/C-007 | Full STOP caller/race matrix not revalidated across jobs/workflows/orchestration/engine/publishing/media/discovery/providers/browser | `docs/audit/phase-a-c/08-PHASE-A-C-SECURITY-REPORT.md` | Hidden side-effect bypass risk | Execute side-effect caller/race matrix with evidence | Codex |
| BLK-AC-003 | P0 | B-007 | Frontend-backend contract integrity not fully verified; historical drift risk (clipping/media) | `docs/audit/phase-a-c/02-PHASE-B-DEEP-AUDIT.md` | Broken business flows / false UI actions | Build D01 wiring matrix and per-view contract tests | Codex |
| BLK-AC-004 | P1 | A/B/C | Jobs/orchestration/workflows/scheduler/publishing suites not freshly run in this audit | `docs/audit/phase-a-c/07-PHASE-A-C-TEST-REPORT.md` | Unknown regressions | Run targeted suites isolated and record exits | Codex |
| BLK-AC-005 | P1 | A-004 | Prisma schema valid but has 2 warnings (required relation + SetNull) | `/tmp` not persisted; see `npx prisma validate` exit 0 note in audit report | Possible integrity/modeling issue | Review/fix warnings, rerun validate+migrate status | Codex |

## Remotion Blockers (PROPOSED)

Proposal-scoped blockers for draft tasks MT-055..MT-061 (`docs/planning/REMOTION_ROADMAP_PROPOSAL.json`, `PROPOSED_NOT_ACTIVE`). These block state activation / later stages, not this proposal file itself. Source: `.mece/cell-remotion-r1-audit.md` §7, detailed in R3 §2.5.

| ID | Severity | Phase/Task | Blocker | Evidence | Impact | Unblock action | Owner |
|---|---|---|---|---|---|---|---|
| BLK-REM-001 | P0 | Activation / MT-055..MT-061 (gate MT-060) | Controller has no add-task/add-bulk command (MT-054 precedent) — state activation needs a controller feature or a documented direct-edit exception | MT-054 blocker text in `UGC_OS_MASTER_EXECUTION_STATE.json`; dispatch list in `scripts/master-execution-controller.mjs` (no add-task/add-bulk) | Draft tasks cannot be claimed in the active controller state until an activation path is decided | Owner/orchestrator decision: keep PROPOSED proposal now, activate later via controller feature or documented exception with revision checkpoint + validator rerun | Owner / Orchestrator |
| BLK-REM-002 | P1 | P1 / MT-055 | License/cost UNKNOWN: company-license note (README), `UNLICENSED` package, `@remotion/cloudrun` present — free-only rule (unknown cost blocks) applies until local use is clarified in writing | `my-video/README.md` company-license note; `my-video/package.json` license `UNLICENSED`; `my-video/node_modules/remotion/LICENSE.md` present | No P2/P4 build-out may rely on Remotion until MT-055 records the license/free-only assessment | MT-055 delivers written license + free-only assessment under `docs/audit/` | Owner (license) / MT-055 |
| BLK-REM-003 | P1 | P1/P2 / MT-055, MT-056 | OD-005: any runtime procurement (Chromium for headless render, missing dependencies) needs separate approval; the proposal assumption is that the existing local environment suffices and MT-055 must prove it | OD-005 in `docs/completion/master-a-t/MASTER_OWNER_DECISIONS.json`; free-only rule in `docs/planning/WORKFORCE_MODEL_POLICY.md` | Render runs cannot start if Chromium/FFmpeg/dependencies are missing locally | MT-055 inventories local Node/Chromium/FFmpeg presence without procurement; missing pieces stay blocked pending an OD-005 decision | Owner / MT-055 |
| BLK-REM-004 | MEDIUM | P6 / MT-060 (+ MT-058) | `my-video/` plus the 4 roadmap MD docs and master state are untracked — provenance of existing `node_modules`/skills and commit policy unresolved | `git status --porcelain` shows `?? my-video/` and untracked roadmap docs/state | Audit reproducibility and provenance of the isolated PoC environment are at risk | Owner decides: keep `my-video/` as isolated PoC sandbox or lead it as a UGC-OS module with an import contract (MT-055/MT-058) | Owner |
| BLK-REM-005 | MEDIUM | P1 / MT-055 (+ P2/P5) | Design-token source not found in `docs/design/OWNER_COCKPIT.md` (F-11) and rights for approved recordings/assets not evidenced; tokens `#060813/#15182A/#9164FA/#A855F7/#C084FC/#34D399/#FFFFFF` + Inter currently count as user specification, not repo fact | `.mece/cell-remotion-r1-audit.md` F-11 (grep 0 hits in OWNER_COCKPIT.md); `my-video/src/Composition.tsx` uses a divergent palette | PoC and Studio cannot hard-code tokens/assets until source and rights are evidenced | MT-055 locates the authoritative token source (suspect frontend CSS/JS) and records asset-rights sources | MT-055 / Owner |

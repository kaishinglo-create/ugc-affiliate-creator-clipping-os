# UGC OS Dependency Graph (A–T)

**Generated:** 2026-12-09 (evidence-based, execution controller)

## Core dependencies
- G (Security/Governance/STOP/RBAC/Workspace isolation) -> blocks safe execution of C/D/L/M/N/O/R/S/T autonomous actions.
- A/B (baseline/core) -> C/D/E/F.
- D (product workflows) -> M/N/R/O/S business completion.
- P (hardware/local runtime) + G -> L (self-learning) and autonomous workers.
- L + G + P -> AI-CEO/AI-COO safe delegation.
- Q (mobile/responsive) depends on stable D UI contracts.
- T (production readiness) depends on all gates + owner approval + no critical blockers.

## Dashboard critical path
1. CSP/runtime/overflow correctness (done/partial) 
2. Reference delta matrix (required before further visual tuning)
3. Pass C component completion (C-VIS-01..07)
4. Pass D visual refinement
5. C01-C18 fullstack per-view acceptance + wiring matrix
6. D01-D07 full gates (tsc/eslint/build/vitest/playwright/role matrix/responsive/audit)
7. Owner visual approval (separate gate)

## Business dependencies
- Affiliate (D/Radar) baseline exists -> O Financial Intelligence inputs.
- M Creator depends on shared contracts/auth/jobs/storage.
- N Clipping/Creative Studio depends on media/runtime/jobs/storage.
- R KDP depends on product/content/publishing contracts + compliance/approval gates; currently GEPLANT.
- S Cross-business depends on M/N/R/O data contracts.

## Blocked-by rules
- Any STOP fail-closed uncertainty blocks autonomous/job execution.
- Missing workspace isolation/RBAC evidence blocks area signoff.
- Missing real API contract evidence blocks “CONNECTED” wiring status.
- Owner visual approval blocks final dashboard release only, not independent backend/security/gates work.

## Phase A–C Audit Dependency Findings (2026-12-09)
- Critical path confirmed: A-003/A-004 -> A-005 -> A-007 -> B-003/B-005/B-007 -> C-001 -> C-002/C-003 -> C-006/C-007.
- P0 blocker: C-003 STOP fail-closed is BROKEN in current worktree for browser-gateway side effect (`tests/browser-gateway-stop.test.ts` fails); blocks safe B-005/C-006/C-007/T.
- See `docs/audit/phase-a-c/06-PHASE-A-C-DEPENDENCY-GRAPH.md`.

## Remotion Dependency Chain (PROPOSED)

Draft tasks MT-055..MT-061 from `docs/planning/REMOTION_ROADMAP_PROPOSAL.json` (`PROPOSED_NOT_ACTIVE`, all `NOT_STARTED`). Hard dependencies point only at `VERIFIED_PASS` existing tasks (MT-001, MT-002, MT-004, MT-048) and at the own MT-055 chain; PARTIAL tasks (MT-040, N-CLIPPING, P-HARDWARE) are soft inputs only, never hard dependencies.

```
MT-055 (P1, N) ──► MT-056 (P2, N) ──► MT-057 (P3, N) ──► MT-058 (P4, C) ──► MT-059 (P5, D) ──► MT-061 (P7, T)
                                        │
MT-056 ──► MT-060 (P6, G, P0) ──────────┤ (gates MT-058)
MT-001 ──► MT-060                       │
MT-002 ──► MT-060                       │
MT-048 ────────────────────────────────► MT-058
MT-004 ────────────────────────────────► MT-058
MT-058 ────────────────────────────────► MT-061
MT-059 ────────────────────────────────► MT-061
MT-060 ────────────────────────────────► MT-061
```

- Main chain: **MT-055 → MT-056 → MT-057 → MT-058 → MT-059**.
- **MT-060** (P6 security gate, priority P0, dependencies **MT-056, MT-001, MT-002**) is claimable early — right after the PoC — and **gates MT-058**: MT-058 declares dependencies **MT-057, MT-060, MT-048, MT-004**, so no integration work starts before the STOP/workspace gate exists for the render path.
- **MT-061** (P7 verification, bulk B18) depends on **MT-058, MT-059, MT-060** and transitively on MT-055..MT-057; it closes the chain.
- Claim order is enforced by the controller rule that a dependency counts as satisfied only at `VERIFIED_PASS`; a hard dependency on a PARTIAL task would block the chain permanently, which is why MT-040/N-CLIPPING/P-HARDWARE stay soft inputs for MT-055.

### Remotion vs. FFmpeg boundary (PROPOSED, to be fixed by MT-055/MT-058)

- **Remotion** (isolated `my-video/` today; later via the MT-058 job contract): programmatic compositions — generated motion graphics, trailers, template renders, animated subtitles/overlays. Browser-based render; needs its own runtime facts (headless browser, resource limits) assessed in MT-055.
- **FFmpeg** (existing `src/video/clipping.ts`, `src/phase-g-pipeline.ts`, `src/media-composition.ts`): probe, clip cutting/ranking from existing footage, transcode/export, thumbnails, VTT. This stays the clipping/transcode path; Remotion does not replace raw clip cuts.
- One render path only: MT-058 must explicitly decide new job type vs. `PHASE_G_PIPELINE` extension and reuse the existing STOP checks, lease/heartbeat/recovery, workspace-contained paths (`src/media-workspace.ts`), rights checks (`src/media-ingest.ts`), and release/quality model (`src/media-release.ts`) instead of growing a second, undocumented render pipeline next to FFmpeg.

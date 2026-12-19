# SYNC-011 HANDOFF (prepared by SYNC-010.2)

## Baseline
- origin/main: `19dd37ed42e1e6adf101832fb0823d3d7d67c649`
- Canonical integration base: `integration/ugc-master-canonical-sync-001` @ `4b2b39ab0799c652d65db042952a580b4c82a1e6` (base=origin/main + merge orchestrator + evidence commits)
- Orchestrator source: `integration/orchestrator-v32-20261216T2105Z` @ `905235ee2676fa8c9d842e7d766848268cfdbc38`
- Cockpit source: `feature/dashboard-pixel-perfect-reference` @ `5e8f8a40f8762f2e4160d148aabaa8f57f7bca0f`

## Owner authorization
- O1-O9 documented in `OWNER-AUTHORIZATION-SYNC-010.2.md` (export/license/local-keep/generated-exclude/persistent-evidence/canonical-integration/package+schema semantic merge/RB-08 separate/T-PROD separate).

## Relevant backup branches (exact SHAs)
See `CANONICAL-INTEGRATION-INDEX.json` / `PUSHED-BRANCHES.json`. Key integration candidates:
- backup/ugc-smart-setup-sync-007 @ 8141f17775072edcedcde0d3f8a0552ca38c1a46
- backup/ugc-hyperframes-budget-sync-008 @ 32a5d0235a66f3e3d3323d4b059737c2f86b2b6d
- backup/ugc-hyperframes-closure-sync-008-1 @ 92c96fa4869f14bda79f4f658ee1319d833d02bd
- backup/ugc-owner-cockpit-sync-009-b1 @ 92949f92a9c68c37480d8640931c929c60a9f193
- backup/ugc-owner-cockpit-closure-sync-009-1 @ afb0a550a4c83ae038343fad9767ab7b3bd3ba40
- backup/ugc-cell-a-sync-010 @ 5b4806b3028ebb25045fd5f26899c6074cbd4aad
- backup/ugc-cell-f-sync-010 @ b8840dc6e75274981fd4effb4fac8c742c51a58d
- backup/ugc-unknown-resolved-sync-010 @ e31164ad8e0ed59a9f0bacf4611fee6c5d9e6e2e
- backup/ugc-my-video-source-sync-010-2 @ 7e54b3bcfadd70c0b50d91a19ed20b2bf6c888fd (own source/config only)

## Shared conflicts (SYNC-011 input, O7 authorized for isolated semantic merge)
- `package.json` (main vs canonical +167? actually +1 line in stat; cockpit dirty)
- `prisma/schema.prisma` (main vs canonical +167 lines; cockpit dirty)
- Impacted: lockfiles, prisma migrations (8 dirs in Cell A), runtime deps (Remotion/Agnes/ffmpeg), RLS/DB roles/migrations, script contracts.
- Plan: `SHARED-INTEGRATION-CONFLICT-PLAN.md`. No overwrite. No migration execution during 010.2.

## Recommended integration order
1. Isolated integration worktree from canonical.
2. 3-way semantic merge package.json + prisma/schema.prisma (no install, no migration).
3. Apply Cell A backend/migrations/scripts (review against canonical 905235e).
4. Apply Cell F .opencode/tests (review for duplicates/conflicts).
5. Apply unknown-resolved skills/config/infra/agent-harness/.gitignore.
6. Apply cockpit UI packets.
7. Apply Smart Setup / HyperFrames packets with conflict review.
8. Apply my-video source packet (no skills/media with unclear license).
9. `prisma validate`; typecheck/build/tests (existing deps).
10. RLS/STOP guarded regressions on ugc_v32_test (DB guard required).

## Required regressions
- typecheck, build, vitest targeted + full gate (existing deps)
- stop/security suites, workspace-isolation/RLS, media route stop guards
- owner-cockpit contract tests, responsive/role-matrix contracts
- migration validate only (no deploy)

## Known blockers (unchanged)
- O1/RB-01,RB-03: MediaReservation migration no execution path on ugc_v32_test.
- O2: AuditEvent definer grants no execution path.
- RB-08: 2TB external device not present (separate gate). Persistent local backup exists on internal disk.
- T-PROD/RB-09: separate owner gate.
- RB-AUDIT-CRASH-GAP open.
- MT-044/INT-05, browser/PWA partial, 4-business E2E partial.
- 20 large evidence dirs not bulk-published (locally preserved).
- my-video 268 files not remote-exported (license/provenance/generated).

## Rollback
- No main merge performed. All work on isolated backup branches/worktrees.
- Rollback = do not merge candidate branches; keep canonical unchanged.

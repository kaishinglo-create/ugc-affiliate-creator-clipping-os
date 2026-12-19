# OWNER AUTHORIZATION — MEDIA-005

- Owner-Decision-ID: `UGC-OWNER-M11-MEDIA-005`
- Date: 2026-12-19
- Supplements: `UGC-OWNER-M11-CLOSURE-001`
- Recorded by: agent (evidence record only)

## Authorized (explicit)
- Narrow UPDATE policy for `ugc_migrator` on `public."MediaReservation"` ONLY in `ugc_v32_test@127.0.0.1:5432`.
- MediaReservation finalize/release DB contract implementation (test DB only).
- Isolated test migration.
- Staged minimal EXECUTE rights for the two new functions.
- Real PostgreSQL lifecycle/RLS/race/recovery tests.
- Existing browser/PWA and isolated canonical integration preparation authorizations remain valid.

## Not authorized
- Direct runtime table mutation rights.
- Shared role attribute changes / shared role membership changes.
- PUBLIC UPDATE or PUBLIC EXECUTE for new functions.
- RLS bypass / FORCE RLS disable / SUPERUSER / BYPASSRLS.
- Production DB, live/paid actions, commercial HyperFrames execution.
- System/kernel/swap/cgroup changes, killing foreign processes, foreign worktree changes.
- Commit/push/merge/deploy.

## Constraints
- STOP active. DB-Guard before every DB action. Fail-closed on mismatch.
- Max one heavy run at a time. No secrets in logs.

# Media Role Owner Decision Packet (C25)

## Decision needed (concrete)
Choose ONE authorized path to apply the already-authorized MediaReservation finalize/release contract in `ugc_v32_test` only.

## Option 1 (recommended): Run existing migration as ugc_migrator in ugc_v32_test (no role changes)
- **Action:** Owner provides/uses an already-controlled local execution context/credential for role `ugc_migrator` on `ugc_v32_test@127.0.0.1:5432` to run ONLY the prepared SQL (`MEDIA-LIFECYCLE-SQL-PROPOSAL.sql`) after DB-guard.
- **Why:** matches existing object ownership (`reserve_media_buffer` owner ugc_migrator) and policy target (TO ugc_migrator). No new memberships/attributes. No ownership drift.
- **Required rights:** existing ugc_migrator ability to CREATE FUNCTION in public and CREATE POLICY on public."MediaReservation" (table owner is ugc_migrator).
- **Risks:** minimal; limited to test DB and prepared SQL. Rollback via `MEDIA-LIFECYCLE-ROLLBACK.sql`.
- **DB impact:** ugc_v32_test only.
- **Owner authorization needed:** explicit confirmation that using existing ugc_migrator local test-DB credential/context for this single migration is authorized (no role changes).

## Option 2: Adapt contract to ugc_test_migrator owner (NOT recommended without explicit auth)
- **Action:** change function owner target and policy TO ugc_test_migrator (or create as ugc_test_migrator) and adjust grants accordingly.
- **Risks:** ownership drift from existing reserve_media_buffer (ugc_migrator), mixed definer identities, possible policy/privilege mismatch, harder migration compatibility. May require policy naming/semantic adjustment.
- **Requires:** explicit owner authorization changing the MEDIA-005 target role/ownership model.

## Option 3: Dedicated NOLOGIN test function owner role (NOT recommended now)
- **Action:** create/use dedicated NOLOGIN role owning functions.
- **Risks:** requires role creation/membership/ownership changes; exceeds current authorization.
- **Requires:** separate owner authorization.

## Recommendation
**Option 1**. It is smallest, preserves existing ownership contract, requires no role/privilege changes, and stays inside ugc_v32_test.

## Agent action now
- No DDL/DCL applied. No roles changed. Continuing with independent authorized work (audit crash gap, browser/PWA, security, 4-business E2E, canonical prep).

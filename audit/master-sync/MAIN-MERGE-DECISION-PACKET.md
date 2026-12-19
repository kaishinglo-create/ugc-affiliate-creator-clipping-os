# MAIN MERGE DECISION PACKET (C28)

## Recommendation
DO NOT MERGE TO MAIN.

## Reasons
- No canonical sync branch created/pushed.
- Dirty worktree not safely committed.
- O1/O2/O3 execution blocked (no execution path / no 2TB disk).
- RB-AUDIT-CRASH-GAP open.
- MT-044/INT-05 not fully closed.
- Browser smoke failing (profile-name "Not signed in").
- 4-business E2E full acceptance not completed.
- Secret scan on staged content not completed for a push set.
- STOP active; T-PROD not approved.

## Required before main merge consideration
1. Safe selective commit/push of relevant changes (no secrets/noise).
2. Resolve O1/O2 execution path and apply+verify or owner-accepted block.
3. Resolve RB-08 backup target.
4. Close audit crash gap with evidence.
5. Pass browser smoke + 4-business E2E + security matrix.
6. Separate owner approval.

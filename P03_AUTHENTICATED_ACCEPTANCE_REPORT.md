# P0.3 Authenticated Acceptance Report (updated)

- Updated: 2026-12-09T10:06:54.987945Z
- Staging backend: https://ugc-os-staging-backend.onrender.com (LIVE)
- Fix commit (PR #127, draft): 6601a2a28dd43e9b3b6feff97b82e2e8d2f4bb64

## Task 1 — Authenticated role matrix (real HTTP sessions, regular login)
Workspace A: cmxfxx93p000548j20de0semz (p03-qa-a-mxfxx4ws). Workspace B: cmxfxxf7b000h48j275ag16hp (p03-qa-b-mxfxx4ws).
Accounts used from existing /tmp/opencode/p03/creds.json (no passwords/secrets recorded).

| Case | Status | Detail |
|---|---|---|
| login ownerA | PASS | http=200 |
| login adminA | PASS | http=200 |
| login memberA | PASS | http=200 |
| login ownerB | PASS | http=200 |
| baseline ownerA deactivate A | PASS | http=200 |
| baseline ownerB deactivate B | PASS | http=200 |
| baseline A inactive | PASS | http=200 active=false expected=false |
| baseline B inactive | PASS | http=200 active=false expected=false |
| OWNER GET A | PASS |  |
| OWNER ACTIVATE A | PASS |  |
| A active after OWNER activate | PASS | http=200 active=true expected=true |
| OWNER DEACTIVATE A | PASS |  |
| A inactive after OWNER deactivate | PASS | http=200 active=false expected=false |
| ADMIN GET A | PASS |  |
| pre-ADMIN-activate A inactive | PASS | http=200 active=false expected=false |
| ADMIN ACTIVATE A | PASS | http=200 |
| A active after ADMIN activate | PASS | http=200 active=true expected=true |
| ADMIN DEACTIVATE A (must be 403) | PASS | http=403 |
| A still active after denied ADMIN deactivate (no mutation) | PASS | http=200 active=true expected=true |
| MEMBER GET A | PASS |  |
| MEMBER ACTIVATE A (must be 403) | PASS | http=403 |
| A still active after denied MEMBER activate | PASS | http=200 active=true expected=true |
| MEMBER DEACTIVATE A (must be 403) | PASS | http=403 |
| A still active after denied MEMBER deactivate | PASS | http=200 active=true expected=true |
| UNAUTH GET | PASS | http=401 |
| UNAUTH ACTIVATE | PASS | http=401 |
| UNAUTH DEACTIVATE | PASS | http=401 |
| A unchanged after unauth attempts | PASS | http=200 active=true expected=true |
| FOREIGN GET A->B | PASS | http=403 |
| FOREIGN ACTIVATE A->B | PASS | http=403 |
| FOREIGN DEACTIVATE A->B | PASS | http=403 |
| B unchanged after foreign attempts | PASS | http=200 active=false expected=false |
| MANIPULATED/MISSING workspace missing | PASS | get=400 act=400 deact=400 |
| MANIPULATED/MISSING workspace empty | PASS | get=400 act=400 deact=400 |
| MANIPULATED/MISSING workspace nonexistent | PASS | get=403 act=403 deact=403 |
| MANIPULATED/MISSING workspace manipulated-other | PASS | get=403 act=403 deact=403 |
| A unchanged after manipulated ws attempts | PASS | http=200 active=true expected=true |
| B unchanged after manipulated ws attempts | PASS | http=200 active=false expected=false |
| FINAL ensure A active | PASS | http=200 |
| FINAL ensure B active | PASS | http=200 |
| FINAL A STOP ACTIVE | PASS | http=200 active=true expected=true |
| FINAL B STOP ACTIVE | PASS | http=200 active=true expected=true |

## Result
- PASS=42 FAIL=0 BLOCKED=0
- Both workspaces left **STOP ACTIVE** (verified).
- Denied ADMIN/MEMBER/UNAUTH/FOREIGN/missing/manipulated workspace mutations did not alter STOP state (verified after each case).

## Task 2 — SecurityEvent verification
- Owner/Neon confirmed 4 existing SecurityEvents across the new QA workspaces with correct OWNER attribution (pre-matrix).
- Post-matrix DB event readout/fingerprint comparison requires Neon/Render access (ChatGPT to verify independently). No events fabricated.

## Nachtrag 2026-12-12 — P0-CI-002 (authenticated acceptance)
- Login/Signup/Logout im echten Browser-Flow verifiziert: `npm run test:e2e` 10/10 PASS (`docs/testing/evidence/2026-12-12-final/e2e-full.log`).
- Logout-Root-Cause behoben: Body-`data-view` hijackte `[data-action=logout]`; Action-Vorrang + `authMode='login'` im `doLogout()` (`public/app.js`).
- Assistant Open/Close und 6+1 Gruppenvertrag auf allen vier Viewports verifiziert (`docs/testing/evidence/2026-12-12-final/owner-cockpit-visual.log`).
- Keine Produktionssessions, keine externen Live-Calls, STOP unverändert.

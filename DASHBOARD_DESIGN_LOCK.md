# DASHBOARD_DESIGN_LOCK

## Status
- Branch: `feature/dashboard-pixel-perfect-reference` (isolated; no merge/push/deploy)
- Lock date (UTC): 2026-12-09
- Scope: Owner Cockpit dashboard visual lock for pixel-perfect execution checkpoint 2.

## Authoritative references (OWNER-approved repo copies)
| Reference | Path | Dimensions | SHA-256 |
|---|---|---:|---|
| Command Center | `docs/design/owner-cockpit-command-center.png` | 1672 x 941 | `cd6549091633b09d2f85c13ca539de9942086f060a6cc137ea9efa082ea51954` |
| Detail Views / 17 areas | `docs/design/owner-cockpit-detail-views.png` | 1672 x 941 | `1ea985832dc41a7397670f3509ca98edcc87f24140ee32d20308538a6da0ef0f` |

Evidence copies (identical bytes):
- `docs/testing/evidence/dashboard-pixel-perfect/reference-command-center.png` (same SHA-256)
- `docs/testing/evidence/dashboard-pixel-perfect/reference-detail-views.png` (same SHA-256)

## Verification
- Repository references were hash-verified and match the evidence copies byte-for-byte.
- User-reported original references could not be byte-compared outside this workspace; repo copies above are the locked implementation authority for this checkpoint. Any OWNER-provided original differing from these hashes is a visual-acceptance blocker.

## Locked rules
- No creative redesign; preserve layout hierarchy, German labels, nav order, dark/purple visual language, STOP prominence.
- Primary comparison viewport: 1672 x 941.
- Dynamic real data may differ from reference mock numbers; business data must remain real/unknown/empty and never fabricated.
- STOP uses existing backend kill switch; unknown/stale STOP state must not be shown as safe.

# Dashboard Reference Delta Matrix (Pass B-Final baseline)

**Generated:** 2026-12-09
**Reference:** `docs/design/owner-cockpit-command-center.png` (1672x941)
**Actual:** `docs/testing/evidence/dashboard-pixel-perfect/command-center-pass-b-final.png` (1672x941, real fullstack)
**Method:** Playwright `getBoundingClientRect()` on actual render; reference target boxes NOT pixel-measured in this pass (needs overlay/reference measurement). No guessed target values.

| Component | Actual X/Y/W/H | Target X/Y/W/H | Delta | Priority | Notes / next fix |
|---|---:|---:|---|---|---|
| Viewport | 0,0,1672,941 | 0,0,1672,941 | 0 | - | Match |
| Heading block | 250,116,1108,34 | TBD | TBD | P1 | Should align with reference header rhythm; KPI row should visually span full content area above assistant per reference. |
| KPI wrap | 250,158,1108,88.3 | TBD | TBD | P1 | Currently constrained to main column (removed overflow hack); reference shows KPI row spanning main content width. Needs structural grid solution without page overflow. |
| Chart panel | 250,264.3,624.7,190.3 | TBD | TBD | P1 | Ratio/height differs; chart internals simplified. |
| Situation panel | 884.7,264.3,473.3,190.3 | TBD | TBD | P1 | Compacted; 3 status lines visible but style differs from reference. |
| Decisions panel | 250,462.6,505.1,182.7 | TBD | TBD | P1 | Row ratio 0.92/1.08 (decisions/businesses) set; needs reference measurement. |
| Business panel | 765.1,462.6,592.9,182.7 | TBD | TBD | P1 | Wider than decisions (fixed directionally); internal card design differs from reference. |
| Team/agents panel | 250,667.3,362.7,183.3 | TBD | TBD | P1 | Ring/legend simplified. |
| Tasks panel | 622.7,667.3,362.7,183.3 | TBD | TBD | P1 | Simplified. |
| Goals panel | 995.3,667.3,362.7,183.3 | TBD | TBD | P1 | Unknown state neutral (correct), visual differs. |
| Assistant | 1372,249,300,647 | TBD | TBD | P1 | Starts below topbar area; reference alignment needs measurement. Ends at 896. |
| Quick actions | 236,896,1436,45 | TBD (full width) | TBD | P1 | Full-width bar achieved (bottom 941). Icon/spacing differs. |

## Measured quality (same masks/method)
- Pass A: 15.564% / 27.005
- Pass B: 13.395% / 22.128
- Pass B-final: 13.558% / 22.725 (stagnation; IMPLEMENTED_WITH_OPEN_ISSUES)

## Known data-driven/acceptable differences
- Real workspace data is empty/unknown (no fabricated KPIs/tasks/goals/series). Reference mock numbers must not be copied.
- STOP/role/workspace controls remain visible for safety.

## Next measurement step
- Extract reference component bounding boxes by manual/automated template measurement from `docs/design/owner-cockpit-command-center.png` and fill Target/Delta columns before Pass C styling changes.

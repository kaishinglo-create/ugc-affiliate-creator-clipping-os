# DASHBOARD_VISUAL_REGRESSION_REPORT

## References
- Command Center reference: `docs/design/owner-cockpit-command-center.png` (1672x941, SHA-256 `cd6549...1954`)
- Detail reference: `docs/design/owner-cockpit-detail-views.png` (1672x941, SHA-256 `1ea985...ef0f`)
- Reference lock: `DASHBOARD_DESIGN_LOCK.md`

## Captured implementation screenshots (real browser, Playwright Chromium)
Primary (1672x941):
- `docs/testing/evidence/dashboard-pixel-perfect/01-command-center-1672x941.png`
- `docs/testing/evidence/dashboard-pixel-perfect/view-overview-1672x941.png`
- `docs/testing/evidence/dashboard-pixel-perfect/view-decisions-1672x941.png`
- `docs/testing/evidence/dashboard-pixel-perfect/view-business-1672x941.png`
- `docs/testing/evidence/dashboard-pixel-perfect/view-radar-1672x941.png`
- `docs/testing/evidence/dashboard-pixel-perfect/view-youtube-1672x941.png`
- `docs/testing/evidence/dashboard-pixel-perfect/view-clipping-1672x941.png`
- `docs/testing/evidence/dashboard-pixel-perfect/view-kdp-1672x941.png`
- `docs/testing/evidence/dashboard-pixel-perfect/view-agents-1672x941.png`
- `docs/testing/evidence/dashboard-pixel-perfect/view-jobs-1672x941.png`
- `docs/testing/evidence/dashboard-pixel-perfect/view-knowledge-1672x941.png`
- `docs/testing/evidence/dashboard-pixel-perfect/view-system-1672x941.png`
- `docs/testing/evidence/dashboard-pixel-perfect/view-analytics-1672x941.png`
- `docs/testing/evidence/dashboard-pixel-perfect/view-strategy-1672x941.png`
- `docs/testing/evidence/dashboard-pixel-perfect/view-assets-1672x941.png`
- `docs/testing/evidence/dashboard-pixel-perfect/view-api-integrations-1672x941.png`
- `docs/testing/evidence/dashboard-pixel-perfect/view-setup-1672x941.png`
- `docs/testing/evidence/dashboard-pixel-perfect/view-audit-1672x941.png`
- `docs/testing/evidence/dashboard-pixel-perfect/view-help-1672x941.png`

Responsive:
- `docs/testing/evidence/dashboard-pixel-perfect/overview-1920x1080.png`
- `docs/testing/evidence/dashboard-pixel-perfect/overview-1440x900.png`
- `docs/testing/evidence/dashboard-pixel-perfect/overview-768x1024.png`
- `docs/testing/evidence/dashboard-pixel-perfect/overview-390x844.png`

## Comparison artifacts (Command Center, 1672x941)
- Side-by-side: `docs/testing/evidence/dashboard-pixel-perfect/compare-command-center-side-by-side.png`
- 50% overlay: `docs/testing/evidence/dashboard-pixel-perfect/compare-command-center-overlay-50.png`
- Pixel-diff heatmap: `docs/testing/evidence/dashboard-pixel-perfect/diff-command-center-heatmap.png`
- Metrics JSON: `docs/testing/evidence/dashboard-pixel-perfect/comparison-metrics.json`

## Measured result (sampled every 2px)
- Changed samples (>35 abs RGB delta, unmasked): 46021 / 295420 = **15.578%**
- Mean abs RGB delta (unmasked): **26.776**
- Masked dynamic regions (real data/text areas): KPI values, chart labels, assistant copy, team/goal areas. Layout chrome was not masked.

## Region color measurements (avg RGB)
| Region | Ref | Impl | Notes |
|---|---:|---:|---|
| sidebar_bg | [21,20,39] | [14,15,28] | impl darker/less violet |
| main_bg | [30,31,49] | [26,29,44] | close but darker |
| card_bg | [32,41,49] | [39,43,51] | card surfaces differ |
| assistant_bg | [28,29,49] | [24,26,45] | close |
| purple_accent | [69,59,123] | [19,20,31] | major mismatch (active/accent area sampled differently) |
| stop_area | [14,17,33] | [13,14,25] | close dark tone |
| header_bg | [31,33,46] | [14,16,27] | header darker than ref |

## Deviations observed (not pixel-perfect)
- Typography scale/weight/spacing differs from reference (Inter/system fallback; no pixel-matched font metrics).
- Card dimensions/padding/radii and icon sizes not measured to exact parity.
- Header/assistant proportions and some accent colors differ from reference.
- Command Center chart shows honest empty state because no verified time-series exists (real-data constraint) — visually different from reference mock chart.
- Detail views are functional/styled but not proven miniature-by-miniature against `owner-cockpit-detail-views.png`.

## Acceptance
- **Pixel-perfect acceptance: NOT MET.**
- Evidence captured is real (screenshots + diff artifacts) but deviations remain unresolved.

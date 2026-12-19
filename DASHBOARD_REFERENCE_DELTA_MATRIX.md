# Dashboard Reference Delta Matrix (measured actual / reference-visual deltas)

**Generated:** 2026-12-09T16:xxZ (local)
**Reference:** `docs/design/owner-cockpit-command-center.png` (1672x941)
**Actual:** real fullstack render (Playwright, 1672x941, authenticated, no API mock)
**Actual measurement source:** `/tmp/opencode/measure-components.mjs` (getBoundingClientRect)

## Measured actual boxes (1672x941 viewport)

| Component | x | y | w | h | right | bottom |
|---|---:|---:|---:|---:|---:|---:|
| sidebar | 0 | 0 | 236 | 941 | 236 | 941 |
| main | 236 | 0 | 1436 | 941 | 1672 | 941 |
| topbar | 236 | 0 | 1436 | 72 | 1672 | 72 |
| systemBar | 236 | 72 | 1436 | 34 | 1672 | 106 |
| heading | 250 | 114 | 1108 | 34 | 1358 | 148 |
| kpis | 250 | 156 | 1108 | 84.3 | 1358 | 240.3 |
| kpi1 | 250 | 156 | 269.5 | 84.3 | 519.5 | 240.3 |
| kpi2 | 529.5 | 156 | 269.5 | 84.3 | 799 | 240.3 |
| kpi3 | 809 | 156 | 269.5 | 84.3 | 1078.5 | 240.3 |
| kpi4 | 1088.5 | 156 | 269.5 | 84.3 | 1358 | 240.3 |
| chartPanel | 250 | 246.3 | 624.7 | 211.9 | 874.7 | 458.2 |
| situationPanel | 884.7 | 246.3 | 473.3 | 211.9 | 1358 | 458.2 |
| decisionsPanel | 250 | 464.2 | 505.1 | 198.2 | 755.1 | 662.4 |
| businessPanel | 765.1 | 464.2 | 592.9 | 198.2 | 1358 | 662.4 |
| businessCard1 | 773.1 | 505.4 | 136.7 | 92.4 | 909.8 | 597.8 |
| businessCard2 | 918.8 | 505.4 | 136.7 | 92.4 | 1055.6 | 597.8 |
| businessCard3 | 1064.6 | 505.4 | 136.7 | 92.4 | 1201.3 | 597.8 |
| businessCard4 | 1210.3 | 505.4 | 136.7 | 92.4 | 1347 | 597.8 |
| teamPanel | 250 | 686.1 | 362.7 | 179.3 | 612.7 | 865.4 |
| tasksPanel | 622.7 | 686.1 | 362.7 | 179.3 | 985.3 | 865.4 |
| goalsPanel | 995.3 | 686.1 | 362.7 | 179.3 | 1358 | 865.4 |
| assistant | 1372 | 254 | 300 | 642 | 1672 | 896 |
| quickActions | 236 | 896 | 1436 | 45 | 1672 | 941 |

## Delta/priorities (reference visual comparison from owner review + pass-b-final overlay/heatmap)

| Component | Actual | Reference target (visual) | Delta / issue | Priority | Planned fix |
|---|---|---|---|---|---|
| KPI row | ends at x=1358 (main column only) | spans full content width above assistant | structural: KPIs constrained to main column after overflow fix | P1 | Restructure layout so KPI row spans content width while assistant starts below KPI row; no page overflow |
| Heading | compact "Heute im Überblick" | large greeting/date in header; command heading minimal | typography/structure mismatch | P1 | Pass D header refinement (keep real date/greeting) |
| Chart panel | 624.7x211.9 | wider, taller chart with visible axes/plot styling closer to reference | style/spacing/plot treatment | P1 | Pass C-VIS-01: toolbar, grid/axis/legend spacing, stable empty-state geometry |
| Situation panel | 473.3x211.9 | compact 3 rows with icons and aligned chevrons | style details | P1 | Pass C-VIS-02: row spacing/icons/text truncation discipline |
| Decisions panel | 505.1x198.2 | narrower than business row in reference | ratio improved but not reference-measured | P1 | Pass C-VIS-03: adjust ratio/row layout |
| Business panel/cards | 4 cards 136.7x92.4 | 4 cards wider/taller, stronger icon/value layout | card proportions/typography | P1 | Pass C-VIS-04: card padding/icon/value/status layout |
| Team panel | 362.7x179.3 | ring larger with legend | ring/legend scale | P1 | Pass C-VIS-05: ring size/legend spacing |
| Tasks panel | 362.7x179.3 | compact task rows/progress | content/style | P2 | Pass C-VIS-06: row density/icons |
| Goals panel | 362.7x179.3 | neutral unknown state + goal bars | unknown state already neutral | P1 | Pass C-VIS-07: keep neutral unknown, align layout |
| Assistant | 300x642, top 254 bottom 896 | aligned to chart row top and bottom aligned to lower cards | close but not reference-locked | P1 | Pass D: fine alignment and internal spacing |
| Quick actions | full width 1436x45 bottom 941 | full-width row under panels/assistant | position ok; style differs | P2 | Pass D: button proportions/icons/label spacing |

## Measurement limits / honesty
- Target x/y/w/h were not pixel-extracted from the reference PNG in this pass (no image-analysis toolchain installed). Actuals are measured. Deltas above are based on measured actuals + owner review + overlay/heatmap evidence.
- No fake target numbers added.

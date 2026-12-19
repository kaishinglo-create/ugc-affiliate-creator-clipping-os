# DASHBOARD_COMPONENT_INVENTORY

## Shell (implemented)
- Left sidebar / brand / workspace label: `public/index.html` + `.sidebar`, `.brand`, `.nav-label`.
- 6 navigation groups with German labels (reference structure): Kommandozentrale, Freigaben, Geschäftsbereiche, Betrieb, Wissen & Assistent, Governance.
- 17 functional area entries + Hilfe & Dokumentation preserved.
- Top bar: greeting, breadcrumb, search input, LIVE/LADEN badge, help button.
- System status strip: workspace, STOP state (AKTIV/NICHT AKTIV/UNBEKANNT), DB/system state, STOP control buttons, Systemkontrolle link, assistant toggle.
- Main page container: `#page`.
- Quick actions: Freigaben, Agenten, KI-Assistent, Berichte.
- Right assistant panel: avatar, intro, quick compose (opens KI-Chat), quick links, governance note.
- Mobile bottom nav: Cockpit/Freigaben/Business/Betrieb/System.

## Command Center (real-data renderer)
- KPI row (4): Umsatz MTD, Gewinn MTD, Zielerreichung, Aktive KI-Mitarbeiter.
- Geschäftsentwicklung panel + honest empty chart state (no fake series).
- Aktuelle Lage / exception inbox.
- Entscheidungszentrale.
- Geschäftsbereiche cards (UGC Affiliate, Creator Revenue, Clipping, Amazon KDP planned).
- KI-Mitarbeiter summary.
- Aufgaben & Ziele summary + progress unknown state.

## Functional-area views (wired to existing renderers/endpoints where available)
- Übersicht/Command Center: `ownerCockpit.overview()` (real snapshot).
- Analysen & Reports: existing analytics/revenue panels.
- Strategie & Ziele: real summary values + honest unknown goals.
- Entscheidungen: `/api/approvals` list/actions.
- Risiken: `/api/incidents` + `/api/security/events`.
- Publishing & Kalender: existing calendar/publishing view.
- Geschäftsübersicht: real revenue + unknown/planned states.
- UGC Affiliate / Creator Revenue / Clipping: existing domain views.
- Amazon KDP: explicit GEPLANT/UNBEKANNT (no fake data).
- KI-Mitarbeiter: existing agents view.
- Jobs & Prozesse: existing engine/operations/history panels.
- Ressourcen & Assets: `/api/assets`.
- Wissen & Skills: existing knowledge panel.
- KI-Assistent: existing AI chat view.
- Systemkontrolle: existing health/operations/engine/AI panels + STOP note.
- MCP & Integrationen: existing API integration center.
- Einstellungen: existing setup center.
- Audit & Protokolle: `/api/security/events`.
- Hilfe & Dokumentation: static governance/truth rules.

## Known visual gaps (not pixel-perfect)
- Spacing/typography/icon sizing still deviate from reference (see visual regression report).
- Command-center chart is an honest empty state (real-data constraint) rather than reference mock chart.
- Detail views beyond command center use existing functional panels styled by shared system; not all miniature reference details reproduced.

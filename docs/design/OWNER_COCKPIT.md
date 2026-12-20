# Owner Cockpit – verbindliche visuelle Vorgabe für OpenCode

Owner-approved visual references:

- [Reference 1 — Command center](owner-cockpit-command-center.png)
- [Reference 2 — Full dashboard and detail views](owner-cockpit-detail-views.png)

The screenshots specify the visual target. Use verified application data and capabilities for the implemented interface.

## Layout
Desktop: match reference 1: near-black Graphite/Navy canvas, fixed left sidebar (~15% width), top greeting/search/status row, four compact KPI cards, accented line chart and current situation, decisions and four business cards, bottom agent/tasks/goals panels, right persistent collapsible assistant (~20% width), quick actions. Permanent workspace, authoritative STOP, system state and notifications in shell; red STOP remains reachable on every view. Reference 2 defines consistent visual treatment of all detail views. Use Graphite/Navy base with Platinum and Cyan accents (no Dark-Violet design), subtle cyan/platinum borders/glow, rounded cards, compact typography, outline icons, green verified, orange action, red danger, blue running, gray unknown/planned. No decorative status that implies verification. Use CSS tokens and existing assets; no paid fonts or services.

## Navigation
Six primary groups with expandable detail views, preserving all existing functions:
- Kommandozentrale: overview, analyses/reports, strategy/goals.
- Freigaben: decisions, risks, publishing.
- Geschäftsbereiche: overview, Affiliate, Creator Revenue, Clipping, Amazon KDP (planned).
- Betrieb: AI staff, jobs/processes, resources/assets.
- Wissen & Assistent: learning, memory, skills, assistant.
- Governance: system control, MCP integrations, settings, audit/protocols, help.
Mobile: Cockpit, Freigaben, Geschäftsbereiche, Betrieb bottom navigation; other groups reachable via menu; assistant drawer; STOP always accessible; no horizontal overflow.

## Implementation order
1. Inspect actual local branch, git status, existing routes and views; owner reports commit 045b7da, not verified on remote. Preserve local changes. If present, reuse public/index.html, dashboard.css, dashboard.js and existing app.js functionality. Do not overwrite or duplicate runtime.
2. Build shared shell and tokens, then cockpit and each detail view. Preserve existing actions and endpoint contracts. Exception inbox is highest priority, max five KPIs; quiet healthy state only when verified. Show stale/unknown explicitly. Financial values IST/GESCHÄTZT/UNBEKANNT/BLOCKIERT/VERALTET, never fake numbers from reference. No fake agent activity, integrations or live publishing. KDP and AAI features planned until evidence.
3. Reuse workspace auth, STOP, approvals, audit, free-only and existing queue/scheduler. Assistant UI may expose only verified capabilities; voice/computer use planned if absent. Offline read-only, workspace-scoped cache; never allow stale approvals or STOP actions. No paid fallback, no deployment, no publishing, no activation.
4. Acceptance: compare screenshots at 1440/1920 desktop and 390 mobile against both owner references; test all six groups and legacy functions, keyboard/focus/contrast, loading/empty/error/stale states, workspace isolation, STOP backend enforcement, approval integrity, no fabricated data. Run repository lint/typecheck/build/tests and report actual results, screenshot paths, remaining blockers. Do not claim visual acceptance without original references. Update STATE.md. Existing phase gates remain binding; this is a design specification, not authorization for unrelated implementation or merge.

## Ergänzung 2026-12-08 — P0–P3

Bestehende visuelle Referenzen bleiben verbindlich. P0 prüft vier KPI-Karten, feste Sidebar mit sechs aufklappbaren Gruppen, rechten einklappbaren Assistenten, mobile Navigation gemäß obiger Vorgabe, STOP/Workspace und alle bisherigen Funktionen mit echten API-Verträgen. P1 zeigt eine gemeinsame Task-/Action-Sicht auf bestehende Modelle, zunächst read-only. P2 ergänzt evidenzbasierte Ausnahmeentscheidungen und versionierte Kampagnenvorlagen; Aktionen nutzen bestehende Freigaben und Runtime. P3 ist ein optionaler externer Adapter, keine zweite Task-Engine. Status PLANNED / NOT_VERIFIED; keine Implementierungsfreigabe. Details: [Master-Roadmap](../../MASTER_ROADMAP_POST_K.md).

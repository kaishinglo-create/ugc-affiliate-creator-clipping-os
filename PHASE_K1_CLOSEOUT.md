# K.1 — Inventory closeout candidate

Evidence baseline: e3adb2b45e115082d457cefdc3c0e57e594ac14b. Static inventory: PHASE_K_INVENTORY.md. Scope: repository inventory, not production acceptance.

| Function | Classification | Evidence / remaining gate |
|---|---|---|
| Authentication and workspace isolation | Implemented, runtime recheck pending | src/index.ts; tests/auth.test.ts; tests/workspace-isolation.test.ts; K.6 |
| Affiliate attribution and payout | Partial | src/affiliate.ts, affiliate-webhook.ts; external lifecycle K.3 |
| Creator revenue | Partial | src/provider-analytics.ts, analytics-sources.ts; monetary revenue and account attribution K.3 |
| Clipping | Partial | src/phase-g-pipeline.ts, video/clipping.ts, video/subtitles.ts; real media and highlights K.3 |
| Automatic new UGC generation | Missing as complete pipeline | PHASE_K_PREPARATION.md K.3.1 |
| Automated market research and competitor intelligence | Partial, expanded pipeline missing | src/discovery.ts, research-reports.ts, research-scoring.ts; K.3.2–5 |
| Creative A/B and revenue feedback | Complete lifecycle unverified | K.3.6–7 |
| Provider OAuth | Partial | src/api-integration-center/service.ts; state replay correction PR61–62; provider identity and revoke K.2 |
| Account credential storage | Implemented primitives | prisma/schema.prisma; src/publishing-account-credentials.ts; PR60,63–66; account OAuth missing K.2 |
| Account management UI | Partial | public/app.js; PR65; browser recheck K.2 |
| MCP | Partial | src/mcp-client.ts; PR58 hardening; caller permissions and OS isolation K.2/K.6 |
| Agent hierarchy and coding | Partial | src/company-agents.ts, coding-agent.ts, sandbox-policy.ts; autonomous execution K.4 |
| Monitoring and recovery | Implemented repository functions | src/phase-j-capacity.ts, phase-j-history.ts, recovery-engine.ts; real soak/restore K.5 |
| Publishing | Partial; named live targets blocked | src/publishing.ts; identity binding K.2; E2E K.3 |
| SPA | Partial | public/app.js; 15 views at inventory baseline; error states and action coverage K.3/K.8 |
| Governance and free-only | Partial | operational safeguards exist; full verification K.6/K.7 |

## Reproduction gates
In isolated configured test environment: npm run typecheck; npm run lint; npm run build; npm test; npm run test:e2e; npm run qa:full. Inspect Prisma migrations and RLS using non-superuser test roles. Execute media tests with authorized fixtures. No production credentials, publishing or controller startup.

## Closure boundary
Static inventory and gap assignment are consolidated. Full runtime/browser action matrix, detailed RLS review and end-to-end dataflow verification have not been performed in this closeout. Original K.1 acceptance is therefore not fully demonstrated; those gates must be completed or explicitly reallocated by project owner. No production release. STOP remains in force.

## Follow-up (2026-11-29)

Die drei offenen Nachweise wurden anschließend lokal erbracht und in
`PHASE_K1_ACCEPTANCE.md` dokumentiert: RLS-Audit (55 Workspace-Tabellen, 4
dokumentierte Control-Plane-Ausnahmen), Browser-Matrix (23/23 Frontend, 30/30
MECE, 9/9 Playwright) und E2E-Datenfluss (24/24). Damit ist K.1 technisch
abgeschlossen; Produktivfreigabe und externe Live-Verifikation bleiben offen.

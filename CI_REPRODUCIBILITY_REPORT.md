# CI Reproducibility Report (Phase F.3.1)

## Scope

- Repository: kaishinglo-create/ugc-affiliate-creator-clipping-os
- PR: #28
- Branch: sync/remote-into-local
- Initial failed CI run: 45893968358 / job 140166155848
- Latest CI run: 45899331841 (status failure after fixes)

## Actions

- Added CI `API_INTEGRATIONS_MASTER_KEY` (valid Base64, 32 decoded bytes).
- Added CI `MECE_DASHBOARD_TOKEN`.
- Added root dependencies: `undici`, `@modelcontextprotocol/sdk`.
- Installed pilot dependencies: `npm --prefix pilots/api-anything ci`.
- Installed OpenCode CLI in CI.
- Fixed CI `.env` generation.
- Adjusted services doctor media health check.

## Reproducibility gate

- Local targeted regression set after fixes: PASS.
- Full local suite: 284/284 PASS.
- CI rerun after fixes: pending final re-check.

## Conclusion

- Status at time of report: **NOT_READY_TO_MERGE**.
- No merge, deployment, controller start or publishing performed.

## Final verification

- Final CI run: `45904295044`.
- Final CI head: `3887e5f65f82ab75b1dff11c7075f3c57add3289`.
- Final CI conclusion: **success**.
- Local full suite: 68 files, 284 tests PASS.
- Final status: **READY_TO_MERGE** pending explicit approval.

## P0-CI-002 Abschluss — Extended Browser Acceptance (2026-12-12, lokal)

Referenzfehler: GitHub Run `48412379280` (PR #132, `bb4cc58`) — `Extended browser acceptance` failure (Assistant-Opening-Timeout, `groups=7`, mobile `pass=false`).

### Tatsächliche Ursachen (nicht durch Timeout-Erhöhung gelöst)
1. `public/app.js` setzt `document.body.dataset.view`; `wireEvents()` prüfte `[data-view]` vor `[data-action]`. Dadurch wurden Action-Klicks (Logout, Provider-Details) als Navigation interpretiert. Fix: Actions haben Vorrang, `document.body` ist kein View-Target. Zusätzlich `authMode='login'` beim Logout und Session-Epoch-Guards gegen stale In-Flight-Auth-Antworten.
2. Stale Selektoren in Acceptance-Skripten: `#page .heading h1` (Command Center hat `.owner-kpis`), `details.owner-group` inkl. Legacy (kanonisch: 6 Hauptgruppen + 1 Legacy), `.owner-quick` (real: `.quick-actions` mit 6 Buttons), `#owner-assistant button[data-view]` (real: 5 `data-assistant-prompt`), `.owner-legacy` (real: `.owner-group-legacy`), feste Nav-Zahl 17 (real: gruppierte Navigation). Alle Assertions wurden auf den realen kanonischen Vertrag korrigiert, nicht abgeschwächt.
3. CSP: 16 Inline-`style`-Attribute + 2 `.style.display`-Zuweisungen verletzten `style-src 'self'`; ersetzt durch CSS-Utility-Klassen in `public/dashboard.css`. CSP unverändert.

### Verifikation (lokal, alle PASS)
- `npm run test:e2e`: 10/10 → `docs/testing/evidence/2026-12-12-final/e2e-full.log`
- `scripts/owner-cockpit-visual-acceptance.mjs`: 4/4 Viewports (1440×900, 1920×1080, 768×1024, 390×844), `groups=6`, `legacyGroups=1`, `kpis=4`, `businesses=4`, `quickLinks=6`, `assistantLinks=5`, `overflow=false`, `errors=0` → `docs/testing/evidence/2026-12-12-final/owner-cockpit-visual.log`, `visual-artifacts/`
- `npm run verify:frontend`: 23/23 → `docs/testing/evidence/2026-12-12-final/frontend-acceptance.log`
- `npm run verify:mece-browser`: 30/30 → `docs/testing/evidence/2026-12-12-final/mece-browser.log`
- Vitest Final: 165/165 Dateien (14 Batches) → `docs/testing/evidence/full-regression-final-20261212/results.json`
- Controller: `validate` ok (Revision 122), Selftest 31/31 → `docs/testing/evidence/2026-12-12-final/controller-selftest.json`

**Grenze:** Kein neuer GitHub-CI-Run ausgelöst (Freigabegrenze). Lokale Abnahme ist nicht CI_VERIFIED.

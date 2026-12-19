# KDP UI INVENTORY

## Changed
- `public/app.js`
  - Business card: KDP changed from GEPLANT/gray placeholder to FOUNDATION/local (honest, no live data).
  - `kdp()` view replaced with API-backed KDP Studio foundation.
  - `loadData()` loads `/api/kdp/overview` + `/api/kdp/projects`.
  - Click handler: `kdp-create` creates project via POST `/api/kdp/projects`.

## KDP Studio sections (current)
- Header + LOCAL_ONLY/FREE_ONLY/STOP notice (no fake metrics).
- Stats: project count (IST), royalties manual (IST only manual/fixture), STOP status, Amazon connection (NICHT_VERBUNDEN).
- New project form (title/type/language/niche).
- Project table (real API data or empty state).
- Capability status table (honest IMPLEMENTED/NOT_IMPLEMENTED/BLOCKED).
- Foundation area tiles (Research/Manuscript/Cover/Layout/Metadata/Compliance/Owner Review/Royalties) with explicit status.
- Security/Governance note.

## NOT_IMPLEMENTED in UI (explicit)
- Research/Keywords full workflow
- Cover/Illustration generation
- Layout/PDF/EPUB real export
- Amazon connection/publishing
- Real royalties analytics

## Style
- Reuses existing dark-violet/owner-cockpit classes (`panel`, `stats`, `table`, `tag`, `btn`, etc.). No new design system.

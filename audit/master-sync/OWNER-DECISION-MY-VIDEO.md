# OWNER DECISION — my-video (SYNC-010.1)

Status: **OWNER_DECISION_REQUIRED** (no remote export performed)

## Scope inspected
- Source: `/home/kaishinglo/ugc-affiliate-creator-clipping-os/my-video/`
- Total files excluding `node_modules/.git/dist/build/.cache`: **306**
- Total bytes: **10,030,917** (~9.6 MB)
- Local staging: `/tmp/opencode/my-video-source-stage` (temp)
- Local restore verification: **306/306 SHA256 MATCH**

## Composition
| Class | Count | Notes |
|---|---:|---|
| SKILL_DOC_ASSET | 255 | `.agents/skills/remotion-best-practices/**` (Remotion skill/docs/assets copied into project) |
| SOURCE_CODE | 31 | Remotion compositions/templates, `render-poc.mjs`, config TS/JS |
| ASSET_MEDIA | 12 | Owner cockpit PNGs, showcase PNGs, test product png, out renders (png/mp4) |
| CONFIG | 4 | package.json, tsconfig.json, package-lock.json, skills-lock.json |
| OTHER_SOURCE | 3 | .gitignore, .prettierrc, public/assets/test-voice.aac |
| DOC | 1 | README.md |

## Key source files (UGC/Remotion implementation)
- `my-video/src/Root.tsx`, `Composition.tsx`, `UgcOsTrailer.tsx`, `index.ts`, `NewComposition.tsx`
- `my-video/src/templates/*` (20 template files: UGC product/ad/shorts/reels/clipping/book/CTA/etc.)
- `my-video/render-poc.mjs`, `my-video/remotion.config.ts`, `my-video/eslint.config.mjs`
- `my-video/package.json`, `my-video/package-lock.json`, `my-video/skills-lock.json`, `my-video/tsconfig.json`

## Assets / license risk
- `public/owner-cockpit-command-center.png`, `public/owner-cockpit-detail-views.png`, `public/assets/showcase/*` — internal screenshots/assets; confirm publishability.
- `public/assets/test-product.png`, `public/assets/test-voice.aac` — test assets; **license/provenance unknown** (voice file especially).
- `out/*` (morning.png, ugc-os-trailer-frame0.png, smoke-5f-320x180.mp4) — generated renders; not required as source.
- `.agents/skills/remotion-best-practices/**` — third-party Remotion skill content; verify license/redistribution terms before public push.

## Sensitive/secret scan
- No `.env`/secret-named files found in non-node_modules set.
- No secret pattern scan was run over binary media; recommend scan before any remote export.

## Dependencies
- Remotion project (`package.json`/lock present). No installs performed.
- No UGC-OS runtime integration verified by this packet.

## Recommended curated remote package (if approved)
Include: `src/**`, `render-poc.mjs`, `remotion.config.ts`, `eslint.config.mjs`, `package.json`, `package-lock.json`, `tsconfig.json`, `skills-lock.json`, `.gitignore`, `.prettierrc`, `README.md`, selected showcase screenshots with confirmed rights.
Exclude: `node_modules/`, `out/` generated renders (unless needed), `public/assets/test-voice.aac` until license confirmed, `.agents/skills/remotion-best-practices/**` unless license cleared (or keep as separate licensed packet).

## Proposed backup target (after approval only)
- `backup/ugc-my-video-source-sync-010-1` (curated source-only, no node_modules/out/secrets/unlicensed assets)

## Required owner decision
- Approve/deny remote export of curated source-only package.
- Confirm rights for showcase/test assets and voice file.
- Confirm whether Remotion skill docs/assets may be published in this public repo.

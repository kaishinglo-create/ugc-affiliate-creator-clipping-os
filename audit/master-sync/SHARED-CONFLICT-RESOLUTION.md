# SHARED CONFLICT RESOLUTION (SYNC-011)

## package.json — RESOLVED (semantic merge)
- Base: canonical (4b2b39a) package.json.
- Merged in from cockpit dirty overlay: `runner`, `verify:role-matrix`, `verify:c01-c18`, `verify:responsive` scripts.
- Preserved canonical: `contracts:hyperframes:generate` and all existing scripts/deps.
- No dependency version changes. No installs. No lockfile regeneration.

## prisma/schema.prisma — DEFERRED (kept canonical)
- Canonical kept unchanged (1535 lines). Cockpit dirty version differs (1544 lines) with ordering/duplication differences and appears older/misaligned in parts.
- Reason: blind overwrite risks removing canonical models/security-relevant fields. No migration execution authorized.
- Action: 3-way semantic merge required in follow-up isolated pass with schema diff review; then `prisma validate` only.

## src/index.ts — KEPT CANONICAL
- Cockpit exported version not applied; canonical/orchestrator backend preserved.

## Canonical-existing backend src files (Cell A) — NOT OVERWRITTEN
Skipped (28): eslint.config.js, pilots/api-anything/*, src/browser-gateway.ts, src/engine.ts, src/jobs.ts, src/media-composition.ts, src/media-release.ts, src/phase-g-pipeline.ts, src/publishing.ts, src/stop-gate.ts, 8 prisma migration dirs, src/agnes-media.ts, src/agnes-video-service.ts, src/cross-business-margin.ts, src/financial-engine.ts, src/remotion-render.ts, src/remotion-templates.ts, src/revenue-read-model.ts, src/video/media-buffer-policy.ts, src/video/media-buffer-reservations.ts.
Reason: canonical already contains orchestrator-integrated versions; cockpit dirty versions may be older/divergent. Requires file-level 3-way review.

# EXCLUDED FILES REGISTER (SYNC-005)

## Excluded from all commits/pushes
- `.env`, `.env.*`, `.env.test.local`, `.env.migration` (secrets/local config)
- `node_modules/`, `dist/`, caches, temp build artifacts
- DB dumps, browser profiles, session data
- Any file matching obvious private key/token/credential patterns
- Files classified UNKNOWN without manual review

## Not exported due to fail-closed risk/volume
- 655 orchestrator dirty-overlay files (see FULL-IMPLEMENTATION-INVENTORY.json)
- 306 owner-cockpit dirty-overlay files
- Smart Setup / HyperFrames dirty overlays
- 12 stashes were exported as patches only after scan; originals remain local.

## Reason
Safety gate: no secrets, no unreviewed bulk commit.

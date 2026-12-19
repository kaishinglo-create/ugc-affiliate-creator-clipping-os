# PRODUCTION ENGINE COVERAGE (SYNC-011)

| Component | Status in candidate | Notes |
|---|---|---|
| Remotion | PARTIAL_INTEGRATED | my-video own source/config added; remotion adapters/render/templates exist in canonical but cockpit-dirty versions not overwritten; remotion skills not exported (license pending) |
| HyperFrames | NOT_APPLIED | backup branches exist; no merge in this pass |
| Agnes | PARTIAL | agnes scripts/runtime files additive where missing; canonical agnes backend files preserved |
| ClipForge | PARTIAL | clipforge-studio UI added; clipforge adapter copied as additive |
| Media pipeline | PRESERVED_CANONICAL | canonical media/publishing/stop-gate files not overwritten |
| Rendering queue/jobs | PRESERVED_CANONICAL | no queue code overwritten |
| Sandbox/manifest/binary pinning/ffprobe/FREE_ONLY/STOP | PRESERVED (no regression) | no security code removed; no jobs started |

No live rendering started. No new runtime installs.

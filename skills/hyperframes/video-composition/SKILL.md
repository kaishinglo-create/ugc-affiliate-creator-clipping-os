# Video Composition

## Purpose
Generate HTML-based video composition with data attributes for local assets only. Creates the structured HTML layout that HyperFrames will render to video, using local assets from the workspace. No cloud media fetch is performed.

## Prerequisites
- Scene layout from storyboard-scene-planning skill
- Track structure from storyboard-scene-planning skill
- Local assets in workspace/assets/

## Input/Output
- **Input**: `sceneLayout` (object) - Scene layout with start/end times
- **Input**: `trackStructure` (object) - Track organization with data-track-index
- **Output**: `htmlComposition` (string) - Complete HTML string with data attributes
- **Output**: `assetMap` (object) - Mapping of asset paths used in composition

## Schrittfolge mit Budget-Bezug
1. Start with empty HTML document root
2. For each scene in sceneLayout, generate a `<section class="clip" data-start="X" data-duration="Y">` element
3. Add `data-track-index` to each clip based on trackStructure
4. Include local asset references as `data-var-src="assets/..."` and `data-var-text="..."`
5. Root element has `id="root"` and styles for 90% action-safe box
6. Output htmlComposition string and assetMap within budget: maxSteps=10, maxWallSeconds=120

## Fehlerfall / Fail-closed
- If sceneLayout is empty, fail closed with minimal HTML skeleton
- If trackStructure references unknown tracks, assign to track 0 and warn
- If asset paths reference files not in workspace/assets/, fail closed
- All fail-closed conditions produce structured error output

## Schema-Verweise
- Manifest: skills/hyperframes/schemas/skill-manifest.schema.json
- Budget: skills/hyperframes/schemas/skill-budget.schema.json
- Permissions: skills/hyperframes/schemas/skill-permissions.schema.json

## Fail-closed Abschnitt
This skill always fails closed: missing or invalid inputs produce structured error output, never partial HTML generation. Asset path validation against workspace/assets/ is strict. No network requests or cloud services are used. Output is strictly limited to local workspace assets.
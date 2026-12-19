# Quality Check

## Purpose
ffprobe/lint/snapshot locally. Fail-closed bei Mismatch. Validates generated output against HyperFrames contract rules and local asset integrity. No external validation services are used.

## Prerequisites
- Candidate output (HTML or video) in workspace
- Reference contract rules from HyperFrames documentation

## Input/Output
- **Input**: `candidateOutput` (object) - Paths to HTML video candidate and optional reference video
- **Output**: `qualityReport` (object) - Validation results with pass/fail status and details
- **Output**: `validationErrors` (array) - List of any contract violations or mismatches

## Schrittfolge mit Budget-Bezug
1. Use ffprobe to validate any video/media metadata (duration, codec, dimensions)
2. Run lint check on HTML output against HyperFrames contract rules (data-attributes, class names, timeline constraints)
3. Generate snapshot of rendered output for visual comparison
4. Compare snapshot against reference or contract expectations
5. Output qualityReport with overall pass/fail and detailed findings
6. Output validationErrors list for any violations found
7. All validation within budget: maxSteps=5, maxWallSeconds=45

## Fehlerfall / Fail-closed
- If candidateOutput HTML is missing required contract elements (class="clip", data-start, data-duration), fail closed with specific error list
- If ffprobe media metadata does not match expectations, fail closed with metadata error details
- If lint finds contract violations, fail closed - no output is considered valid with violations
- If snapshot comparison shows mismatches, fail closed with comparison report
- All fail-closed conditions produce structured error output for developer feedback

## Schema-Verweise
- Manifest: skills/hyperframes/schemas/skill-manifest.schema.json
- Budget: skills/hyperframes/schemas/skill-budget.schema.json
- Permissions: skills/hyperframes/schemas/skill-permissions.schema.json

## Fail-closed Abschnitt
This skill always fails closed: any contract violation, metadata mismatch, or snapshot comparison failure results in structured error output. No output is considered valid if it fails any check. The skill never silently accepts non-conformant output. All findings are reported in validationErrors for developer action.
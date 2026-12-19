# Storyboard Scene Planning

## Purpose
Plan scenes, durations, and tracks for a HyperFrames video project. This skill generates the scene layout and track structure based on narrative flow and timing requirements. No media execution is performed - only text-based planning.

## Prerequisites
- HyperFrames project context
- Narrative summary or video concept
- Target duration in seconds

## Input/Output
- **Input**: `narrativeSummary` (string) - Description of the video concept or story
- **Input**: `targetDuration` (number) - Target video duration in seconds
- **Output**: `sceneLayout` (object) - Structured scene layout with start/end times
- **Output**: `trackStructure` (object) - Track organization with data-track-index assignments

## Stepfolge mit Budget-Bezug
1. Parse narrativeSummary into key narrative beats
2. Allocate time slices to each beat based on targetDuration
3. Group consecutive beats into scenes with `data-start` and `data-duration` attributes
4. Assign scenes to tracks using `data-track-index` (consecutive overlapping scenes share a track)
5. Output sceneLayout and trackStructure within budget: maxSteps=5, maxWallSeconds=30

## Fehlerfall / Fail-closed
- If narrativeSummary is empty or targetDuration <= 0, fail closed with error message
- If scene allocation exceeds maxSteps (5), truncate and warn
- If total duration exceeds targetDuration, trim last scene and warn
- All fail-closed conditions produce structured error output for downstream skills

## Schema-Verweise
- Manifest: skills/hyperframes/schemas/skill-manifest.schema.json
- Budget: skills/hyperframes/schemas/skill-budget.schema.json
- Permissions: skills/hyperframes/schemas/skill-permissions.schema.json

## Fail-closed Abschnitt
This skill always fails closed: invalid inputs produce structured error output, never partial or continued execution. Budget constraints (maxSteps, maxWallSeconds) are strictly enforced. No media is rendered or executed at this planning stage.
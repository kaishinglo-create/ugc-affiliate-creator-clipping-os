# Audio Subtitles

## Purpose
Handle local audio files and subtitle artifacts. No TTS Cloud services. Only processes existing local audio files and generates subtitle tracks from existing transcripts or sidecar files. All processing is strictly local to the workspace.

## Prerequisites
- Local audio files in workspace/assets/audio/
- Subtitle source files or transcripts in workspace/assets/subtitles/

## Input/Output
- **Input**: `audioFiles` (array) - Paths to local audio files relative to workspace
- **Input**: `subtitleSources` (array) - Paths to subtitle source files or transcripts
- **Output**: `audioMap` (object) - Mapping of audio files with durations and metadata
- **Output**: `subtitleTrack` (string) - Generated subtitle track in WebVTT format

## Schrittfolge mit Budget-Bezug
1. Validate all audioFiles exist in workspace/assets/audio/
2. Validate all subtitleSources exist in workspace/assets/subtitles/ or are valid transcript files
3. Use local ffprobe to extract audio durations and metadata
4. Generate WebVTT subtitle track from subtitleSources transcript text
5. Output audioMap with file paths, durations, and metadata
6. Output subtitleTrack as valid WebVTT string with proper cue timing
7. All processing within budget: maxSteps=6, maxWallSeconds=90

## Fehlerfall / Fail-closed
- If any audioFile does not exist in workspace/assets/audio/, fail closed with error
- If any subtitleSource is not a valid file or transcript, fail closed with error
- If ffprobe is not available or fails, fail closed with error message
- If subtitle generation from transcript fails, fail closed with partial or empty subtitleTrack
- All fail-closed conditions produce structured error output

## Schema-Verweise
- Manifest: skills/hyperframes/schemas/skill-manifest.schema.json
- Budget: skills/hyperframes/schemas/skill-budget.schema.json
- Permissions: skills/hyperframes/schemas/skill-permissions.schema.json

## Fail-closed Abschnitt
This skill always fails closed: missing local audio files or invalid subtitle sources produce structured error output, never partial processing. No cloud TTS or network audio retrieval is attempted. ffprobe failures result in fail-closed behavior. Subtitle generation from missing or invalid transcripts is failed closed.
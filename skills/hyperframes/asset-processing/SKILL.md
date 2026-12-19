# Asset Processing

## Purpose
Process only workspace-local assets using local tools (ffmpeg/ffprobe). No cloud storage access, no external file systems. Only handles assets that already exist in the workspace directory structure.

## Prerequisites
- Source assets in workspace/assets/ directory
- Local ffmpeg and ffprobe binaries available

## Input/Output
- **Input**: `sourceAssets` (array) - Paths to source assets relative to workspace
- **Output**: `processedAssets` (object) - Paths and metadata for processed assets
- **Output**: `assetMetadata` (object) - Metadata about processed assets (durations, formats, etc.)

## Schrittfolge mit Budget-Bezug
1. Validate all sourceAssets exist in workspace/assets/
2. For each asset, use local ffprobe to extract metadata (format, duration, dimensions, codec)
3. Process assets as needed (format conversion, resizing, etc.) using local ffmpeg
4. Output processed assets to workspace/assets/processed/
5. Output assetMetadata with extracted and computed metadata
6. All processing within budget: maxSteps=7, maxWallSeconds=120

## Fehlerfall / Fail-closed
- If any sourceAsset does not exist in workspace/assets/, fail closed with error "Asset not found: <path>"
- If ffprobe fails for any asset, fail closed with error "Metadata extraction failed for: <path>"
- If ffmpeg processing fails, fail closed with error "Processing failed for: <path>"
- If asset validation fails at any point, fail closed with no processing performed
- All fail-closed conditions produce structured error output

## Schema-Verweise
- Manifest: skills/hyperframes/schemas/skill-manifest.schema.json
- Budget: skills/hyperframes/schemas/skill-budget.schema.json
- Permissions: skills/hyperframes/schemas/skill-permissions.schema.json

## Fail-closed Abschnitt
This skill always fails closed: missing source assets or local tool failures produce structured error output, never partial processing. No cloud or external network access is attempted. ffmpeg/ffprobe binary failures result in fail-closed behavior. All input assets must exist in workspace/assets/ before processing begins.
# Error Diagnosis

## Purpose
Fehlerklassen aus Evidence (STOP/KILL/MANIFEST/SANDBOX/RENDER_FAILED...), keine Ausführung. Extrahiert und klassifiziert Fehler aus HyperFrames Evidence-System, ohne irgendwelche Ausführung oder Side-Effs durchzuführen.

## Prerequisites
- Evidence data from HyperFrames system
- Known error class identifiers

## Input/Output
- **Input**: `evidenceData` (object) - Evidence data with error class and content
- **Output**: `diagnosis` (object) - Structured error diagnosis with class and details
- **Output**: `errorSummary` (string) - Human-readable summary of the error

## Schrittfolge mit Budget-Bezug
1. Read evidence data from workspace/evidence/ or from provided content string
2. Classify error into known categories (STOP, KILL, MANIFEST, SANDBOX, RENDER_FAILED, etc.)
3. Extract relevant details from evidence (which skill, which step, what constraint was violated)
4. Output diagnosis with error class, details, and affected components
5. Output errorSummary as concise human-readable description
6. All diagnosis within budget: maxSteps=3, maxWallSeconds=15

## Fehlerfall / Fail-closed
- If evidenceData is missing or empty, fail closed with error "No evidence data provided for diagnosis"
- If errorClass is not a recognized HyperFrames error class, fail closed with "Unknown error class: <class>"
- If evidence file does not exist in workspace/evidence/, fail closed with "Evidence file not found: <path>"
- All fail-closed conditions produce structured error output for developer action
- Skill never attempts to fix or recover from errors - only diagnoses and reports

## Schema-Verweise
- Manifest: skills/hyperframes/schemas/skill-manifest.schema.json
- Budget: skills/hyperframes/schemas/skill-budget.schema.json
- Permissions: skills/hyperframes/schemas/skill-permissions.schema.json

## Fail-closed Abschnitt
This skill always fails closed: missing or unrecognized evidence produces structured error output, never empty or partial diagnosis. The skill never attempts error recovery or execution of faulty code. It only reads and classifies existing evidence data. All outputs are strictly controlled and reported.
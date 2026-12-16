# Render Optimization

## Purpose
Profilwahl (Auflösung/FPS/Dauer) aus Budget, keine Qualitätsversprechen ohne Messung. Wählt optimale Render-Profil basierend auf verfügbarem Budget und Hardware-Fähigkeiten, gibt jedoch keine Qualitätsgarantien ab, ohne messbare Messung.

## Prerequisites
- Available budget parameters (maxWallSeconds, maxOutputBytes, targetFPS)
- Hardware capability information

## Input/Output
- **Input**: `availableBudget` (object) - Budget constraints with maxWallSeconds, maxOutputBytes, and optional targetFPS
- **Output**: `renderProfile` (object) - Selected resolution, FPS, and duration profile
- **Output**: `optimizationReport` (object) - Details of optimization choices and trade-offs

## Schrittfolge mit Budget-Bezug
1. Parse availableBudget for maxWallSeconds, maxOutputBytes, targetFPS
2. Determine maximum resolvable resolution given maxOutputBytes budget
3. Determine maximum FPS given maxWallSeconds and video duration
4. Select profile that fits within all budget constraints
5. Output renderProfile with selected resolution, FPS, and estimated duration
6. Output optimizationReport with rationale for choices and known trade-offs
7. All optimization within budget: maxSteps=4, maxWallSeconds=30

## Fehlerfall / Fail-closed
- If availableBudget is missing required fields, fail closed with error "Budget object must contain maxWallSeconds and maxOutputBytes"
- If budget constraints are incompatible (e.g., too high resolution for byte budget), fail closed with trade-off warning
- If hardware cannot support selected profile, fail closed with reduced profile recommendation
- All fail-closed conditions produce structured error/output for developer decision

## Schema-Verweise
- Manifest: skills/hyperframes/schemas/skill-manifest.schema.json
- Budget: skills/hyperframes/schemas/skill-budget.schema.json
- Permissions: skills/hyperframes/schemas/skill-permissions.schema.json

## Fail-closed Abschnitt
This skill always fails closed: budget incompatibilities produce structured warnings, never automatic downgrade without developer awareness. No Qualitätsversprechen are given without messbare Messung (measurable measurement). Profile choices are deterministic given the same budget inputs, but fall closed if constraints cannot be satisfied.
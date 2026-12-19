# Animation

## Purpose
CSS/WAAPI-seekable animations only. GSAP is explicitly forbidden in this version (G3 gate required for any GSAP usage). All animations must be keyframe-based or use CSS transitions that can be seeked on a paused HyperFrames timeline. This skill generates animation markup that integrates with HyperFrames' frame-by-frame timeline rendering.

## Prerequisites
- Animation specification with keyframe definitions
- Understanding of HyperFrames timeline seeking behavior

## Input/Output
- **Input**: `animationSpec` (object) - Animation specification with type, duration, easing, target elements
- **Output**: `animationMarkup` (string) - CSS keyframes or transition markup
- **Output**: `keyframes` (object) - Structured keyframe definitions

## Schrittfolge mit Budget-Bezug
1. Parse animationSpec for type (css-keyframes, css-transition, waapi)
2. Generate appropriate CSS `@keyframes` or `transition` rules
3. Attach keyframes to stylesheet within `<style>` block
4. Apply animation classes to target elements with `data-start` and `data-duration` attributes
5. Ensure all animation behavior is a function of timeline time only
6. Output animationMarkup and keyframes within budget: maxSteps=8, maxWallSeconds=60

## Fehlerfall / Fail-closed
- If animationSpec is missing required fields, fail closed with no animation markup
- If animationSpec requests GSAP, fail closed with error "GSAP forbidden - use CSS/WAAPI only"
- If animation is not timeline-seekable, fail closed with descriptive error
- All fail-closed conditions produce structured error output for downstream validation

## Schema-Verweise
- Manifest: skills/hyperframes/schemas/skill-manifest.schema.json
- Budget: skills/hyperframes/schemas/skill-budget.schema.json
- Permissions: skills/hyperframes/schemas/skill-permissions.schema.json

## Fail-closed Abschnitt
This skill always fails closed: GSAP usage is strictly forbidden in this version. Any request for GSAP animation produces a fail-closed error. All generated animation must be pure CSS keyframes or WAAPI-driven by timeline time. No JavaScript timers, Math.random(), or Date.now() are permitted in generated animation code.
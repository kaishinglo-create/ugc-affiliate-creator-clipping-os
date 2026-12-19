// Small, isolated Remotion render smoke: 6 frames at PREVIEW profile.
// No DB writes, no external provider, no full-HD resource usage.
import { runRemotionRender } from '../src/remotion-render.js';

const workspaceId = 'remotion-smoke';
const result = await runRemotionRender(workspaceId, {
  compositionId: 'CtaVideo',
  outputName: `smoke-${Date.now()}`,
  project: 'my-video',
  profile: 'PREVIEW',
  frameRange: { start: 0, end: 5 },
  inputProps: {},
  timeoutMs: 180_000,
});
console.log(JSON.stringify(result));
if (!result.ok) process.exitCode = 1;

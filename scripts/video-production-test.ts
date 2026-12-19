// Real local video production test via the UGC OS Remotion pipeline.
// Short preview profile (not full-HD); no external provider, no paid resource.
import { spawnSync } from 'node:child_process';
import { runRemotionRender } from '../src/remotion-render.js';

const frames = Number(process.env.PRODUCTION_FRAMES || 300);
const compositionId = process.env.PRODUCTION_COMPOSITION || 'UgcOsTrailer';
const result = await runRemotionRender('ugc-production-test', {
  compositionId,
  outputName: `production-${Date.now()}`,
  project: 'my-video',
  profile: 'PREVIEW',
  frameRange: { start: 0, end: frames - 1 },
  inputProps: { headline: 'UGC OS Production Test', cta: 'Jetzt starten' },
  timeoutMs: 600_000,
});
console.log(JSON.stringify(result));
if (result.ok && result.outputPath) {
  const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_name,width,height,nb_frames', '-of', 'json', result.outputPath], { encoding: 'utf8' });
  console.log(JSON.stringify({ ffprobeExit: probe.status, ffprobe: JSON.parse(probe.stdout || '{}') }));
}
if (!result.ok) process.exitCode = 1;

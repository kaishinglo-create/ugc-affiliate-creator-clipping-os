// P0-C / Task 5: sequential, resource-controlled render matrix.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { runRemotionRender } from '../src/remotion-render.js';

const steps = [90, 300, 450, 600];
const out = 'docs/testing/evidence/2026-12-13-final/render-resource-matrix.json';
fs.mkdirSync('docs/testing/evidence/2026-12-13-final', { recursive: true });
const results: any[] = [];
for (const frames of steps) {
  if (results.some(r => !r.ok)) { results.push({ frames, skipped: true, reason: 'PREVIOUS_STEP_FAILED' }); continue; }
  const started = Date.now();
  const before = fs.readFileSync('/proc/meminfo', 'utf8').split('\n')[1];
  const r = await runRemotionRender('resource-matrix', {
    compositionId: 'UgcOsTrailer', outputName: `resource-${frames}-${Date.now()}`,
    project: 'my-video', profile: 'PREVIEW', frameRange: { start: 0, end: frames - 1 },
    inputProps: {}, timeoutMs: 180000,
  });
  const probe = r.outputPath ? spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_name,width,height,nb_frames', '-of', 'json', r.outputPath], { encoding: 'utf8' }) : null;
  results.push({
    frames, ok: r.ok, error: r.error || null, outputPath: r.outputPath || null,
    renderMs: Date.now() - started, meminfoBefore: before.trim(),
    probe: probe ? JSON.parse(probe.stdout || '{}') : null,
  });
  console.log(`frames=${frames} ok=${r.ok}`);
}
fs.writeFileSync(out, JSON.stringify({ generatedAt: new Date().toISOString(), concurrency: 1, profile: 'PREVIEW', results }, null, 2));

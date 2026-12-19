// Memory-controlled segmented Remotion rendering with resume support.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { runRemotionRender } from '../src/remotion-render.js';

const arg = (name: string, def: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const compositionId = process.env.SEGMENT_COMPOSITION || arg('composition', 'UgcOsTrailer');
const totalFrames = Number(process.env.SEGMENT_TOTAL_FRAMES || arg('frames', '900'));
const segmentFrames = Number(process.env.SEGMENT_FRAMES || arg('segment', '150'));
const profileName = (process.env.SEGMENT_PROFILE || arg('profile', 'PREVIEW')) as 'PREVIEW' | 'PREVIEW_PORTRAIT' | 'DRAFT' | 'PRODUCTION';
const workspaceId = process.env.SEGMENT_WORKSPACE || 'ugc-segmented-render';
const runId = arg('run-id', `run-${Date.now()}`);
const outDir = arg('out-dir', path.join('/tmp/ugc-media', workspaceId, runId));
const inputProps = JSON.parse(process.env.SEGMENT_PROPS || arg('props', '{}'));
fs.mkdirSync(outDir, { recursive: true });
const manifestPath = path.join(outDir, 'manifest.json');
const segments: string[] = [];
let failed = false;
console.log(JSON.stringify({ compositionId, totalFrames, segmentFrames, profileName, outDir, inputProps }));

for (let start = 0; start < totalFrames; start += segmentFrames) {
  const end = Math.min(start + segmentFrames - 1, totalFrames - 1);
  const segmentPath = path.join(outDir, `segment-${String(start).padStart(5, '0')}.mp4`);
  if (fs.existsSync(segmentPath) && fs.statSync(segmentPath).size > 1000) {
    segments.push(segmentPath);
    console.log(`segment ${start}-${end}: RESUME`);
    continue;
  }
  const r = await runRemotionRender(workspaceId, {
    compositionId,
    outputName: `segment-${String(start).padStart(5, '0')}`,
    project: 'my-video',
    profile: profileName,
    frameRange: { start, end },
    inputProps,
    timeoutMs: Number(process.env.SEGMENT_TIMEOUT_MS || 600000),
  });
  if (!r.ok || !r.outputPath) {
    failed = true;
    console.log(JSON.stringify({ segment: start, end, error: r.error }));
    break;
  }
  fs.copyFileSync(r.outputPath, segmentPath);
  segments.push(segmentPath);
  console.log(`segment ${start}-${end}: OK`);
}

if (!failed && segments.length) {
  const listFile = path.join(outDir, 'concat.txt');
  fs.writeFileSync(listFile, segments.map((s) => `file '${s}'`).join('\n') + '\n');
  const output = path.join(outDir, 'final.mp4');
  const concat = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', output], { encoding: 'utf8' });
  if (concat.status !== 0) failed = true;
  const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_name,width,height,nb_frames', '-of', 'json', output], { encoding: 'utf8' });
  const parsed = JSON.parse(probe.stdout || '{}');
  const manifest = {
    compositionId, totalFrames, segmentFrames, profileName, inputProps,
    segmentCount: segments.length, output,
    sha256: crypto.createHash('sha256').update(fs.readFileSync(output)).digest('hex'),
    bytes: fs.statSync(output).size,
    duration: parsed.format?.duration ?? null,
    stream: parsed.streams?.[0] ?? null,
    concatExit: concat.status,
    generatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(JSON.stringify(manifest));
}
if (failed) {
  fs.writeFileSync(manifestPath, JSON.stringify({ compositionId, failed: true, completedSegments: segments.length, outDir, at: new Date().toISOString() }, null, 2));
  process.exitCode = 1;
}

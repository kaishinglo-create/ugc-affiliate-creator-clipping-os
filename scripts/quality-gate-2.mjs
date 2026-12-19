// Quality Gate 2.0 — extends existing checks without a parallel harness.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const run = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const videos = process.argv.slice(2);
if (!videos.length) { console.error('usage: quality-gate-2.mjs <video.mp4>...'); process.exit(2); }
const results = [];
for (const video of videos) {
  const abs = path.resolve(video);
  const entry = { file: path.basename(abs), exists: fs.existsSync(abs), checks: {}, status: 'FAIL' };
  if (!entry.exists) { results.push(entry); continue; }
  const probe = run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_name,codec_type,width,height,r_frame_rate,nb_frames,sample_rate,channels', '-of', 'json', abs]);
  let meta = {};
  try { meta = JSON.parse(probe.stdout || '{}'); } catch {}
  const v = (meta.streams || []).find(s => s.codec_type === 'video') || {};
  const a = (meta.streams || []).find(s => s.codec_type === 'audio') || null;
  entry.checks.resolution = `${v.width}x${v.height}`;
  entry.checks.aspectRatio = v.height > v.width ? '9:16' : 'landscape';
  entry.checks.fps = v.r_frame_rate || null;
  entry.checks.frames = Number(v.nb_frames || 0);
  entry.checks.durationSeconds = Number(meta.format?.duration || 0);
  entry.checks.codec = v.codec_name || null;
  entry.checks.decode = run('ffmpeg', ['-v', 'error', '-i', abs, '-f', 'null', '-']).status === 0;
  const black = run('ffmpeg', ['-v', 'error', '-i', abs, '-vf', 'blackdetect=d=0.5:pix_th=0.10', '-an', '-f', 'null', '-']).stdout || '';
  entry.checks.blackFrames = /black_start:/.test(black) ? 'DETECTED' : 'NONE';
  const freeze = run('ffmpeg', ['-v', 'error', '-i', abs, '-vf', 'freezedetect=n=-60dB:d=2', '-an', '-f', 'null', '-']).stdout || '';
  entry.checks.frozenFrames = /freeze_start:/.test(freeze) ? 'DETECTED' : 'NONE';
  entry.checks.audio = a ? { codec: a.codec_name, channels: a.channels, sampleRate: a.sample_rate } : { present: false };
  entry.checks.audioClipping = a ? 'NOT_MEASURED' : 'NOT_APPLICABLE';
  entry.checks.subtitles = 'BURNED_IN_VISUAL_CHECK_REQUIRED';
  entry.checks.safeZones = 'VISUAL_CHECK_REQUIRED';
  entry.checks.rights = 'SEE_RIGHTS_MANIFEST';
  entry.status = entry.checks.decode && entry.checks.blackFrames === 'NONE' && entry.checks.frozenFrames === 'NONE' ? 'PASS' : 'FAIL';
  results.push(entry);
}
const report = { at: new Date().toISOString(), gate: 'QUALITY_GATE_2_0', results };
fs.writeFileSync('Quality-Gate-Report.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (results.some(r => r.status === 'FAIL')) process.exitCode = 1;

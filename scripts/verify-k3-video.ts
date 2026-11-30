/**
 * K.3.1 local UGC video generation proof.
 *
 * Builds a real video from a deterministic script/storyboard using local
 * FFmpeg only: one scene per storyboard beat, SRT subtitles, bounded runtime,
 * provenance and checksum. No paid service, no cloud model, no publishing.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const OUT = process.env.K3_VIDEO_OUT || '/tmp/opencode/k3-video';
const WIDTH = 1080;
const HEIGHT = 1920;
const STORYBOARD = [
  { text: 'Problem: Creator-Workflows kosten zu viel Zeit.', color: '0x1E3A5F', seconds: 3 },
  { text: 'Loesung: Automatisierte Recherche und Clips.', color: '0x2E7D5B', seconds: 3 },
  { text: 'CTA: Ergebnisse selbst pruefen und freigeben.', color: '0x8B5A2B', seconds: 3 },
];

function run(args: string[]): string {
  return execFileSync('ffmpeg', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 120_000 });
}

function srtTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.round((seconds % 1) * 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function main() {
  mkdirSync(OUT, { recursive: true });
  const script = STORYBOARD.map((beat) => beat.text).join('\n');
  const scriptHash = createHash('sha256').update(script).digest('hex');
  const srtPath = join(OUT, 'storyboard.srt');
  writeFileSync(srtPath, STORYBOARD.map((beat, index) => {
    const start = STORYBOARD.slice(0, index).reduce((sum, b) => sum + b.seconds, 0);
    return `${index + 1}\n${srtTime(start)} --> ${srtTime(start + beat.seconds)}\n${beat.text}\n`;
  }).join('\n'), 'utf8');

  const clips: string[] = [];
  STORYBOARD.forEach((beat, index) => {
    const target = join(OUT, `scene-${index + 1}.mp4`);
    run([
      '-y', '-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', `color=c=${beat.color}:s=${WIDTH}x${HEIGHT}:r=25:d=${beat.seconds}`,
      '-vf', 'format=yuv420p', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p',
      '-an', target,
    ]);
    clips.push(target);
  });

  const listPath = join(OUT, 'concat.txt');
  writeFileSync(listPath, clips.map((clip) => `file '${clip}'`).join('\n'), 'utf8');
  const joined = join(OUT, 'joined.mp4');
  run(['-y', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', listPath, '-c', 'copy', joined]);

  const output = join(OUT, 'k3-ugc-9x16.mp4');
  run([
    '-y', '-hide_banner', '-loglevel', 'error', '-i', joined,
    '-vf', `subtitles=${srtPath}`, '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-movflags', '+faststart', output,
  ]);

  const probe = execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', output], { encoding: 'utf8' });
  const metadata = JSON.parse(probe);
  const video = (metadata.streams ?? []).find((stream: any) => stream.codec_type === 'video');
  const bytes = readFileSync(output);
  const report = {
    outcome: video?.width === WIDTH && video?.height === HEIGHT ? 'passed' : 'failed',
    generatedAt: new Date().toISOString(),
    scriptHash,
    storyboard: STORYBOARD,
    subtitles: srtPath,
    output,
    sizeBytes: bytes.length,
    sha256: `sha256:${createHash('sha256').update(bytes).digest('hex')}`,
    probe: { width: video?.width, height: video?.height, codec: video?.codec_name, duration: metadata.format?.duration },
    syntheticMedia: true,
    disclosure: 'Synthetisch erzeugte Szenen; keine echten Testimonials oder Produktclaims.',
    liveVerified: false,
    published: false,
  };
  writeFileSync(join(OUT, 'provenance.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ outcome: report.outcome, sizeBytes: report.sizeBytes, probe: report.probe, report: join(OUT, 'provenance.json') }, null, 2));
  if (report.outcome !== 'passed' || !existsSync(output)) process.exitCode = 1;
}

main();

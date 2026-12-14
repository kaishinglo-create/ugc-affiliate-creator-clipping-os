import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export function muxAudio(videoPath: string, audioPath: string, outputPath: string): boolean {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', videoPath, '-i', audioPath, '-c:v', 'copy', '-c:a', 'aac', '-shortest', outputPath], { encoding: 'utf8' });
  return r.status === 0;
}

export function hasAudioStream(filePath: string): boolean {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=codec_name', '-of', 'default=nw=1:nk=1', filePath], { encoding: 'utf8' });
  return r.status === 0 && /^(aac|mp3|opus|vorbis)$/.test(String(r.stdout || '').trim().split('\n')[0] || '');
}

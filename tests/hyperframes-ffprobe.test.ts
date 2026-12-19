import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { probeMp4, validate, validateMp4Metadata } from '../src/hyperframes-ffprobe.js';

const ffmpegPath = '/usr/bin/ffmpeg';
const ffprobePath = '/usr/bin/ffprobe';
const hasTools = existsSync(ffmpegPath) && existsSync(ffprobePath);

const tempDirs: string[] = [];

function makeTmpDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'hf-ffprobe-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('hyperframes ffprobe adapter (negative cases)', () => {
  it('fails closed on nonexistent file', () => {
    expect(() => probeMp4('/tmp/opencode/does-not-exist-hf.mp4', { ffprobePath })).toThrow(/FFPROBE_INPUT_MISSING/);
  });

  it('fails closed on non-mp4 extension', () => {
    const dir = makeTmpDir();
    const file = path.join(dir, 'clip.mov');
    writeFileSync(file, 'not a real video');
    expect(() => probeMp4(file, { ffprobePath })).toThrow(/FFPROBE_INPUT_NOT_MP4/);
  });

  it('fails closed on empty mp4 file', () => {
    const dir = makeTmpDir();
    const file = path.join(dir, 'empty.mp4');
    writeFileSync(file, '');
    expect(() => probeMp4(file, { ffprobePath })).toThrow(/FFPROBE_INPUT_EMPTY/);
  });
});

describe('hyperframes ffprobe adapter (ffmpeg/ffprobe integration)', () => {
  if (!hasTools) {
    it.skip('requires /usr/bin/ffmpeg and /usr/bin/ffprobe (missing on this system)', () => {});
    return;
  }

  it('probes a generated mp4 and validates metadata/constraints', () => {
    const dir = makeTmpDir();
    const out = path.join(dir, 'out.mp4');

    const ffmpeg = spawnSync(
      ffmpegPath,
      [
        '-y',
        '-v', 'error',
        '-f', 'lavfi',
        '-i', 'testsrc=duration=1:size=320x240:rate=30',
        '-pix_fmt', 'yuv420p',
        '-c:v', 'libx264',
        '-t', '1',
        out,
      ],
      { encoding: 'utf8', timeout: 30_000 },
    );

    expect(ffmpeg.error).toBeUndefined();
    expect(ffmpeg.status).toBe(0);
    expect(existsSync(out)).toBe(true);

    const meta = probeMp4(out, { ffprobePath });

    expect(meta.format.toLowerCase()).toContain('mp4');
    expect(meta.durationSeconds).toBeGreaterThan(0.9);
    expect(meta.durationSeconds).toBeLessThan(1.2);
    expect(meta.width).toBe(320);
    expect(meta.height).toBe(240);
    expect(meta.fps).toBeGreaterThan(29);
    expect(meta.fps).toBeLessThan(31);
    expect(meta.codecName).toBe('h264');
    expect(meta.sizeBytes).toBeGreaterThan(0);
    expect(meta.sha256).toMatch(/^[a-f0-9]{64}$/);

    const validated = validateMp4Metadata(meta, {
      maxDurationSeconds: 2,
      allowedCodecs: ['h264'],
      minWidth: 320,
      minHeight: 240,
    });
    expect(validated).toEqual(meta);

    // alias works
    expect(validate(meta, { allowedCodecs: ['h264'] })).toEqual(meta);
  });

  it('fails closed on corrupted mp4 content', () => {
    const dir = makeTmpDir();
    const bad = path.join(dir, 'corrupt.mp4');
    writeFileSync(bad, Buffer.from('000000001234not-an-mp4-at-all', 'utf8'));
    expect(() => probeMp4(bad, { ffprobePath })).toThrow(/FFPROBE_/);
  });

  it('validate rejects constraint violations', () => {
    const dir = makeTmpDir();
    const out = path.join(dir, 'out.mp4');
    const ffmpeg = spawnSync(
      ffmpegPath,
      ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=duration=1:size=320x240:rate=30', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-t', '1', out],
      { encoding: 'utf8', timeout: 30_000 },
    );
    expect(ffmpeg.status).toBe(0);
    const meta = probeMp4(out, { ffprobePath });

    expect(() => validateMp4Metadata(meta, { maxDurationSeconds: 0.5 })).toThrow(/FFPROBE_DURATION_EXCEEDS_MAX/);
    expect(() => validateMp4Metadata(meta, { allowedCodecs: ['hevc'] })).toThrow(/FFPROBE_CODEC_NOT_ALLOWED/);
    expect(() => validateMp4Metadata(meta, { minWidth: 640 })).toThrow(/FFPROBE_WIDTH_BELOW_MIN/);
    expect(() => validateMp4Metadata(meta, { minHeight: 480 })).toThrow(/FFPROBE_HEIGHT_BELOW_MIN/);
  });
});

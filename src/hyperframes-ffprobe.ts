import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, openSync, readSync, statSync } from 'node:fs';
import path from 'node:path';

export const DEFAULT_FFPROBE_PATH = '/usr/bin/ffprobe';

export type Mp4Metadata = {
  format: string;
  durationSeconds: number;
  width: number;
  height: number;
  fps: number;
  codecName: string;
  sizeBytes: number;
  sha256: string;
};

export type ProbeMp4Options = {
  ffprobePath?: string;
  timeoutMs?: number;
};

export type Mp4Constraints = {
  maxDurationSeconds?: number;
  allowedCodecs?: string[];
  minWidth?: number;
  minHeight?: number;
  maxWidth?: number;
  maxHeight?: number;
};

export class FfprobeError extends Error {
  readonly code = 'FFPROBE_ERROR';
  constructor(message: string) {
    super(message);
    this.name = 'FfprobeError';
  }
}

function fail(message: string): never {
  throw new FfprobeError(message);
}

function sha256FileSync(filePath: string): string {
  const hash = createHash('sha256');
  const fd = openSync(filePath, 'r');
  const buf = Buffer.allocUnsafe(1024 * 1024);
  try {
    while (true) {
      const n = readSync(fd, buf, 0, buf.length, null);
      if (n === 0) break;
      hash.update(buf.subarray(0, n));
    }
  } finally {
    closeSync(fd);
  }
  return hash.digest('hex');
}

function parseFps(raw: unknown): number {
  if (typeof raw !== 'string' || !raw.includes('/')) fail('FFPROBE_INVALID_FPS');
  const [numRaw, denRaw] = raw.split('/');
  const num = Number(numRaw);
  const den = Number(denRaw);
  if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 0 || num <= 0) fail('FFPROBE_INVALID_FPS');
  const fps = num / den;
  if (!Number.isFinite(fps) || fps <= 0) fail('FFPROBE_INVALID_FPS');
  return fps;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) fail('FFPROBE_INVALID_OUTPUT');
  return value as Record<string, unknown>;
}

function asArray(value: unknown): unknown[] {
  if (!Array.isArray(value)) fail('FFPROBE_INVALID_OUTPUT');
  return value;
}

function assertMp4File(filePath: string): { sizeBytes: number } {
  if (typeof filePath !== 'string' || filePath.trim() === '') fail('FFPROBE_INPUT_INVALID');
  let st;
  try {
    st = statSync(filePath);
  } catch {
    fail('FFPROBE_INPUT_MISSING');
  }
  if (!st.isFile()) fail('FFPROBE_INPUT_NOT_FILE');
  if (!Number.isSafeInteger(st.size) || st.size <= 0) fail('FFPROBE_INPUT_EMPTY');
  const ext = path.extname(filePath).toLowerCase();
  if (ext !== '.mp4') fail('FFPROBE_INPUT_NOT_MP4');
  return { sizeBytes: st.size };
}

export function probeMp4(filePath: string, options: ProbeMp4Options = {}): Mp4Metadata {
  const { sizeBytes } = assertMp4File(filePath);
  const ffprobePath = options.ffprobePath ?? DEFAULT_FFPROBE_PATH;
  const timeoutMs = options.timeoutMs ?? 30_000;
  if (typeof ffprobePath !== 'string' || ffprobePath.trim() === '') fail('FFPROBE_PATH_INVALID');
  if (!Number.isInteger(timeoutMs) || timeoutMs <= 0) fail('FFPROBE_TIMEOUT_INVALID');

  const args = [
    '-v', 'error',
    '-print_format', 'json',
    '-show_format',
    '-show_streams',
    '--',
    filePath,
  ];

  let result;
  try {
    result = spawnSync(ffprobePath, args, {
      encoding: 'utf8',
      timeout: timeoutMs,
      maxBuffer: 2 * 1024 * 1024,
    });
  } catch {
    fail('FFPROBE_SPAWN_FAILED');
  }

  if (result.error) fail(`FFPROBE_EXEC_FAILED:${(result.error as NodeJS.ErrnoException).code ?? 'UNKNOWN'}`);
  if (result.status !== 0) {
    const detail = String(result.stderr || '').trim().slice(0, 200);
    fail(`FFPROBE_NONZERO_EXIT${detail ? `:${detail}` : ''}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(String(result.stdout || ''));
  } catch {
    fail('FFPROBE_INVALID_JSON');
  }

  const root = asRecord(parsed);
  const format = asRecord(root.format);
  const streams = asArray(root.streams);
  const formatName = typeof format.format_name === 'string' ? format.format_name : fail('FFPROBE_MISSING_FORMAT');
  const formatNameParts = formatName.split(',').map((s) => s.trim().toLowerCase());
  if (!formatNameParts.includes('mp4')) fail('FFPROBE_NOT_MP4');

  const durationRaw = typeof format.duration === 'string' ? Number(format.duration) : typeof format.duration === 'number' ? format.duration : NaN;
  if (!Number.isFinite(durationRaw) || durationRaw <= 0) fail('FFPROBE_INVALID_DURATION');

  const videoStream = streams
    .map((s) => asRecord(s))
    .find((s) => s.codec_type === 'video');
  if (!videoStream) fail('FFPROBE_MISSING_VIDEO_STREAM');

  const codecName = typeof videoStream.codec_name === 'string' && videoStream.codec_name.trim()
    ? videoStream.codec_name.trim().toLowerCase()
    : fail('FFPROBE_MISSING_CODEC');
  const width = typeof videoStream.width === 'number' ? videoStream.width : Number(videoStream.width);
  const height = typeof videoStream.height === 'number' ? videoStream.height : Number(videoStream.height);
  if (!Number.isInteger(width) || width <= 0) fail('FFPROBE_INVALID_WIDTH');
  if (!Number.isInteger(height) || height <= 0) fail('FFPROBE_INVALID_HEIGHT');

  const fpsSource = (typeof videoStream.avg_frame_rate === 'string' && videoStream.avg_frame_rate !== '0/0')
    ? videoStream.avg_frame_rate
    : videoStream.r_frame_rate;
  const fps = parseFps(fpsSource);

  const sha256 = sha256FileSync(filePath);

  return {
    format: formatName,
    durationSeconds: durationRaw,
    width,
    height,
    fps,
    codecName,
    sizeBytes,
    sha256,
  };
}

export function validateMp4Metadata(meta: Mp4Metadata, constraints: Mp4Constraints = {}): Mp4Metadata {
  if (!meta || typeof meta !== 'object') fail('FFPROBE_META_INVALID');
  if (!Number.isFinite(meta.durationSeconds) || meta.durationSeconds <= 0) fail('FFPROBE_INVALID_DURATION');
  if (!Number.isInteger(meta.width) || meta.width <= 0) fail('FFPROBE_INVALID_WIDTH');
  if (!Number.isInteger(meta.height) || meta.height <= 0) fail('FFPROBE_INVALID_HEIGHT');
  if (!Number.isFinite(meta.fps) || meta.fps <= 0) fail('FFPROBE_INVALID_FPS');
  if (typeof meta.codecName !== 'string' || !meta.codecName.trim()) fail('FFPROBE_MISSING_CODEC');
  if (!Number.isSafeInteger(meta.sizeBytes) || meta.sizeBytes <= 0) fail('FFPROBE_INPUT_EMPTY');
  if (typeof meta.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(meta.sha256)) fail('FFPROBE_INVALID_SHA256');
  if (typeof meta.format !== 'string' || !meta.format.toLowerCase().split(',').map((s) => s.trim()).includes('mp4')) {
    fail('FFPROBE_NOT_MP4');
  }

  if (constraints.maxDurationSeconds !== undefined) {
    if (!Number.isFinite(constraints.maxDurationSeconds) || constraints.maxDurationSeconds <= 0) fail('FFPROBE_CONSTRAINT_INVALID');
    if (meta.durationSeconds > constraints.maxDurationSeconds) fail('FFPROBE_DURATION_EXCEEDS_MAX');
  }
  if (constraints.allowedCodecs !== undefined) {
    if (!Array.isArray(constraints.allowedCodecs) || constraints.allowedCodecs.length === 0) fail('FFPROBE_CONSTRAINT_INVALID');
    const allowed = new Set(constraints.allowedCodecs.map((c) => c.toLowerCase().trim()));
    if (!allowed.has(meta.codecName.toLowerCase().trim())) fail('FFPROBE_CODEC_NOT_ALLOWED');
  }
  if (constraints.minWidth !== undefined) {
    if (!Number.isInteger(constraints.minWidth) || constraints.minWidth <= 0) fail('FFPROBE_CONSTRAINT_INVALID');
    if (meta.width < constraints.minWidth) fail('FFPROBE_WIDTH_BELOW_MIN');
  }
  if (constraints.minHeight !== undefined) {
    if (!Number.isInteger(constraints.minHeight) || constraints.minHeight <= 0) fail('FFPROBE_CONSTRAINT_INVALID');
    if (meta.height < constraints.minHeight) fail('FFPROBE_HEIGHT_BELOW_MIN');
  }
  if (constraints.maxWidth !== undefined) {
    if (!Number.isInteger(constraints.maxWidth) || constraints.maxWidth <= 0) fail('FFPROBE_CONSTRAINT_INVALID');
    if (meta.width > constraints.maxWidth) fail('FFPROBE_WIDTH_EXCEEDS_MAX');
  }
  if (constraints.maxHeight !== undefined) {
    if (!Number.isInteger(constraints.maxHeight) || constraints.maxHeight <= 0) fail('FFPROBE_CONSTRAINT_INVALID');
    if (meta.height > constraints.maxHeight) fail('FFPROBE_HEIGHT_EXCEEDS_MAX');
  }

  return meta;
}

/** Alias for validateMp4Metadata. */
export const validate = validateMp4Metadata;

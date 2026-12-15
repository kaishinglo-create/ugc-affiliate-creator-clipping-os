import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { loadManifest, verifyManifest, verifyBinary } from '../src/hyperframes-manifest.js';

const manifestPath = path.join(process.cwd(), 'docs/security/hyperframes/runtime-manifest.local-crostini.json');

describe('HF-02 runtime manifest verification', () => {
  it('verifies a real file by SHA256 and blocks mismatch/missing', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-man-'));
    const bin = path.join(dir, 'tool');
    fs.writeFileSync(bin, 'hello');
    const sha = createHash('sha256').update('hello').digest('hex');
    expect(verifyBinary('tool', { path: bin, version: '1', sha256: sha, source: 'test', status: 'VERIFIED_LOCAL' }).ok).toBe(true);
    expect(verifyBinary('tool', { path: bin, version: '1', sha256: 'bad', source: 'test', status: 'VERIFIED_LOCAL' }).ok).toBe(false);
    expect(verifyBinary('hyperframes', { path: null, version: '0.10.46', sha256: null, source: 'npm', status: 'MISSING_BLOCKED' }).ok).toBe(false);
  });

  it('local manifest marks hyperframes as MISSING_BLOCKED (fail-closed)', () => {
    const m = loadManifest(manifestPath);
    const r = verifyManifest(m, ['hyperframes']);
    expect(r.ok).toBe(false);
    expect(r.errors.join(' ')).toContain('MISSING_BLOCKED');
    // structure present
    expect(m.binaries.ffmpeg.path).toBe('/usr/bin/ffmpeg');
    expect(m.binaries.ffprobe.path).toBe('/usr/bin/ffprobe');
    expect(m.binaries.chromium.path).toBe('/usr/bin/chromium');
  });
});

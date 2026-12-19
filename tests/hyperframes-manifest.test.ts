import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { verifyManifest, verifyBinary, runtimeManifestSchema } from '../src/hyperframes-manifest.js';

const manifestPath = path.join(process.cwd(), 'docs/security/hyperframes/runtime-manifest.local-crostini.json');

describe('HF-02 runtime manifest verification', () => {
  it('verifies regular files by SHA256 and blocks mismatch, devices, missing, and unapproved binaries', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-man-'));
    const bin = path.join(dir, 'tool');
    fs.writeFileSync(bin, 'hello');
    const sha = createHash('sha256').update('hello').digest('hex');
    expect((await verifyBinary('tool', { path: bin, version: '1', sha256: sha, source: 'test', status: 'VERIFIED_LOCAL', approved: true })).ok).toBe(true);
    expect((await verifyBinary('tool', { path: bin, version: '1', sha256: 'bad', source: 'test', status: 'VERIFIED_LOCAL' })).ok).toBe(false);
    expect((await verifyBinary('tool', { path: bin, version: '1', sha256: sha, source: 'test', status: 'VERIFIED_LOCAL', approved: false })).ok).toBe(false);
    expect((await verifyBinary('hyperframes', { path: null, version: '0.10.46', sha256: null, source: 'npm', status: 'MISSING_BLOCKED', approved: false })).ok).toBe(false);
    if (fs.existsSync('/dev/zero')) {
      const device = await verifyBinary('tool', { path: '/dev/zero', version: '1', sha256: sha, source: 'test', status: 'VERIFIED_LOCAL' });
      expect(device).toEqual({ ok: false, reason: 'tool:NOT_REGULAR_FILE' });
    }
  });

  it('local manifest parses with strict schema and blocks missing hyperframes', async () => {
    const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const m = runtimeManifestSchema.parse(raw);
    const r = await verifyManifest(m, ['hyperframes']);
    expect(r.ok).toBe(false);
    expect(r.errors.join(' ')).toContain('MISSING_BLOCKED');
    // required structure present (no local hash verification in CI)
    expect(m.binaries.ffmpeg.path).toBe('/usr/bin/ffmpeg');
    expect(m.binaries.ffprobe.path).toBe('/usr/bin/ffprobe');
    expect(m.binaries.chromium.path).toBe('/usr/bin/chromium');
    expect(m.binaries.node.path).toContain('node');
    expect(m.binaries.bwrap.path).toBe('/usr/bin/bwrap');
    expect(m.binaries.prlimit.path).toBe('/usr/bin/prlimit');
    expect(m.policy.failClosed).toBe(true);
    expect(m.policy.networkIsolationRequired).toBe(true);
  });
});

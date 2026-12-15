import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { loadManifest, verifyManifest } from '../src/hyperframes-manifest.js';

const manifestPath = path.join(process.cwd(), 'docs/security/hyperframes/runtime-manifest.local-crostini.json');

describe('HF-02 runtime manifest verification', () => {
  it('verifies present local ffmpeg/ffprobe/chromium hashes', () => {
    const m = loadManifest(manifestPath);
    const r = verifyManifest(m, ['ffmpeg', 'ffprobe', 'chromium']);
    expect(r.ok).toBe(true);
    expect(r.errors).toEqual([]);
  });

  it('blocks missing hyperframes binary (fail-closed)', () => {
    const m = loadManifest(manifestPath);
    const r = verifyManifest(m, ['hyperframes']);
    expect(r.ok).toBe(false);
    expect(r.errors.join(' ')).toContain('MISSING_BLOCKED');
  });
});

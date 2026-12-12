import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { assertWorkspaceMediaPath } from '../src/media-workspace.js';

let base: string;
beforeEach(() => {
  base = mkdtempSync(join(tmpdir(), 'ugc-containment-'));
  vi.stubEnv('UGC_MEDIA_TMP_DIR', base);
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(base, { recursive: true, force: true });
});

describe('workspace root containment', () => {
  it('rejects a redirected workspace root', () => {
    const other = join(base, 'ugc-media', 'other');
    mkdirSync(other, { recursive: true });
    writeFileSync(join(other, 'clip.mp4'), 'fixture');
    symlinkSync(other, join(base, 'ugc-media', 'own'), 'dir');
    expect(() => assertWorkspaceMediaPath('own', 'clip.mp4')).toThrow('INVALID_MEDIA_NAME');
  });
  it('rejects a redirected shared media directory', () => {
    const other = join(base, 'other');
    mkdirSync(join(other, 'own'), { recursive: true });
    writeFileSync(join(other, 'own', 'clip.mp4'), 'fixture');
    symlinkSync(other, join(base, 'ugc-media'), 'dir');
    expect(() => assertWorkspaceMediaPath('own', 'clip.mp4')).toThrow('INVALID_MEDIA_NAME');
  });
  it('accepts a normal workspace file and a missing basename', () => {
    const root = join(base, 'ugc-media', 'own');
    mkdirSync(root, { recursive: true });
    writeFileSync(join(root, 'clip.mp4'), 'fixture');
    expect(assertWorkspaceMediaPath('own', 'clip.mp4')).toMatch(/clip\.mp4$/);
    expect(assertWorkspaceMediaPath('own', 'missing.mp4')).toBe(join(root, 'missing.mp4'));
  });
});

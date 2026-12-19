import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { stopGateStatus, stopPathExists } from '../src/stop-gate.js';

const dirs: string[] = [];

afterEach(() => {
  vi.unstubAllEnvs();
  for (const dir of dirs.splice(0)) {
    try { chmodSync(dir, 0o755); } catch {}
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('stopPathExists fail-closed behavior', () => {
  it('returns false for missing path (ENOENT)', () => {
    expect(stopPathExists('/tmp/opencode/definitely-missing-stop-path')).toBe(false);
  });

  it('throws on unreadable path (EACCES) so callers fail closed', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'stop-path-'));
    dirs.push(root);
    const blockedDir = path.join(root, 'blocked');
    mkdirSync(blockedDir);
    const file = path.join(blockedDir, 'STOP');
    writeFileSync(file, '');
    chmodSync(blockedDir, 0o000);
    expect(() => stopPathExists(file)).toThrow();
    try {
      stopPathExists(file);
    } catch (error: unknown) {
      const code = typeof error === 'object' && error !== null && 'code' in error ? (error as { code?: unknown }).code : undefined;
      expect(code).toBe('EACCES');
    } finally {
      chmodSync(blockedDir, 0o755);
    }
  });

  it('throws on unexpected filesystem error (ENOTDIR) so callers fail closed', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'stop-path-'));
    dirs.push(root);
    const notADir = path.join(root, 'not-a-dir');
    writeFileSync(notADir, 'x');
    // statSync on not-a-dir/STOP yields ENOTDIR
    expect(() => stopPathExists(path.join(notADir, 'STOP'))).toThrow();
  });

  it('treats EACCES as STOP active (fail-closed)', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'stop-gate-'));
    dirs.push(root);
    const blockedDir = path.join(root, 'blocked');
    mkdirSync(blockedDir);
    const file = path.join(blockedDir, 'STOP');
    writeFileSync(file, '');
    chmodSync(blockedDir, 0o000);
    vi.stubEnv('UGC_STOP_FILE', file);
    const status = stopGateStatus();
    chmodSync(blockedDir, 0o755);
    expect(status.active).toBe(true);
    expect(status.reason).toBe('STOP_CHECK_FAILED');
  });
});

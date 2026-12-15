import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { buildSandboxedCommand } from '../src/hyperframes-sandbox.js';

describe('HF-02 sandbox (bwrap+prlimit)', () => {
  it('fails closed when network is not disabled', () => {
    expect(() => buildSandboxedCommand('/usr/bin/echo', ['hi'], {
      workspaceRoot: '/tmp', inputFile: '/tmp/in.html', outputDir: '/tmp', homeDir: '/tmp', tmpDir: '/tmp',
      timeoutSeconds: 10, maxCpuSeconds: 10, maxMemoryBytes: 128*1024*1024, maxPids: 64, maxOutputBytes: 1024*1024, allowNetwork: true as any,
    })).toThrow(/NETWORK_MUST_BE_DISABLED/);
  });

  it('builds prlimit+bwrap command with net isolation and limits', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-sbx-'));
    const cmd = buildSandboxedCommand('/usr/bin/echo', ['ok'], {
      workspaceRoot: root, inputFile: path.join(root, 'in.html'), outputDir: root, homeDir: root, tmpDir: root,
      timeoutSeconds: 10, maxCpuSeconds: 5, maxMemoryBytes: 256*1024*1024, maxPids: 32, maxOutputBytes: 10*1024*1024, allowNetwork: false,
    });
    expect(cmd.cmd).toBe('/usr/bin/prlimit');
    expect(cmd.args).toContain('--unshare-net');
    expect(cmd.args.join(' ')).toContain('--cpu=5');
    expect(cmd.args.join(' ')).toContain('--nproc=32');
  });

  it('real execution: blocks network egress under bwrap --unshare-net', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-sbx-'));
    const home = path.join(root, 'home'); const tmp = path.join(root, 'tmp');
    fs.mkdirSync(home); fs.mkdirSync(tmp);
    const spec = buildSandboxedCommand('/usr/bin/curl', ['-sS', '--max-time', '2', 'https://example.com'], {
      workspaceRoot: root, inputFile: path.join(root, 'in.html'), outputDir: root, homeDir: home, tmpDir: tmp,
      timeoutSeconds: 10, maxCpuSeconds: 10, maxMemoryBytes: 256*1024*1024, maxPids: 64, maxOutputBytes: 10*1024*1024, allowNetwork: false,
    });
    const r = spawnSync(spec.cmd, spec.args, { env: spec.env, encoding: 'utf8', timeout: 15000 });
    expect(r.status).not.toBe(0);
    expect((r.stdout + r.stderr).toLowerCase()).toMatch(/could not resolve|network|failed|connection/);
  });
});

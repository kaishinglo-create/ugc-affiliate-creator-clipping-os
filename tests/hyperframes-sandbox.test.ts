import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { buildSandboxedCommand } from '../src/hyperframes-sandbox.js';

function runSandboxed(spec: { cmd: string; args: string[]; env: NodeJS.ProcessEnv }) {
  const run = () => spawnSync(spec.cmd, spec.args, { env: spec.env, encoding: 'utf8', timeout: 15000 });
  let r = run();
  // Transient userns resource exhaustion in constrained environments; retry for determinism.
  const nsErr = /namespace failed|resource temporarily unavailable/i;
  for (let i = 0; i < 10 && r.status !== 0 && nsErr.test(String(r.stderr || '')); i++) {
    spawnSync('sleep', ['0.2']);
    r = run();
  }
  return r;
}

function makePolicyRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-sbx-'));
  const outputDir = path.join(root, 'out');
  const homeDir = path.join(root, 'home');
  const tmpDir = path.join(root, 'tmp');
  const inputFile = path.join(root, 'input.html');
  fs.mkdirSync(outputDir, { recursive: true });
  fs.mkdirSync(homeDir, { recursive: true });
  fs.mkdirSync(tmpDir, { recursive: true });
  fs.writeFileSync(inputFile, '<html>ok</html>');
  return { root, outputDir, homeDir, tmpDir, inputFile };
}

describe('HF-02 sandbox (bwrap+prlimit)', () => {
  it('fails closed when network is not disabled', () => {
    const { root, outputDir, homeDir, tmpDir, inputFile } = makePolicyRoot();
    expect(() => buildSandboxedCommand('/usr/bin/echo', ['hi'], {
      workspaceRoot: root, inputFile, outputDir, homeDir, tmpDir,
      timeoutSeconds: 10, maxCpuSeconds: 10, maxMemoryBytes: 128 * 1024 * 1024, maxPids: 64, maxOutputBytes: 1024 * 1024, allowNetwork: true as any,
    })).toThrow(/NETWORK_MUST_BE_DISABLED/);
  });

  it('builds prlimit+bwrap command with net isolation and limits', () => {
    const { root, outputDir, homeDir, tmpDir, inputFile } = makePolicyRoot();
    const cmd = buildSandboxedCommand('/usr/bin/echo', ['ok'], {
      workspaceRoot: root, inputFile, outputDir, homeDir, tmpDir,
      timeoutSeconds: 10, maxCpuSeconds: 5, maxMemoryBytes: 256 * 1024 * 1024, maxPids: 32, maxOutputBytes: 10 * 1024 * 1024, allowNetwork: false,
    });
    expect(cmd.cmd).toBe('/usr/bin/prlimit');
    expect(cmd.args).toContain('--unshare-net');
    expect(cmd.args).toContain('--unshare-pid');
    expect(cmd.args).toContain('--unshare-ipc');
    expect(cmd.args).toContain('--die-with-parent');
    expect(cmd.args).toContain('--new-session');
    expect(cmd.args.join(' ')).toContain('--cpu=5');
    expect(cmd.args.join(' ')).toContain('--nproc=32');
    expect(cmd.args.join(' ')).toContain('--fsize=10485760');
    expect(cmd.args.join(' ')).toContain('--size 10485760 --tmpfs /tmp');
    // Must bind only the specific input file, not the whole workspace root.
    const joined = cmd.args.join('\n');
    expect(joined).toContain(`--ro-bind\n${inputFile}\n${inputFile}`);
    expect(joined).not.toContain(`--ro-bind\n${root}\n${root}`);
    // Free-only opt-out envs must be present in both env object and bwrap --setenv args.
    const optOuts: Record<string, string> = {
      HYPERFRAMES_NO_TELEMETRY: '1',
      DO_NOT_TRACK: '1',
      HYPERFRAMES_NO_UPDATE_CHECK: '1',
      HYPERFRAMES_NO_AUTO_INSTALL: '1',
      HYPERFRAMES_SKIP_SKILLS: '1',
      HYPERFRAMES_NO_OPTIONAL_INSTALL: '1',
    };
    for (const [k, v] of Object.entries(optOuts)) {
      expect(cmd.env[k]).toBe(v);
      const idx = cmd.args.indexOf(k);
      expect(idx).toBeGreaterThan(0);
      expect(cmd.args[idx - 1]).toBe('--setenv');
      expect(cmd.args[idx + 1]).toBe(v);
    }
  });

  it('rejects output/home/tmp outside workspace root', () => {
    const { root, inputFile } = makePolicyRoot();
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-outside-'));
    expect(() => buildSandboxedCommand('/usr/bin/echo', ['ok'], {
      workspaceRoot: root, inputFile, outputDir: outside, homeDir: path.join(root, 'home'), tmpDir: path.join(root, 'tmp'),
      timeoutSeconds: 10, maxCpuSeconds: 5, maxMemoryBytes: 256 * 1024 * 1024, maxPids: 32, maxOutputBytes: 10 * 1024 * 1024, allowNetwork: false,
    })).toThrow(/SANDBOX_PATH_OUTSIDE_WORKSPACE/);
  });

  it('real execution: blocks network egress under bwrap --unshare-net', () => {
    const { root, outputDir, homeDir, tmpDir, inputFile } = makePolicyRoot();
    const spec = buildSandboxedCommand('/usr/bin/curl', ['-sS', '--max-time', '2', 'https://example.com'], {
      workspaceRoot: root, inputFile, outputDir, homeDir, tmpDir,
      timeoutSeconds: 10, maxCpuSeconds: 10, maxMemoryBytes: 256 * 1024 * 1024, maxPids: 256, maxOutputBytes: 10 * 1024 * 1024, allowNetwork: false,
    });
    const r = runSandboxed(spec);
    expect(r.status).not.toBe(0);
    expect((r.stdout + r.stderr).toLowerCase()).toMatch(/could not resolve|network|failed|connection/);
  });

  it('real execution: cannot read secret file outside allowed binds', () => {
    const { root, outputDir, homeDir, tmpDir, inputFile } = makePolicyRoot();
    const secretDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-secret-'));
    const secretFile = path.join(secretDir, 'passwd-host-secret.txt');
    fs.writeFileSync(secretFile, 'TOP_SECRET_SHOULD_NOT_LEAK');

    const spec = buildSandboxedCommand('/usr/bin/cat', [secretFile], {
      workspaceRoot: root, inputFile, outputDir, homeDir, tmpDir,
      timeoutSeconds: 10, maxCpuSeconds: 10, maxMemoryBytes: 256 * 1024 * 1024, maxPids: 256, maxOutputBytes: 10 * 1024 * 1024, allowNetwork: false,
    });
    const r = runSandboxed(spec);
    expect(r.status).not.toBe(0);
    expect(r.stdout).not.toContain('TOP_SECRET_SHOULD_NOT_LEAK');
    expect((r.stdout + r.stderr).toLowerCase()).toMatch(/no such file|permission denied|cannot/);
  });

  it('real execution: cannot read unrelated workspace file (only input file is bound)', () => {
    const { root, outputDir, homeDir, tmpDir, inputFile } = makePolicyRoot();
    const siblingSecret = path.join(root, 'sibling-secret.txt');
    fs.writeFileSync(siblingSecret, 'SIBLING_SECRET');

    const spec = buildSandboxedCommand('/usr/bin/cat', [siblingSecret], {
      workspaceRoot: root, inputFile, outputDir, homeDir, tmpDir,
      timeoutSeconds: 10, maxCpuSeconds: 10, maxMemoryBytes: 256 * 1024 * 1024, maxPids: 256, maxOutputBytes: 10 * 1024 * 1024, allowNetwork: false,
    });
    const r = runSandboxed(spec);
    expect(r.status).not.toBe(0);
    expect(r.stdout).not.toContain('SIBLING_SECRET');
  });

  it('real execution: symlink escape to outside allowed area cannot be read', () => {
    const { root, outputDir, homeDir, tmpDir, inputFile } = makePolicyRoot();
    const secretDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-secret-'));
    const secretFile = path.join(secretDir, 'outside.txt');
    fs.writeFileSync(secretFile, 'OUTSIDE_SECRET');
    // Symlink placed inside writable outputDir points outside workspace/binds.
    const linkPath = path.join(outputDir, 'leak-link');
    fs.symlinkSync(secretFile, linkPath);

    const spec = buildSandboxedCommand('/usr/bin/cat', [linkPath], {
      workspaceRoot: root, inputFile, outputDir, homeDir, tmpDir,
      timeoutSeconds: 10, maxCpuSeconds: 10, maxMemoryBytes: 256 * 1024 * 1024, maxPids: 256, maxOutputBytes: 10 * 1024 * 1024, allowNetwork: false,
    });
    const r = runSandboxed(spec);
    expect(r.status).not.toBe(0);
    expect(r.stdout).not.toContain('OUTSIDE_SECRET');
  });

  it('real execution: allows reading the bound input file and writing to output dir', () => {
    const { root, outputDir, homeDir, tmpDir, inputFile } = makePolicyRoot();
    fs.writeFileSync(inputFile, 'INPUT_CONTENT');
    const outFile = path.join(outputDir, 'result.txt');
    // Use /usr/bin/sh to cat input and write output inside sandbox.
    const spec = buildSandboxedCommand('/usr/bin/sh', ['-c', 'cat "$1" > "$2"', 'sh', inputFile, outFile], {
      workspaceRoot: root, inputFile, outputDir, homeDir, tmpDir,
      timeoutSeconds: 10, maxCpuSeconds: 10, maxMemoryBytes: 256 * 1024 * 1024, maxPids: 256, maxOutputBytes: 10 * 1024 * 1024, allowNetwork: false,
    });
    const r = runSandboxed(spec);
    expect(r.status).toBe(0);
    expect(fs.readFileSync(outFile, 'utf8')).toBe('INPUT_CONTENT');
  });
});

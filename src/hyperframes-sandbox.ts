import fs from 'node:fs';
import path from 'node:path';

export type SandboxPolicy = {
  workspaceRoot: string; // realpath
  inputFile: string; // absolute, contained
  outputDir: string; // absolute, contained (workspace root)
  homeDir: string; // absolute, contained
  tmpDir: string; // absolute, contained
  timeoutSeconds: number;
  maxCpuSeconds: number;
  maxMemoryBytes: number;
  maxPids: number;
  maxOutputBytes: number;
  allowNetwork: false;
};

export type SandboxCommand = { cmd: string; args: string[]; env: NodeJS.ProcessEnv };

function mustExist(bin: string): string {
  if (!bin || !path.isAbsolute(bin) || !fs.existsSync(bin)) throw Object.assign(new Error(`BINARY_NOT_FOUND:${bin}`), { code: 'BINARY_NOT_FOUND' });
  return bin;
}

export function buildSandboxedCommand(innerCmd: string, innerArgs: string[], policy: SandboxPolicy): SandboxCommand {
  const bwrap = mustExist('/usr/bin/bwrap');
  const prlimit = mustExist('/usr/bin/prlimit');
  if (policy.allowNetwork !== false) throw Object.assign(new Error('NETWORK_MUST_BE_DISABLED'), { code: 'NETWORK_POLICY' });

  for (const p of [policy.workspaceRoot, policy.inputFile, policy.outputDir, policy.homeDir, policy.tmpDir]) {
    if (!path.isAbsolute(p)) throw Object.assign(new Error('SANDBOX_PATH_NOT_ABSOLUTE'), { code: 'SANDBOX_PATH' });
  }

  // read-only binds for system runtime only; no host home, no /etc secrets exposed except minimal resolver files may be absent (network is off anyway)
  const roBinds = ['/usr', '/bin', '/lib', '/lib64'];
  const bwrapArgs: string[] = [
    '--unshare-net',
    '--unshare-pid',
    '--unshare-ipc',
    '--die-with-parent',
    '--new-session',
    '--proc', '/proc',
    '--dev', '/dev',
    '--tmpfs', '/tmp',
  ];
  for (const b of roBinds) if (fs.existsSync(b)) bwrapArgs.push('--ro-bind', b, b);
  // chromium needs /etc fonts/ssl certs sometimes; bind read-only if present but do not expose /run secrets
  for (const b of ['/etc/fonts', '/etc/ssl/certs', '/etc/resolv.conf', '/usr/share']) {
    if (fs.existsSync(b)) bwrapArgs.push('--ro-bind', b, b);
  }
  // workspace: bind root read-only, then bind output/home/tmp writable
  bwrapArgs.push('--ro-bind', policy.workspaceRoot, policy.workspaceRoot);
  bwrapArgs.push('--bind', policy.outputDir, policy.outputDir);
  bwrapArgs.push('--bind', policy.homeDir, policy.homeDir);
  bwrapArgs.push('--bind', policy.tmpDir, policy.tmpDir);
  bwrapArgs.push('--chdir', policy.workspaceRoot);
  bwrapArgs.push('--setenv', 'HOME', policy.homeDir);
  bwrapArgs.push('--setenv', 'TMPDIR', policy.tmpDir);
  bwrapArgs.push('--setenv', 'TMP', policy.tmpDir);
  bwrapArgs.push('--setenv', 'TEMP', policy.tmpDir);
  bwrapArgs.push('--setenv', 'PATH', '/usr/bin:/bin');
  bwrapArgs.push('--setenv', 'NODE_ENV', 'production');
  bwrapArgs.push('--');

  // prlimit enforces cpu/as/nproc/fsize; applies to wrapped command
  const prlimitArgs = [
    `--cpu=${Math.max(1, Math.ceil(policy.maxCpuSeconds))}`,
    `--as=${Math.max(64 * 1024 * 1024, Math.floor(policy.maxMemoryBytes))}`,
    `--nproc=${Math.max(16, Math.floor(policy.maxPids))}`,
    `--fsize=${Math.max(1024 * 1024, Math.floor(policy.maxOutputBytes))}`,
  ];

  return {
    cmd: prlimit,
    args: [...prlimitArgs, '--', bwrap, ...bwrapArgs, innerCmd, ...innerArgs],
    env: { PATH: '/usr/bin:/bin', HOME: policy.homeDir, TMPDIR: policy.tmpDir, TMP: policy.tmpDir, TEMP: policy.tmpDir, NODE_ENV: 'production' },
  };
}

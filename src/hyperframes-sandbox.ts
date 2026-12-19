import fs from 'node:fs';
import path from 'node:path';
import { HYPERFRAMES_OPT_OUT_ENV } from './hyperframes-freeonly-guard.js';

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

function assertAbsolute(p: string, label: string): string {
  if (!p || !path.isAbsolute(p)) throw Object.assign(new Error(`SANDBOX_PATH_NOT_ABSOLUTE:${label}`), { code: 'SANDBOX_PATH' });
  return path.resolve(p);
}

function isUnderRoot(root: string, target: string): boolean {
  const rel = path.relative(root, target);
  return rel === '' || (!rel.startsWith('..' + path.sep) && rel !== '..' && !path.isAbsolute(rel));
}

function assertUnderRoot(root: string, target: string, label: string): void {
  if (!isUnderRoot(root, target)) throw Object.assign(new Error(`SANDBOX_PATH_OUTSIDE_WORKSPACE:${label}`), { code: 'SANDBOX_PATH' });
}

function assertStrictlyUnderRoot(root: string, target: string, label: string): void {
  const rel = path.relative(root, target);
  if (!rel || rel === '.' || rel.startsWith('..' + path.sep) || rel === '..' || path.isAbsolute(rel)) {
    throw Object.assign(new Error(`SANDBOX_PATH_OUTSIDE_WORKSPACE:${label}`), { code: 'SANDBOX_PATH' });
  }
}

function pushDirScaffold(args: string[], dirPath: string): void {
  // Create directory ancestry inside sandbox so bind mountpoints exist without exposing host content.
  const parts = dirPath.split(path.sep).filter(Boolean);
  let cur: string = path.sep;
  for (const part of parts) {
    cur = path.join(cur, part);
    args.push('--dir', cur);
  }
}

function pushFileMountScaffold(args: string[], filePath: string): void {
  pushDirScaffold(args, path.dirname(filePath));
}

export function buildSandboxedCommand(innerCmd: string, innerArgs: string[], policy: SandboxPolicy): SandboxCommand {
  const bwrap = mustExist('/usr/bin/bwrap');
  const prlimit = mustExist('/usr/bin/prlimit');
  if (policy.allowNetwork !== false) throw Object.assign(new Error('NETWORK_MUST_BE_DISABLED'), { code: 'NETWORK_POLICY' });

  const workspaceRoot = assertAbsolute(policy.workspaceRoot, 'workspaceRoot');
  const inputFile = assertAbsolute(policy.inputFile, 'inputFile');
  const outputDir = assertAbsolute(policy.outputDir, 'outputDir');
  const homeDir = assertAbsolute(policy.homeDir, 'homeDir');
  const tmpDir = assertAbsolute(policy.tmpDir, 'tmpDir');

  for (const [p, label] of [[outputDir, 'outputDir'], [homeDir, 'homeDir'], [tmpDir, 'tmpDir']] as const) {
    assertStrictlyUnderRoot(workspaceRoot, p, label);
  }
  // Input must exist, be a file, and be contained in workspace root.
  assertUnderRoot(workspaceRoot, inputFile, 'inputFile');
  if (!fs.existsSync(inputFile) || !fs.statSync(inputFile).isFile()) {
    throw Object.assign(new Error('SANDBOX_INPUT_NOT_FOUND'), { code: 'SANDBOX_PATH' });
  }

  // Minimal read-only system binds. No host workspace root bind, no /etc secrets.
  const roBinds = ['/usr', '/bin', '/lib', '/lib64'];
  const bwrapArgs: string[] = [
    '--unshare-net',
    '--unshare-pid',
    '--unshare-ipc',
    '--die-with-parent',
    '--new-session',
    '--proc', '/proc',
    '--dev', '/dev',
    '--size', String(Math.max(1, Math.floor(policy.maxOutputBytes))),
    '--tmpfs', '/tmp',
  ];
  for (const b of roBinds) if (fs.existsSync(b)) bwrapArgs.push('--ro-bind', b, b);

  // Create empty dir scaffolding for needed paths only, then bind exact targets.
  // This avoids exposing unrelated workspace files.
  pushFileMountScaffold(bwrapArgs, inputFile);
  // Bind the input file read-only. Parent dir is an empty scaffold (no sibling leakage).
  bwrapArgs.push('--ro-bind', inputFile, inputFile);

  for (const dir of [outputDir, homeDir, tmpDir]) {
    pushDirScaffold(bwrapArgs, dir);
    bwrapArgs.push('--bind', dir, dir);
  }

  bwrapArgs.push('--chdir', outputDir);
  bwrapArgs.push('--setenv', 'HOME', homeDir);
  bwrapArgs.push('--setenv', 'TMPDIR', tmpDir);
  bwrapArgs.push('--setenv', 'TMP', tmpDir);
  bwrapArgs.push('--setenv', 'TEMP', tmpDir);
  bwrapArgs.push('--setenv', 'PATH', '/usr/bin:/bin');
  bwrapArgs.push('--setenv', 'NODE_ENV', 'production');
  for (const [k, v] of Object.entries(HYPERFRAMES_OPT_OUT_ENV)) bwrapArgs.push('--setenv', k, v);
  bwrapArgs.push('--');

  // prlimit enforces cpu/as/nproc/fsize; applies to wrapped command
  const prlimitArgs = [
    `--cpu=${Math.max(1, Math.ceil(policy.maxCpuSeconds))}`,
    `--as=${Math.max(64 * 1024 * 1024, Math.floor(policy.maxMemoryBytes))}`,
    `--nproc=${Math.max(16, Math.floor(policy.maxPids))}`,
    `--fsize=${Math.max(1, Math.floor(policy.maxOutputBytes))}`,
  ];

  return {
    cmd: prlimit,
    args: [...prlimitArgs, '--', bwrap, ...bwrapArgs, innerCmd, ...innerArgs],
    env: { PATH: '/usr/bin:/bin', HOME: homeDir, TMPDIR: tmpDir, TMP: tmpDir, TEMP: tmpDir, NODE_ENV: 'production', ...HYPERFRAMES_OPT_OUT_ENV },
  };
}

import fs from 'node:fs';
import path from 'node:path';

export type ResourceLimits = {
  cpuMax?: string; // e.g. "20000 100000"
  memoryMaxBytes: number;
  pidsMax: number;
  ioMax?: string; // optional, best-effort
};

export type CgroupV2Capability = {
  supported: boolean;
  mountPoint: string;
  controllers: string[];
  delegated: boolean;
  canWriteLimits: boolean;
  reasons: string[];
};

const DEFAULT_MOUNT = '/sys/fs/cgroup';

function readTextMaybe(p: string): string | null { try { return fs.readFileSync(p, 'utf8'); } catch { return null; } }

export function detectCgroupV2(root = DEFAULT_MOUNT): CgroupV2Capability {
  const reasons: string[] = [];
  const mountPoint = root;
  const controllersFile = path.join(mountPoint, 'cgroup.controllers');
  const subtreeFile = path.join(mountPoint, 'cgroup.subtree_control');
  const controllers = (readTextMaybe(controllersFile) ?? '').trim().split(/\s+/).filter(Boolean);
  const supported = fs.existsSync(controllersFile) && fs.existsSync(path.join(mountPoint, 'cgroup.procs'));
  if (!supported) reasons.push('CGROUP_V2_NOT_AVAILABLE');
  const needed = ['cpu', 'memory', 'pids'];
  for (const n of needed) if (!controllers.includes(n)) reasons.push(`CONTROLLER_MISSING:${n}`);
  const subtree = (readTextMaybe(subtreeFile) ?? '').trim();
  const delegated = needed.every((n) => subtree.includes(n));
  if (!delegated) reasons.push('CONTROLLERS_NOT_DELEGATED');
  // canWriteLimits requires a writable delegated child area; probe a temp dir under mount
  let canWriteLimits = false;
  if (supported && delegated) {
    const probe = path.join(mountPoint, `hf-probe-${process.pid}-${Date.now()}`);
    try {
      fs.mkdirSync(probe);
      fs.writeFileSync(path.join(probe, 'cgroup.procs'), '');
      canWriteLimits = true;
      fs.rmdirSync(probe);
    } catch (e: any) {
      reasons.push(`NOT_WRITABLE:${String(e?.code ?? e?.message ?? e)}`);
    }
  }
  return { supported, mountPoint, controllers, delegated, canWriteLimits, reasons };
}

export type JobCgroup = { dir: string; created: boolean };

export function createJobCgroup(cap: CgroupV2Capability, jobId: string): JobCgroup {
  if (!cap.supported || !cap.canWriteLimits) {
    throw Object.assign(new Error(`CGROUP_UNAVAILABLE:${cap.reasons.join(',')}`), { code: 'CGROUP_UNAVAILABLE' });
  }
  const safe = jobId.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 64);
  const dir = path.join(cap.mountPoint, `hf-job-${safe}-${process.pid}`);
  fs.mkdirSync(dir, { recursive: false });
  return { dir, created: true };
}

export function applyCgroupLimits(cg: JobCgroup, limits: ResourceLimits): void {
  fs.writeFileSync(path.join(cg.dir, 'memory.max'), String(Math.max(64 * 1024 * 1024, Math.floor(limits.memoryMaxBytes))));
  fs.writeFileSync(path.join(cg.dir, 'pids.max'), String(Math.max(16, Math.floor(limits.pidsMax))));
  if (limits.cpuMax) fs.writeFileSync(path.join(cg.dir, 'cpu.max'), limits.cpuMax);
  if (limits.ioMax) {
    try { fs.writeFileSync(path.join(cg.dir, 'io.max'), limits.ioMax); } catch { /* best-effort; quota handled elsewhere */ }
  }
}

export function addPidToCgroup(cg: JobCgroup, pid: number): void {
  fs.writeFileSync(path.join(cg.dir, 'cgroup.procs'), String(pid));
}

export function readCgroupOomKillCount(cg: JobCgroup): number {
  const t = readTextMaybe(path.join(cg.dir, 'memory.events')) ?? '';
  const m = t.match(/^oom_kill\s+(\d+)/m);
  return m ? Number(m[1]) : 0;
}

export function listCgroupPids(cg: JobCgroup): number[] {
  const t = readTextMaybe(path.join(cg.dir, 'cgroup.procs')) ?? '';
  return t.split(/\s+/).filter(Boolean).map((x) => Number(x)).filter((n) => Number.isFinite(n) && n > 0);
}

export function killCgroup(cg: JobCgroup, signal: NodeJS.Signals = 'SIGKILL'): void {
  // Prefer cgroup.kill when available (kernel 5.14+)
  const killFile = path.join(cg.dir, 'cgroup.kill');
  try { fs.writeFileSync(killFile, '1'); return; } catch { /* fallback */ }
  for (const pid of listCgroupPids(cg)) {
    try { process.kill(pid, signal); } catch { /* gone */ }
  }
}

export function cleanupCgroup(cg: JobCgroup): void {
  try { killCgroup(cg, 'SIGKILL'); } catch { /* best effort */ }
  // wait briefly for pids to drain
  for (let i = 0; i < 20; i++) {
    const pids = listCgroupPids(cg);
    if (pids.length === 0) break;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
  }
  try { fs.rmdirSync(cg.dir); } catch { /* may remain if not delegated/empty; caller can log */ }
}

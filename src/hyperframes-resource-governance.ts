import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export type ResourceLimits = {
  cpuMax: string;
  cpuMaxSeconds: number;
  memoryMaxBytes: number;
  pidsMax: number;
};

export type CgroupFileSystem = {
  exists(path: string): boolean;
  read(path: string): string;
  access(path: string, mode: number): boolean;
  mkdir(path: string): void;
  write(path: string, value: string): void;
  rmdir(path: string): void;
  sleep(milliseconds: number): void;
};

const systemFs: CgroupFileSystem = {
  exists: (file) => fs.existsSync(file),
  read: (file) => fs.readFileSync(file, 'utf8'),
  access: (file, mode) => {
    try { fs.accessSync(file, mode); return true; } catch { return false; }
  },
  mkdir: (dir) => fs.mkdirSync(dir),
  write: (file, value) => fs.writeFileSync(file, value),
  rmdir: (dir) => fs.rmdirSync(dir),
  sleep: (milliseconds) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, milliseconds),
};

const DEFAULT_MOUNT = '/sys/fs/cgroup';
const REQUIRED_FILES = [
  'cgroup.controllers',
  'cgroup.subtree_control',
  'cgroup.procs',
  'cgroup.events',
  'cgroup.kill',
  'cpu.max',
  'cpu.stat',
  'memory.max',
  'memory.swap.max',
  'memory.oom.group',
  'memory.events',
  'pids.max',
] as const;
const WRITABLE_FILES = ['cgroup.procs', 'cgroup.kill', 'cpu.max', 'memory.max', 'memory.swap.max', 'memory.oom.group', 'pids.max'] as const;
const CONTROLLERS = ['cpu', 'memory', 'pids'] as const;

export function currentCgroupV2Root(
  mountPoint = DEFAULT_MOUNT,
  membership = fs.readFileSync('/proc/self/cgroup', 'utf8'),
): string {
  const unified = membership.split(/\n/).map((line) => /^0::(.*)$/.exec(line)?.[1]).find((value) => value !== undefined);
  if (unified === undefined || !unified.startsWith('/')) throw cgroupUnavailable(['CGROUP_V2_MEMBERSHIP_UNAVAILABLE']);
  const root = path.resolve(mountPoint, `.${unified}`);
  const relative = path.relative(path.resolve(mountPoint), root);
  if (relative.startsWith('..') || path.isAbsolute(relative)) throw cgroupUnavailable(['CGROUP_V2_MEMBERSHIP_INVALID']);
  return root;
}

export type CgroupV2Capability = {
  supported: boolean;
  mountPoint: string;
  controllers: string[];
  delegated: boolean;
  canWriteLimits: boolean;
  quotasAvailable: boolean;
  oomCountersAvailable: boolean;
  killSupported: boolean;
  reasons: string[];
};

export type JobCgroup = {
  dir: string;
  created: true;
  cpuUsageStartUsec: number;
  oomStart: { oom: number; oomKill: number };
};

export function cgroupUnavailable(reasons: string[]): Error {
  return Object.assign(new Error(`CGROUP_UNAVAILABLE:${reasons.join(',')}`), { code: 'CGROUP_UNAVAILABLE' });
}

function tokens(value: string): string[] {
  return value.trim().split(/\s+/).filter(Boolean);
}

function parseCounterFile(value: string, required: string[]): Record<string, number> | null {
  const parsed: Record<string, number> = {};
  for (const line of value.trim().split(/\n/)) {
    const match = /^([a-z_]+)\s+(\d+)\s*$/.exec(line);
    if (!match) continue;
    parsed[match[1]!] = Number(match[2]);
  }
  if (required.some((key) => !Number.isSafeInteger(parsed[key]) || parsed[key]! < 0)) return null;
  return parsed;
}

function readOomCounters(dir: string, io: CgroupFileSystem): { oom: number; oomKill: number } {
  const counters = parseCounterFile(io.read(path.join(dir, 'memory.events')), ['oom', 'oom_kill']);
  if (!counters) throw cgroupUnavailable(['OOM_COUNTERS_INVALID']);
  return { oom: counters.oom!, oomKill: counters.oom_kill! };
}

export function readCgroupCpuUsageUsec(cg: Pick<JobCgroup, 'dir'>, io: CgroupFileSystem = systemFs): number {
  const counters = parseCounterFile(io.read(path.join(cg.dir, 'cpu.stat')), ['usage_usec']);
  if (!counters) throw cgroupUnavailable(['CPU_COUNTER_INVALID']);
  return counters.usage_usec!;
}

function parseCpuMax(value: string): { quota: number; period: number } | null {
  const [quotaText, periodText, ...extra] = tokens(value);
  if (!quotaText || !periodText || extra.length > 0) return null;
  const period = Number(periodText);
  const quota = quotaText === 'max' ? Number.POSITIVE_INFINITY : Number(quotaText);
  if (!(period > 0 && Number.isSafeInteger(period)) || !(quota > 0 && (Number.isSafeInteger(quota) || quota === Number.POSITIVE_INFINITY))) return null;
  return { quota, period };
}

function validLimit(value: string, allowZero = false): boolean {
  const normalized = value.trim();
  return normalized === 'max' || (/^\d+$/.test(normalized) && Number.isSafeInteger(Number(normalized)) && (allowZero ? Number(normalized) >= 0 : Number(normalized) > 0));
}

function readMaybe(io: CgroupFileSystem, file: string): string | null {
  try { return io.read(file); } catch { return null; }
}

function assertLimits(limits: ResourceLimits): void {
  const cpu = parseCpuMax(limits.cpuMax);
  if (!cpu || !Number.isFinite(cpu.quota)) throw cgroupUnavailable(['CPU_QUOTA_INVALID']);
  if (!Number.isSafeInteger(limits.memoryMaxBytes) || limits.memoryMaxBytes <= 0) throw cgroupUnavailable(['MEMORY_QUOTA_INVALID']);
  if (!Number.isSafeInteger(limits.pidsMax) || limits.pidsMax <= 0) throw cgroupUnavailable(['PIDS_QUOTA_INVALID']);
  if (!Number.isFinite(limits.cpuMaxSeconds) || limits.cpuMaxSeconds <= 0) throw cgroupUnavailable(['CPU_BUDGET_INVALID']);
}

export function detectCgroupV2(root = DEFAULT_MOUNT, io: CgroupFileSystem = systemFs): CgroupV2Capability {
  const mountPoint = path.resolve(root);
  const reasons: string[] = [];
  const has = (name: string) => io.exists(path.join(mountPoint, name));
  const controllersText = has('cgroup.controllers') ? readMaybe(io, path.join(mountPoint, 'cgroup.controllers')) : null;
  const controllers = controllersText === null ? [] : tokens(controllersText);
  const supported = has('cgroup.controllers') && has('cgroup.procs');
  if (!supported) reasons.push('CGROUP_V2_NOT_AVAILABLE');

  for (const name of REQUIRED_FILES) if (!has(name)) reasons.push(`CGROUP_FILE_MISSING:${name}`);
  for (const controller of CONTROLLERS) {
    if (!controllers.includes(controller)) reasons.push(`CONTROLLER_MISSING:${controller}`);
  }
  const subtreeText = has('cgroup.subtree_control') ? readMaybe(io, path.join(mountPoint, 'cgroup.subtree_control')) : null;
  const subtree = subtreeText === null ? [] : tokens(subtreeText.replaceAll('+', ''));
  const delegated = CONTROLLERS.every((controller) => subtree.includes(controller));
  if (!delegated) reasons.push('CONTROLLERS_NOT_DELEGATED');

  const cpuMax = readMaybe(io, path.join(mountPoint, 'cpu.max'));
  const memoryMax = readMaybe(io, path.join(mountPoint, 'memory.max'));
  const memorySwapMax = readMaybe(io, path.join(mountPoint, 'memory.swap.max'));
  const memoryOomGroup = readMaybe(io, path.join(mountPoint, 'memory.oom.group'));
  const pidsMax = readMaybe(io, path.join(mountPoint, 'pids.max'));
  const cpuStat = readMaybe(io, path.join(mountPoint, 'cpu.stat'));
  const quotasAvailable = ['cpu.max', 'memory.max', 'pids.max', 'cpu.stat'].every(has)
    && cpuMax !== null && parseCpuMax(cpuMax) !== null
    && memoryMax !== null && validLimit(memoryMax)
    && memorySwapMax !== null && validLimit(memorySwapMax, true)
    && memoryOomGroup !== null && /^[01]$/.test(memoryOomGroup.trim())
    && pidsMax !== null && validLimit(pidsMax)
    && cpuStat !== null && parseCounterFile(cpuStat, ['usage_usec']) !== null;
  if (!quotasAvailable) reasons.push('RESOURCE_QUOTAS_UNAVAILABLE');

  let oomCountersAvailable = false;
  if (has('memory.events')) {
    try { readOomCounters(mountPoint, io); oomCountersAvailable = true; } catch { /* reported below */ }
  }
  if (!oomCountersAvailable) reasons.push('OOM_COUNTERS_UNAVAILABLE');

  const killSupported = has('cgroup.kill');
  if (!killSupported) reasons.push('CGROUP_KILL_UNAVAILABLE');

  const canWriteLimits = io.access(mountPoint, fs.constants.W_OK)
    && WRITABLE_FILES.every((name) => has(name) && io.access(path.join(mountPoint, name), fs.constants.W_OK));
  if (!canWriteLimits) reasons.push('CGROUP_DELEGATION_NOT_WRITABLE');

  return {
    supported,
    mountPoint,
    controllers,
    delegated,
    canWriteLimits,
    quotasAvailable,
    oomCountersAvailable,
    killSupported,
    reasons: [...new Set(reasons)],
  };
}

export function createJobCgroup(
  cap: CgroupV2Capability,
  jobId: string,
  io: CgroupFileSystem = systemFs,
  idFactory: () => string = randomUUID,
): JobCgroup {
  if (!cap.supported || !CONTROLLERS.every((controller) => cap.controllers.includes(controller))
    || !cap.delegated || !cap.canWriteLimits || !cap.quotasAvailable || !cap.oomCountersAvailable || !cap.killSupported) {
    throw cgroupUnavailable(cap.reasons.length ? cap.reasons : ['CAPABILITY_INCOMPLETE']);
  }
  const safe = jobId.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 64) || 'job';
  const dir = path.join(cap.mountPoint, `hf-job-${safe}-${idFactory().replace(/[^A-Za-z0-9-]/g, '').slice(0, 32)}`);
  try { io.mkdir(dir); } catch (error) {
    throw cgroupUnavailable([`CGROUP_CREATE_FAILED:${String((error as NodeJS.ErrnoException).code ?? 'UNKNOWN')}`]);
  }
  try {
    for (const file of REQUIRED_FILES) {
      if (!io.exists(path.join(dir, file))) throw cgroupUnavailable([`JOB_CGROUP_FILE_MISSING:${file}`]);
    }
    for (const file of WRITABLE_FILES) {
      if (!io.access(path.join(dir, file), fs.constants.W_OK)) throw cgroupUnavailable([`JOB_CGROUP_FILE_NOT_WRITABLE:${file}`]);
    }
    const oomStart = readOomCounters(dir, io);
    const cpuUsageStartUsec = readCgroupCpuUsageUsec({ dir }, io);
    return { dir, created: true, cpuUsageStartUsec, oomStart };
  } catch (error) {
    try { io.rmdir(dir); } catch { /* retain the primary fail-closed error */ }
    throw error;
  }
}

export function applyCgroupLimits(cg: Pick<JobCgroup, 'dir'>, limits: ResourceLimits, io: CgroupFileSystem = systemFs): void {
  assertLimits(limits);
  const values: Array<[string, string]> = [
    ['cpu.max', limits.cpuMax],
    ['memory.max', String(limits.memoryMaxBytes)],
    ['memory.swap.max', '0'],
    ['memory.oom.group', '1'],
    ['pids.max', String(limits.pidsMax)],
  ];
  try {
    for (const [file, value] of values) {
      io.write(path.join(cg.dir, file), value);
      const actual = io.read(path.join(cg.dir, file)).trim();
      if (file === 'cpu.max') {
        if (actual !== value) throw cgroupUnavailable(['CPU_QUOTA_NOT_APPLIED']);
      } else if (Number(actual) !== Number(value)) {
        const label = file === 'memory.max' ? 'MEMORY' : file === 'memory.swap.max' ? 'MEMORY_SWAP' : file === 'memory.oom.group' ? 'OOM_GROUP' : 'PIDS';
        throw cgroupUnavailable([`${label}_QUOTA_NOT_APPLIED`]);
      }
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'CGROUP_UNAVAILABLE') throw error;
    throw cgroupUnavailable([`RESOURCE_QUOTA_WRITE_FAILED:${String((error as NodeJS.ErrnoException).code ?? 'UNKNOWN')}`]);
  }
}

export function addPidToCgroup(cg: Pick<JobCgroup, 'dir'>, pid: number, io: CgroupFileSystem = systemFs): void {
  if (!Number.isSafeInteger(pid) || pid <= 0) throw cgroupUnavailable(['INVALID_PROCESS_ID']);
  try { io.write(path.join(cg.dir, 'cgroup.procs'), String(pid)); } catch (error) {
    throw cgroupUnavailable([`PROCESS_ATTACH_FAILED:${String((error as NodeJS.ErrnoException).code ?? 'UNKNOWN')}`]);
  }
}

export function readCgroupOomKillCount(cg: Pick<JobCgroup, 'dir'>, io: CgroupFileSystem = systemFs): number {
  return readOomCounters(cg.dir, io).oomKill;
}

export function checkCgroupHealth(
  cg: JobCgroup,
  limits: Pick<ResourceLimits, 'cpuMaxSeconds'>,
  io: CgroupFileSystem = systemFs,
): 'OOM' | 'CPU_LIMIT_EXCEEDED' | null {
  const oom = readOomCounters(cg.dir, io);
  if (oom.oom > cg.oomStart.oom || oom.oomKill > cg.oomStart.oomKill) return 'OOM';
  const cpuUsec = readCgroupCpuUsageUsec(cg, io) - cg.cpuUsageStartUsec;
  if (cpuUsec < 0) throw cgroupUnavailable(['CPU_COUNTER_RESET']);
  if (cpuUsec > limits.cpuMaxSeconds * 1_000_000) return 'CPU_LIMIT_EXCEEDED';
  return null;
}

function populated(dir: string, io: CgroupFileSystem): boolean {
  const counters = parseCounterFile(io.read(path.join(dir, 'cgroup.events')), ['populated']);
  if (!counters || counters.populated! > 1) throw cgroupUnavailable(['CGROUP_EVENTS_INVALID']);
  return counters.populated === 1;
}

export function killCgroup(cg: Pick<JobCgroup, 'dir'>, io: CgroupFileSystem = systemFs): void {
  const killFile = path.join(cg.dir, 'cgroup.kill');
  if (!io.exists(killFile) || !io.access(killFile, fs.constants.W_OK)) throw cgroupUnavailable(['CGROUP_KILL_UNAVAILABLE']);
  try { io.write(killFile, '1'); } catch (error) {
    throw cgroupUnavailable([`CGROUP_KILL_FAILED:${String((error as NodeJS.ErrnoException).code ?? 'UNKNOWN')}`]);
  }
}

export function cleanupCgroup(cg: Pick<JobCgroup, 'dir'>, io: CgroupFileSystem = systemFs): void {
  const killFile = path.join(cg.dir, 'cgroup.kill');
  if (!io.exists(killFile) || !io.access(killFile, fs.constants.W_OK)) throw cgroupUnavailable(['CGROUP_KILL_UNAVAILABLE']);
  if (populated(cg.dir, io)) killCgroup(cg, io);
  for (let i = 0; i < 40 && populated(cg.dir, io); i++) io.sleep(25);
  if (populated(cg.dir, io)) throw cgroupUnavailable(['CGROUP_DID_NOT_DRAIN']);
  try { io.rmdir(cg.dir); } catch (error) {
    throw cgroupUnavailable([`CGROUP_CLEANUP_FAILED:${String((error as NodeJS.ErrnoException).code ?? 'UNKNOWN')}`]);
  }
}

export function prepareJobCgroup(
  root: string,
  jobId: string,
  limits: ResourceLimits,
  io: CgroupFileSystem = systemFs,
  idFactory: () => string = randomUUID,
): JobCgroup {
  const cap = detectCgroupV2(root, io);
  if (!cap.supported || !CONTROLLERS.every((controller) => cap.controllers.includes(controller))
    || !cap.delegated || !cap.canWriteLimits || !cap.quotasAvailable || !cap.oomCountersAvailable || !cap.killSupported) {
    throw cgroupUnavailable(cap.reasons);
  }
  const cg = createJobCgroup(cap, jobId, io, idFactory);
  try {
    applyCgroupLimits(cg, limits, io);
    // Validate the counters after creation as well; the child cgroup is the
    // source of truth for OOM/CPU evidence, not the parent delegation.
    readOomCounters(cg.dir, io);
    readCgroupCpuUsageUsec(cg, io);
    return cg;
  } catch (error) {
    try { cleanupCgroup(cg, io); } catch { /* never run a child without proven controls */ }
    throw error;
  }
}

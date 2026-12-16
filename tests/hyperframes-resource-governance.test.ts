import { describe, expect, it } from 'vitest';
import path from 'node:path';
import {
  addPidToCgroup,
  applyCgroupLimits,
  checkCgroupHealth,
  cleanupCgroup,
  currentCgroupV2Root,
  detectCgroupV2,
  prepareJobCgroup,
  type CgroupFileSystem,
} from '../src/hyperframes-resource-governance.js';

const limits = { cpuMax: '100000 100000', cpuMaxSeconds: 30, memoryMaxBytes: 128 * 1024 * 1024, pidsMax: 32 };

class FakeCgroupFs implements CgroupFileSystem {
  readonly files = new Map<string, string>();
  readonly directories = new Set<string>();
  readonly writes: Array<[string, string]> = [];
  readonly deniedWrites = new Set<string>();
  readonly ignoredWrites = new Set<string>();
  readonly missing = new Set<string>();

  constructor(readonly root = '/fake-cgroup/delegated') {
    this.directories.add(root);
    this.seed(root, {
      'cgroup.controllers': 'cpu memory pids',
      'cgroup.subtree_control': 'cpu memory pids',
      'cgroup.procs': '',
      'cgroup.events': 'populated 0\nfrozen 0\n',
      'cgroup.kill': '',
      'cpu.max': 'max 100000',
      'cpu.stat': 'usage_usec 0\nuser_usec 0\nsystem_usec 0\n',
      'memory.max': 'max',
      'memory.swap.max': 'max',
      'memory.oom.group': '0',
      'memory.events': 'low 0\nhigh 0\nmax 0\noom 0\noom_kill 0\noom_group_kill 0\n',
      'pids.max': 'max',
    });
  }

  private seed(dir: string, values: Record<string, string>): void {
    for (const [file, value] of Object.entries(values)) this.files.set(path.join(dir, file), value);
  }

  exists(file: string): boolean {
    return !this.missing.has(file) && (this.files.has(file) || this.directories.has(file));
  }

  read(file: string): string {
    if (!this.exists(file) || !this.files.has(file)) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
    return this.files.get(file)!;
  }

  access(file: string): boolean {
    return this.exists(file) && !this.deniedWrites.has(file);
  }

  mkdir(dir: string): void {
    if (this.directories.has(dir)) throw Object.assign(new Error('EEXIST'), { code: 'EEXIST' });
    this.directories.add(dir);
    this.seed(dir, {
      'cgroup.controllers': '',
      'cgroup.subtree_control': '',
      'cgroup.procs': '',
      'cgroup.events': 'populated 0\nfrozen 0\n',
      'cgroup.kill': '',
      'cpu.max': 'max 100000',
      'cpu.stat': 'usage_usec 0\nuser_usec 0\nsystem_usec 0\n',
      'memory.max': 'max',
      'memory.swap.max': 'max',
      'memory.oom.group': '0',
      'memory.events': 'low 0\nhigh 0\nmax 0\noom 0\noom_kill 0\noom_group_kill 0\n',
      'pids.max': 'max',
    });
  }

  write(file: string, value: string): void {
    this.writes.push([file, value]);
    if (!this.exists(file) || this.deniedWrites.has(file)) throw Object.assign(new Error('EACCES'), { code: 'EACCES' });
    if (this.ignoredWrites.has(file)) return;
    if (file.endsWith('/cgroup.kill')) {
      this.files.set(file, value);
      this.files.set(path.join(path.dirname(file), 'cgroup.procs'), '');
      this.files.set(path.join(path.dirname(file), 'cgroup.events'), 'populated 0\nfrozen 0\n');
      return;
    }
    if (file.endsWith('/cgroup.procs')) {
      this.files.set(file, `${this.files.get(file) ?? ''}${value}\n`);
      this.files.set(path.join(path.dirname(file), 'cgroup.events'), 'populated 1\nfrozen 0\n');
      return;
    }
    this.files.set(file, value);
  }

  rmdir(dir: string): void {
    if (!this.directories.has(dir)) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
    for (const file of this.files.keys()) if (file.startsWith(`${dir}/`)) this.files.delete(file);
    this.directories.delete(dir);
  }

  sleep(): void {}

  set(file: string, value: string): void { this.files.set(file, value); }
}

describe('Hyperframes cgroup-v2 resource governance provider', () => {
  it('maps only unified cgroup membership beneath the selected mount', () => {
    expect(currentCgroupV2Root('/sys/fs/cgroup', '0::/user.slice/user-1000.slice\n')).toBe('/sys/fs/cgroup/user.slice/user-1000.slice');
    expect(() => currentCgroupV2Root('/sys/fs/cgroup', '0::/../../etc')).toThrow(/CGROUP_V2_MEMBERSHIP_INVALID/);
    expect(() => currentCgroupV2Root('/sys/fs/cgroup', '1:memory:/legacy')).toThrow(/CGROUP_V2_MEMBERSHIP_UNAVAILABLE/);
  });

  it('detects a fully delegated cgroup without mutating the filesystem', () => {
    const fake = new FakeCgroupFs();
    const cap = detectCgroupV2(fake.root, fake);
    expect(cap).toMatchObject({
      supported: true,
      controllers: ['cpu', 'memory', 'pids'],
      delegated: true,
      canWriteLimits: true,
      quotasAvailable: true,
      oomCountersAvailable: true,
      killSupported: true,
      reasons: [],
    });
    expect(fake.writes).toEqual([]);
  });

  it.each([
    { label: 'cpu controller', file: 'cgroup.controllers', value: 'memory pids', reason: 'CONTROLLER_MISSING:cpu' },
    { label: 'memory controller', file: 'cgroup.controllers', value: 'cpu pids', reason: 'CONTROLLER_MISSING:memory' },
    { label: 'pids controller', file: 'cgroup.controllers', value: 'cpu memory', reason: 'CONTROLLER_MISSING:pids' },
    { label: 'cpu delegation', file: 'cgroup.subtree_control', value: 'memory pids', reason: 'CONTROLLERS_NOT_DELEGATED' },
    { label: 'memory delegation', file: 'cgroup.subtree_control', value: 'cpu pids', reason: 'CONTROLLERS_NOT_DELEGATED' },
    { label: 'pids delegation', file: 'cgroup.subtree_control', value: 'cpu memory', reason: 'CONTROLLERS_NOT_DELEGATED' },
    { label: 'cpu quota file', file: 'cpu.max', value: null, reason: 'CGROUP_FILE_MISSING:cpu.max' },
    { label: 'memory quota file', file: 'memory.max', value: null, reason: 'CGROUP_FILE_MISSING:memory.max' },
    { label: 'swap quota file', file: 'memory.swap.max', value: null, reason: 'CGROUP_FILE_MISSING:memory.swap.max' },
    { label: 'OOM group control', file: 'memory.oom.group', value: null, reason: 'CGROUP_FILE_MISSING:memory.oom.group' },
    { label: 'pids quota file', file: 'pids.max', value: null, reason: 'CGROUP_FILE_MISSING:pids.max' },
    { label: 'OOM counters', file: 'memory.events', value: null, reason: 'OOM_COUNTERS_UNAVAILABLE' },
    { label: 'malformed OOM counters', file: 'memory.events', value: 'oom invalid\noom_kill 0\n', reason: 'OOM_COUNTERS_UNAVAILABLE' },
    { label: 'cgroup.kill', file: 'cgroup.kill', value: null, reason: 'CGROUP_KILL_UNAVAILABLE' },
  ])('fails closed when $label is unavailable', ({ file, value, reason }) => {
    const fake = new FakeCgroupFs();
    const absolute = path.join(fake.root, file);
    if (value === null) fake.missing.add(absolute);
    else fake.set(absolute, value);
    const cap = detectCgroupV2(fake.root, fake);
    expect(cap.reasons).toContain(reason);
    expect(() => prepareJobCgroup(fake.root, 'job', limits, fake, () => 'fixed-id')).toThrow(/CGROUP_UNAVAILABLE/);
    expect(fake.writes).toEqual([]);
  });

  it.each(['cpu.max', 'memory.max', 'memory.swap.max', 'memory.oom.group', 'pids.max', 'cgroup.procs', 'cgroup.kill'])('fails closed when %s is not writable', (file) => {
    const fake = new FakeCgroupFs();
    fake.deniedWrites.add(path.join(fake.root, file));
    expect(detectCgroupV2(fake.root, fake).canWriteLimits).toBe(false);
    expect(() => prepareJobCgroup(fake.root, 'job', limits, fake, () => 'fixed-id')).toThrow(/CGROUP_UNAVAILABLE/);
    expect(fake.writes).toEqual([]);
  });

  it('fails closed when the delegated parent cannot create child cgroups', () => {
    const fake = new FakeCgroupFs();
    fake.deniedWrites.add(fake.root);
    expect(detectCgroupV2(fake.root, fake).reasons).toContain('CGROUP_DELEGATION_NOT_WRITABLE');
    expect(() => prepareJobCgroup(fake.root, 'job', limits, fake, () => 'fixed-id')).toThrow(/CGROUP_UNAVAILABLE/);
    expect(fake.writes).toEqual([]);
  });

  it('applies and verifies all mandatory aggregate quotas before a job can start', () => {
    const fake = new FakeCgroupFs();
    const cg = prepareJobCgroup(fake.root, 'render/one', limits, fake, () => 'fixed-id');
    expect(path.basename(cg.dir)).toBe('hf-job-render_one-fixed-id');
    expect(fake.read(path.join(cg.dir, 'cpu.max'))).toBe(limits.cpuMax);
    expect(fake.read(path.join(cg.dir, 'memory.max'))).toBe(String(limits.memoryMaxBytes));
    expect(fake.read(path.join(cg.dir, 'pids.max'))).toBe(String(limits.pidsMax));
    expect(fake.writes.map(([file]) => path.basename(file))).toEqual(['cpu.max', 'memory.max', 'memory.swap.max', 'memory.oom.group', 'pids.max']);
    expect(fake.read(path.join(cg.dir, 'memory.swap.max'))).toBe('0');
    expect(fake.read(path.join(cg.dir, 'memory.oom.group'))).toBe('1');
  });

  it('rejects invalid or unapplied quotas instead of silently continuing', () => {
    const fake = new FakeCgroupFs();
    const cg = prepareJobCgroup(fake.root, 'job', limits, fake, () => 'fixed-id');
    expect(() => applyCgroupLimits(cg, { ...limits, cpuMax: 'max 100000' }, fake)).toThrow(/CGROUP_UNAVAILABLE/);
    fake.deniedWrites.add(path.join(cg.dir, 'memory.max'));
    expect(() => applyCgroupLimits(cg, limits, fake)).toThrow(/CGROUP_UNAVAILABLE/);

    const ignored = new FakeCgroupFs();
    ignored.ignoredWrites.add(path.join(ignored.root, 'hf-job-job-fixed-id', 'memory.max'));
    expect(() => prepareJobCgroup(ignored.root, 'job', limits, ignored, () => 'fixed-id')).toThrow(/CGROUP_UNAVAILABLE/);
  });

  it('uses cgroup.kill for process-tree cleanup and detects OOM and aggregate CPU overruns', () => {
    const fake = new FakeCgroupFs();
    const cg = prepareJobCgroup(fake.root, 'job', limits, fake, () => 'fixed-id');
    addPidToCgroup(cg, 1234, fake);
    expect(checkCgroupHealth(cg, limits, fake)).toBeNull();

    fake.set(path.join(cg.dir, 'memory.events'), 'oom 1\noom_kill 1\n');
    expect(checkCgroupHealth(cg, limits, fake)).toBe('OOM');
    fake.set(path.join(cg.dir, 'memory.events'), 'oom 0\noom_kill 0\n');
    fake.set(path.join(cg.dir, 'cpu.stat'), 'usage_usec 30000001\n');
    expect(checkCgroupHealth(cg, limits, fake)).toBe('CPU_LIMIT_EXCEEDED');

    cleanupCgroup(cg, fake);
    expect(fake.writes).toContainEqual([path.join(cg.dir, 'cgroup.kill'), '1']);
    expect(fake.directories.has(cg.dir)).toBe(false);
  });

  it('rejects malformed OOM accounting and refuses cleanup without cgroup.kill', () => {
    const fake = new FakeCgroupFs();
    const cg = prepareJobCgroup(fake.root, 'job', limits, fake, () => 'fixed-id');
    fake.set(path.join(cg.dir, 'memory.events'), 'oom 0\n');
    expect(() => checkCgroupHealth(cg, limits, fake)).toThrow(/CGROUP_UNAVAILABLE/);
    fake.missing.add(path.join(cg.dir, 'cgroup.kill'));
    expect(() => cleanupCgroup(cg, fake)).toThrow(/CGROUP_UNAVAILABLE/);
    expect(fake.directories.has(cg.dir)).toBe(true);
  });
});

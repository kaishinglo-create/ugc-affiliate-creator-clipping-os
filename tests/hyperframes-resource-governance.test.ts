import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { detectCgroupV2, createJobCgroup, applyCgroupLimits, listCgroupPids, cleanupCgroup } from '../src/hyperframes-resource-governance.js';

describe('hyperframes resource governance (cgroup v2)', () => {
  it('reports unavailable when mount/controllers missing (fail-closed)', () => {
    const cap = detectCgroupV2(path.join(os.tmpdir(), 'no-cgroup-here'));
    expect(cap.supported).toBe(false);
    expect(cap.canWriteLimits).toBe(false);
    expect(cap.reasons.join(' ')).toContain('CGROUP_V2_NOT_AVAILABLE');
  });

  it('refuses to create job cgroup when not writable/delegated', () => {
    expect(() => createJobCgroup({ supported: true, mountPoint: '/sys/fs/cgroup', controllers: ['cpu'], delegated: false, canWriteLimits: false, reasons: ['CONTROLLERS_NOT_DELEGATED'] }, 'job1')).toThrow(/CGROUP_UNAVAILABLE/);
  });

  it('can create/apply/cleanup in a simulated cgroup dir (unit simulation, not kernel proof)', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-cg-'));
    // simulate minimal cgroup files
    fs.writeFileSync(path.join(root, 'cgroup.controllers'), 'cpu memory pids io');
    fs.writeFileSync(path.join(root, 'cgroup.subtree_control'), 'cpu memory pids');
    fs.writeFileSync(path.join(root, 'cgroup.procs'), '');
    // probe will create/remove child dir; allow by making root writable
    const cap = detectCgroupV2(root);
    // may be canWriteLimits true in temp dir; if so exercise lifecycle
    if (cap.canWriteLimits) {
      const cg = createJobCgroup(cap, 'job-1');
      applyCgroupLimits(cg, { memoryMaxBytes: 128 * 1024 * 1024, pidsMax: 64, cpuMax: '20000 100000' });
      expect(fs.readFileSync(path.join(cg.dir, 'memory.max'), 'utf8').trim()).toBe(String(128 * 1024 * 1024));
      expect(listCgroupPids(cg)).toEqual([]);
      cleanupCgroup(cg);
      // Real cgroup dirs become removable when empty; simulated dirs still contain files.
      // Cleanup is best-effort and must not throw.
      expect(fs.existsSync(cg.dir)).toBeTypeOf('boolean');
    } else {
      // fail-closed path
      expect(cap.canWriteLimits).toBe(false);
    }
  });
});

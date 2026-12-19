import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const script = readFileSync('scripts/autonomous-runner.mjs', 'utf8');

describe('autonomous runner contract', () => {
  it('supports lifecycle, recovery and leasing commands', () => {
    for (const cmd of ['status', 'dry-run', 'run-once', 'start', 'pause', 'resume', 'stop', 'recover', 'leases']) {
      expect(script).toContain(`cmd === '${cmd}'`);
    }
    for (const fn of ['acquireLock', 'releaseLock', 'heartbeat', 'fence', 'classify']) {
      expect(script).toContain(`function ${fn}`);
    }
  });
  it('fails closed on STOP, missing approval, active budget and non-allowlisted commands', () => {
    for (const token of ['STOP_ACTIVE', 'APPROVAL_MISSING', 'BUDGET_PROFILE_ACTIVE', 'COMMAND_NOT_ALLOWLISTED', 'LEASE_HELD', 'FENCE_LOST', 'RETRY_LIMIT', 'RESOURCE_LIMIT']) {
      expect(script).toContain(token);
    }
    expect(script).toContain('UGC_OWNER_AUTONOMY_APPROVAL');
  });
  it('classifies outcomes, records checkpoints and can idle', () => {
    expect(script).toContain("return 'PASS'");
    expect(script).toContain("return 'TIMEOUT'");
    expect(script).toContain("log(s, 'idle'");
    expect(script).toContain('lastCheckpoint');
  });
  it('does not mutate controller state or run arbitrary shell from requests', () => {
    expect(script).not.toMatch(/controller\.mjs',\s*'(claim|complete|block|checkpoint)'/);
    expect(script).toContain('function allowlisted');
  });
});

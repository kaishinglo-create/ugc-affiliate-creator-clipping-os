/** Sanitized read model for the local autonomous runner (no secrets). */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const statePath = process.env.UGC_RUNNER_STATE || path.join(os.tmpdir(), 'opencode', 'ugc-autonomous-runner.json');

export function readRunnerState() {
  try {
    const s = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    return {
      enabled: Boolean(s.enabled),
      mode: String(s.mode || 'stopped'),
      startedAt: s.startedAt || null,
      lastCheckpoint: s.lastCheckpoint || null,
      leases: Object.keys(s.leases || {}),
      attempts: s.attempts || {},
      runCount: Array.isArray(s.runs) ? s.runs.length : 0,
      lastRuns: Array.isArray(s.runs) ? s.runs.slice(-5) : [],
      logCount: Array.isArray(s.logs) ? s.logs.length : 0,
    };
  } catch {
    return { enabled: false, mode: 'stopped', startedAt: null, lastCheckpoint: null, leases: [], attempts: {}, runCount: 0, lastRuns: [], logCount: 0 };
  }
}

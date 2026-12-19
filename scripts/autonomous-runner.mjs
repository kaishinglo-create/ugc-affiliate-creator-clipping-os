// Autonomous Execution Runner — local, disabled by default, contract-bound.
// Orchestrates controller gates and explicitly allowlisted free executors only.
// Never edits controller state, never commits/pushes/deploys, never spends paid
// budget, and refuses to run while STOP is active or approval is absent.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const repo = process.cwd();
const statePath = process.env.UGC_RUNNER_STATE || path.join(os.tmpdir(), 'opencode', 'ugc-autonomous-runner.json');
const logPath = process.env.UGC_RUNNER_LOG || path.join(path.dirname(statePath), 'ugc-autonomous-runner.log');
const args = process.argv.slice(2);
const cmd = args[0] || 'status';
const flag = (name) => args.includes(`--${name}`);
const val = (name, def) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : def; };

function fresh() {
  return { enabled: false, mode: 'stopped', startedAt: null, lastCheckpoint: null, leases: {}, attempts: {}, runs: [], logs: [] };
}
function load() {
  try { return { ...fresh(), ...JSON.parse(fs.readFileSync(statePath, 'utf8')) }; }
  catch { return fresh(); }
}
function save(s) { fs.mkdirSync(path.dirname(statePath), { recursive: true }); fs.writeFileSync(statePath, JSON.stringify(s, null, 2)); }
function log(s, event, data = {}) {
  const line = JSON.stringify({ at: new Date().toISOString(), event, ...data });
  fs.mkdirSync(path.dirname(logPath), { recursive: true });
  fs.appendFileSync(logPath, line + '\n');
  s.logs.push(line);
  if (s.logs.length > 200) s.logs = s.logs.slice(-200);
}
function ctl(sub) {
  const r = spawnSync(process.execPath, ['scripts/master-execution-controller.mjs', ...sub], { cwd: repo, encoding: 'utf8' });
  try { return JSON.parse(r.stdout || r.stderr); } catch { return { ok: false, raw: (r.stdout || r.stderr || '').slice(0, 300) }; }
}
function stopActive() {
  const p = process.env.UGC_STOP_FILE || path.join(repo, 'docs/completion/controller/STOP');
  return fs.existsSync(p);
}
function resources() {
  const total = os.totalmem(), free = os.freemem();
  const minMB = Number(process.env.UGC_RUNNER_MIN_FREE_MB || 1536);
  const freeMB = Math.round(free / 1048576);
  return { totalMB: Math.round(total / 1048576), freeMB, minMB, sufficient: freeMB > minMB };
}
function budget() {
  try { return JSON.parse(fs.readFileSync(path.join(repo, 'config/budget-profiles.inactive.json'), 'utf8')); }
  catch { return { status: 'MISSING', profiles: {} }; }
}
function plan() {
  const state = ctl(['doctor']);
  const next = ctl(['next']);
  return {
    at: new Date().toISOString(), stateRevision: state.stateRevision ?? null, valid: Boolean(state.valid),
    next: next.next ?? null, alternatives: next.alternatives ?? [],
    stopActive: stopActive(), resources: resources(), budgetStatus: budget().status,
    ownerAutonomyApproval: process.env.UGC_OWNER_AUTONOMY_APPROVAL === 'true',
  };
}
function allowlisted(command) {
  return /^node node_modules\/vitest\/vitest\.mjs run tests\//.test(command)
    || /^npm run (typecheck|lint|build|test|verify:[\w-]+)$/.test(command)
    || /^node scripts\/(c01-c18|role-matrix|responsive-18x5|budget-profiles|test-batch-runner|autonomous-runner)/.test(command);
}
function classify(code) {
  if (code === 0) return 'PASS';
  if (code === 124 || code === null) return 'TIMEOUT';
  return 'FAIL';
}
function acquireLock() {
  const lock = statePath + '.lock';
  try { const fd = fs.openSync(lock, 'wx'); fs.writeFileSync(fd, String(process.pid)); fs.closeSync(fd); return lock; }
  catch { return null; }
}
function releaseLock(lock) { if (lock) { try { fs.unlinkSync(lock); } catch {} } }
function heartbeat(s, taskId, leaseId) {
  const lease = s.leases[taskId];
  if (!lease || lease.leaseId !== leaseId) return false;
  lease.heartbeatAt = new Date().toISOString();
  return true;
}
function fence(s, taskId, leaseId) { return heartbeat(s, taskId, leaseId); }

let out;
try {
  if (cmd === 'status') out = { runner: load(), ...plan(), logPath };
  else if (cmd === 'leases') out = { leases: load().leases, attempts: load().attempts };
  else if (cmd === 'dry-run') out = { dryRun: true, ...plan(), wouldExecute: plan().next?.id ?? null };
  else if (cmd === 'start') {
    const s = load();
    if (!flag('enabled') || process.env.UGC_OWNER_AUTONOMY_APPROVAL !== 'true') throw new Error('FAIL_CLOSED: start requires --enabled and UGC_OWNER_AUTONOMY_APPROVAL=true');
    if (stopActive()) throw new Error('STOP_ACTIVE: runner start blocked');
    s.enabled = true; s.mode = 'running'; s.startedAt = new Date().toISOString();
    log(s, 'start', { revision: plan().stateRevision });
    save(s); out = { started: true, runner: s };
  } else if (cmd === 'pause' || cmd === 'stop') {
    const s = load(); s.enabled = false; s.mode = cmd === 'pause' ? 'paused' : 'stopped';
    log(s, cmd); save(s); out = { runner: s };
  } else if (cmd === 'resume') {
    const s = load();
    if (stopActive()) throw new Error('STOP_ACTIVE: resume blocked');
    if (s.mode === 'stopped') throw new Error('STOPPED: use start with explicit approval');
    s.enabled = true; s.mode = 'running'; log(s, 'resume'); save(s); out = { runner: s };
  } else if (cmd === 'recover') {
    const s = load(); const now = Date.now(); const staleMs = Number(val('stale-ms', '900000'));
    let recovered = 0;
    for (const [id, lease] of Object.entries(s.leases)) {
      if (now - Date.parse(lease.startedAt || 0) > staleMs) { delete s.leases[id]; recovered += 1; log(s, 'recover', { taskId: id }); }
    }
    save(s); out = { recovered, leases: s.leases };
  } else if (cmd === 'run-once') {
    const lock = acquireLock();
    if (!lock) throw new Error('LEASE_HELD: another runner process is executing');
    try {
      const s = load();
      const p = plan();
      if (p.stopActive) throw new Error('STOP_ACTIVE: run-once blocked before execution');
      if (!p.ownerAutonomyApproval) throw new Error('APPROVAL_MISSING: UGC_OWNER_AUTONOMY_APPROVAL=true required');
      if (!p.valid) throw new Error('CONTROLLER_INVALID');
      if (budget().status !== 'INACTIVE_TEMPLATE') throw new Error('BUDGET_PROFILE_ACTIVE: paid execution not permitted');
      if (!p.resources.sufficient) throw new Error('RESOURCE_LIMIT: insufficient free memory');
      if (!p.next) { log(s, 'idle', { revision: p.stateRevision }); save(s); out = { idle: true, reason: 'NO_EXECUTABLE_TASK' }; }
      else {
        const id = p.next.id;
        const attempts = Number(s.attempts[id] || 0) + 1;
        const maxAttempts = Number(val('max-attempts', '2'));
        if (attempts > maxAttempts) { s.attempts[id] = attempts; log(s, 'retry_limit', { taskId: id, attempts }); save(s); out = { taskId: id, skipped: true, reason: 'RETRY_LIMIT' }; }
        else {
          const leaseId = `runner-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
          s.leases[id] = { leaseId, workerId: `pid:${process.pid}`, startedAt: new Date().toISOString(), heartbeatAt: null, taskId: id };
          s.attempts[id] = attempts;
          if (!heartbeat(s, id, leaseId)) throw new Error('HEARTBEAT_FAILED');
          const test = val('test', 'npm run typecheck');
          if (!allowlisted(test)) { delete s.leases[id]; throw new Error('COMMAND_NOT_ALLOWLISTED'); }
          const r = spawnSync('bash', ['-c', test], { cwd: repo, encoding: 'utf8', timeout: 600000 });
          const classification = classify(r.status);
          if (!fence(s, id, leaseId)) throw new Error('FENCE_LOST');
          if (stopActive()) { delete s.leases[id]; throw new Error('STOP_ACTIVE: detected after execution'); }
          const run = { at: new Date().toISOString(), taskId: id, command: test, exitCode: r.status, classification, attempts, revision: p.stateRevision, leaseId };
          s.runs.push(run);
          s.lastCheckpoint = `RUN_ONCE:${id}:${classification}:${attempts}`;
          delete s.leases[id];
          log(s, 'run', run);
          save(s);
          out = { taskId: id, command: test, exitCode: r.status, classification, attempts, checkpoint: s.lastCheckpoint, outputTail: (r.stdout || r.stderr || '').slice(-800) };
        }
      }
    } finally { releaseLock(lock); }
  } else throw new Error(`Unknown command: ${cmd}`);
} catch (e) {
  out = { ok: false, error: String(e?.message || e) };
  process.exitCode = 1;
}
console.log(JSON.stringify(out, null, 2));

#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ALLOWED_STATUS = new Set(['NOT_STARTED','IN_PROGRESS','IMPLEMENTED_UNVERIFIED','PARTIAL','VERIFIED_PASS','VERIFIED_FAIL','BLOCKED','OWNER_APPROVAL_REQUIRED']);
const SELECTABLE_STATUSES = new Set(['NOT_STARTED','PARTIAL','IMPLEMENTED_UNVERIFIED','VERIFIED_FAIL']); // IN_PROGRESS only recover/claim existing
const TERMINAL_PASS = 'VERIFIED_PASS';
const PRIORITY_ORDER = { P0: 0, P1: 1, P2: 2, P3: 3 };

function nowIso() { return new Date().toISOString(); }
function err(msg, code = 2, extra = {}) { const e = new Error(msg); e.exitCode = code; e.extra = extra; return e; }
function readJson(p) {
  let raw;
  try { raw = fs.readFileSync(p, 'utf8'); } catch (e) { throw err(`Cannot read JSON ${p}: ${e.message}`, 3); }
  try { return JSON.parse(raw); } catch (e) { throw err(`Invalid JSON ${p}: ${e.message}`, 3); }
}
function ensureDir(p) { fs.mkdirSync(p, { recursive: true }); }
function atomicWriteJson(p, obj) {
  const dir = path.dirname(p);
  ensureDir(dir);
  const tmp = path.join(dir, `.${path.basename(p)}.tmp-${process.pid}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`);
  const data = JSON.stringify(obj, null, 2) + '\n';
  fs.writeFileSync(tmp, data, { mode: 0o644 });
  fs.renameSync(tmp, p);
}
function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const v = (i + 1 < argv.length && !argv[i+1].startsWith('--')) ? argv[++i] : 'true';
      out[k] = v;
    } else out._.push(a);
  }
  return out;
}

function normalizeState(state) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) throw err('State must be object');
  if (!Array.isArray(state.tasks)) throw err('state.tasks must be array');
  state.summary = state.summary && typeof state.summary === 'object' ? state.summary : {};
  state.meta = state.meta && typeof state.meta === 'object' ? state.meta : {};
  state.blockers = Array.isArray(state.blockers) ? state.blockers : [];
  state.checkpoints = Array.isArray(state.checkpoints) ? state.checkpoints : [];
  if (typeof state.stateRevision !== 'number') state.stateRevision = Number.isInteger(state.stateRevision) ? state.stateRevision : 0;
  return state;
}

function computeSummary(tasks) {
  const byStatus = Object.fromEntries([...ALLOWED_STATUS].map(k => [k,0]));
  for (const t of tasks) byStatus[t.status] = (byStatus[t.status] || 0) + 1;
  return { totalTasks: tasks.length, byStatus };
}

function validateState(state, opts = {}) {
  const errors = [];
  if (!state || typeof state !== 'object') return { ok:false, errors:['state must be object'] };
  if (!Array.isArray(state.tasks)) errors.push('tasks must be array');
  const tasks = Array.isArray(state.tasks) ? state.tasks : [];
  const ids = new Set();
  for (const [i,t] of tasks.entries()) {
    const where = `tasks[${i}](${t?.id ?? 'no-id'})`;
    for (const k of ['id','phase','status','description','dependencies','acceptanceCriteria','evidence','nextAction']) {
      if (!(k in (t||{}))) errors.push(`${where} missing ${k}`);
    }
    if (typeof t?.id !== 'string' || !t.id.trim()) errors.push(`${where} invalid id`);
    if (ids.has(t?.id)) errors.push(`${where} duplicate id`);
    if (t?.id) ids.add(t.id);
    if (!ALLOWED_STATUS.has(t?.status)) errors.push(`${where} invalid status ${t?.status}`);
    for (const arr of ['dependencies','acceptanceCriteria','evidence']) {
      if (!Array.isArray(t?.[arr])) errors.push(`${where} ${arr} must be array`);
    }
    if (typeof t?.nextAction !== 'string') errors.push(`${where} nextAction must be string`);
    if (typeof t?.description !== 'string') errors.push(`${where} description must be string`);
    if (t?.priority && !['P0','P1','P2','P3'].includes(t.priority)) errors.push(`${where} invalid priority ${t.priority}`);
    // semantic evidence rule for VERIFIED_PASS
    if (t?.status === 'VERIFIED_PASS') {
      if (!Array.isArray(t.evidence) || t.evidence.length === 0) errors.push(`${where} VERIFIED_PASS requires evidence`);
      if (!Array.isArray(t.acceptanceCriteria) || t.acceptanceCriteria.length === 0) errors.push(`${where} VERIFIED_PASS requires acceptanceCriteria`);
      if (!Array.isArray(t.requiredTests) && !t.verificationContract) errors.push(`${where} VERIFIED_PASS requires verification contract/tests`);
    }
  }
  // dependency refs
  for (const t of tasks) {
    for (const d of (t.dependencies||[])) {
      if (!ids.has(d)) errors.push(`tasks(${t.id}) dependency missing: ${d}`);
      if (d === t.id) errors.push(`tasks(${t.id}) self dependency`);
    }
  }
  // cycles (dependencies are prereqs)
  const adj = new Map([...ids].map(id => [id, []]));
  const indeg = new Map([...ids].map(id => [id, 0]));
  for (const t of tasks) for (const d of (t.dependencies||[])) { if (ids.has(d)) { adj.get(d).push(t.id); indeg.set(t.id, (indeg.get(t.id)||0)+1); } }
  const q = [...ids].filter(id => (indeg.get(id)||0)===0).sort();
  const order = [];
  while (q.length) { const n=q.shift(); order.push(n); for (const m of (adj.get(n)||[]).sort()) { indeg.set(m, indeg.get(m)-1); if (indeg.get(m)===0) q.push(m); q.sort(); } }
  if (order.length !== ids.size) errors.push(`dependency cycle detected among ${ids.size - order.length} tasks`);

  const summary = computeSummary(tasks);
  const declared = state.summary?.byStatus || {};
  for (const k of ALLOWED_STATUS) {
    if ((declared[k] ?? null) !== summary.byStatus[k]) errors.push(`summary.byStatus.${k}=${declared[k]} != ${summary.byStatus[k]}`);
  }
  if ((state.summary?.totalTasks ?? null) !== summary.totalTasks) errors.push(`summary.totalTasks=${state.summary?.totalTasks} != ${summary.totalTasks}`);

  if (opts.requireApprovalMapping) {
    // if tasks carry executionApproval, unknown values fail
    for (const t of tasks) {
      const ea = t.executionApproval;
      if (ea) {
        const allowedVals = new Set(['SCOPE_APPROVED','LOCAL_IMPLEMENTATION_APPROVED','CONTROLLER_ACTIVATION_APPROVED','CONTROLLER_ACTIVATION_APPROVED_AFTER_GATES','EXTERNAL_ACTION_NOT_APPROVED','DOWNLOAD_NOT_APPROVED','PRODUCTION_RELEASE_NOT_APPROVED','NOT_APPLICABLE','OWNER_APPROVAL_REQUIRED','BLOCKED']);
        for (const [k,v] of Object.entries(ea)) { if (!allowedVals.has(v)) errors.push(`tasks(${t.id}) executionApproval.${k} unknown: ${v}`); }
      }
    }
  }
  return { ok: errors.length===0, errors, summary, order };
}

function loadOwnerDecisions(repoRoot) {
  const p = path.join(repoRoot, 'docs/completion/master-a-t/MASTER_OWNER_DECISIONS.json');
  if (!fs.existsSync(p)) return { exists:false, path:p, decisions:null };
  return { exists:true, path:p, decisions: readJson(p) };
}

function gateEvaluation(task, state, repoRoot, opts = {}) {
  const reasons = [];
  const owner = loadOwnerDecisions(repoRoot);
  const ea = task.executionApproval || {};
  const text = `${task.title||''} ${task.description||''} ${task.nextAction||''}`.toLowerCase();
  const approval = (task.approval && typeof task.approval === 'object' && !Array.isArray(task.approval)) ? task.approval : null;

  // owner decision presence for sensitive actions
  const needsExternal = /oauth|publish|live api|external write|deploy|production|webhook|account connect|send message/.test(text) || approval?.executionScope === 'external' || (approval?.externalSideEffects||[]).some(x=>['oauth','publish','live_provider','external_write'].includes(x));
  const needsDownload = /download model|install model|system install|apt |brew |pip install|runtime download/.test(text) || approval?.requiresDownload === true;
  const needsProd = /production|deploy|release to production|live activation|productive migration/.test(text) || approval?.executionScope === 'production' || (approval?.productionImpact && !['none','readiness_only'].includes(approval.productionImpact));

  if (task.ownerApprovalRequired === true || task.status === 'OWNER_APPROVAL_REQUIRED') {
    if (!owner.exists) reasons.push('OWNER_APPROVAL_REQUIRED but owner decisions file missing');
  }
  if (!owner.exists && (needsExternal || needsDownload || needsProd)) reasons.push('Owner decisions file missing for gated action');

  // unknown executionApproval
  if (task.executionApproval) {
    for (const [k,v] of Object.entries(task.executionApproval)) {
      if (v === undefined || v === null || v === '') reasons.push(`executionApproval.${k} missing/unknown`);
    }
  }

  // Structured approval enforcement (authoritative when present)
  if (approval) {
    const struct = validateStructuredApproval(task);
    if (!struct.ok) reasons.push(...struct.reasons);
    const localIntent = /(prepare|contract|mock|local|document|verify|verification|test|tests|proof|prove|evidence|matrix|no-dispatch|dry-run|dry run|simulate|simulation|guard|gate|blocked|readiness|plan)/.test(text);
    if (approval.requiresDownload === true) reasons.push('Model/runtime download/system install blocked by OD-005');
    if ((approval.externalSideEffects||[]).some(x=>['oauth','publish','live_provider','external_write'].includes(x)) || approval.executionScope === 'external') {
      // local prep/verification evidence is allowed, actual external execution is not
      const actualExternalExec = /(connect live|publish now|deploy now|oauth authorize now|run live provider|send real|perform live|execute live|use real provider|real oauth|real publish)/.test(text);
      if (!localIntent || actualExternalExec) reasons.push('External/live action blocked by OD-006/owner gate');
    }
    if (approval.executionScope === 'production' || (approval.productionImpact && !['none','readiness_only'].includes(approval.productionImpact))) {
      const isActualProdAction = /(\bdeploy\b|release to production|activate live|productive migration|push to production|run production)/.test(text);
      if (isActualProdAction) reasons.push('Production release/deploy blocked by OD-007');
    }
  } else {
    // legacy fallback (text/metadata) — conservative
    if (needsExternal) {
      const localIntent = /(prepare|contract|mock|local|document|verify|verification|test|tests|proof|prove|evidence|matrix|no-dispatch|dry-run|dry run|simulate|simulation|guard|gate|blocked)/.test(text);
      const actualExternalExec = /(connect live|publish now|deploy now|oauth authorize now|run live provider|send real|perform live|execute live|use real provider|real oauth|real publish)/.test(text);
      if (actualExternalExec && ea.externalAction !== 'SCOPE_APPROVED_EXTERNAL_EXECUTION') reasons.push('External/live action blocked by OD-006/owner gate');
      if (!localIntent && ea.externalAction === 'EXTERNAL_ACTION_NOT_APPROVED' && /\b(live publish|live oauth|connect account|external write|deploy now)\b/.test(text)) reasons.push('External/live action blocked by OD-006/owner gate');
    }
    if (needsDownload && ea.externalAction !== 'DOWNLOAD_APPROVED') {
      if (/download|install|pull model/.test(text) && !/existing|already present|local only|no download/.test(text)) reasons.push('Model/runtime download/system install blocked by OD-005');
    }
    if (needsProd) {
      if (ea.productionRelease !== 'PRODUCTION_RELEASE_APPROVED') {
        const isActualProdAction = /(\bdeploy\b|release to production|activate live|productive migration|push to production|run production)/.test(text)
          && !/(no deploy|do not deploy|prepare|planning|evidence package|readiness report|dry-run|dry run|local only)/.test(text);
        if (isActualProdAction) reasons.push('Production release/deploy blocked by OD-007');
      }
    }
  }

  if (task.id === 'CONTROLLER-MIGRATION') {
    if (!opts.allowControllerMigration) reasons.push('Controller migration requires explicit migrate command and passed gates');
  }
  return { ok: reasons.length === 0, reasons, needsExternal, needsDownload, needsProd };
}

function getTask(state, id) { return state.tasks.find(t => t.id === id) || null; }
function depsSatisfied(state, task) {
  const missing = [];
  for (const d of (task.dependencies||[])) {
    const dep = getTask(state, d);
    if (!dep) missing.push(`${d} (missing)`);
    else if (dep.status !== TERMINAL_PASS) missing.push(`${d} (${dep.status})`);
  }
  return { ok: missing.length===0, missing };
}

function isActionableForNext(task) {
  return SELECTABLE_STATUSES.has(task.status) && task.status !== 'OWNER_APPROVAL_REQUIRED' && task.status !== 'BLOCKED';
}

const STATUS_WORK_ORDER = {
  VERIFIED_FAIL: 0, // remediation first
  IN_PROGRESS: 1, // resume
  IMPLEMENTED_UNVERIFIED: 2, // verify/fix
  PARTIAL: 3, // complete/verify
  NOT_STARTED: 4, // new implementation
  BLOCKED: 99,
  OWNER_APPROVAL_REQUIRED: 99,
  VERIFIED_PASS: 99,
};

function rankTasks(tasks) {
  return [...tasks].sort((a,b) => {
    const pa = PRIORITY_ORDER[a.priority] ?? 9;
    const pb = PRIORITY_ORDER[b.priority] ?? 9;
    if (pa !== pb) return pa - pb;
    // within same priority, prefer verification/remediation backlog over net-new work
    const wa = STATUS_WORK_ORDER[a.status] ?? 9;
    const wb = STATUS_WORK_ORDER[b.status] ?? 9;
    if (wa !== wb) return wa - wb;
    // prefer security/governance bulk
    const sa = a.bulkId === 'B01-SECURITY-GOV' ? 0 : 1;
    const sb = b.bulkId === 'B01-SECURITY-GOV' ? 0 : 1;
    if (sa !== sb) return sa - sb;
    return String(a.id).localeCompare(String(b.id));
  });
}

function selectNextTasks(state, repoRoot, opts = {}) {
  const candidates = [];
  const blocked = [];
  for (const t of state.tasks) {
    if (t.status === TERMINAL_PASS) continue;
    const dep = depsSatisfied(state, t);
    const gate = gateEvaluation(t, state, repoRoot, opts);
    const actionable = isActionableForNext(t);
    const info = { id:t.id, priority:t.priority||'P9', status:t.status, bulkId:t.bulkId, ownerApprovalRequired:!!t.ownerApprovalRequired, actionable, depsOk:dep.ok, missingDeps:dep.missing, gatesOk:gate.ok, gateReasons:gate.reasons };
    if (actionable && dep.ok && gate.ok) candidates.push(info); else blocked.push(info);
  }
  return { candidates: rankTasks(candidates), blocked };
}

function lockPathFor(statePath) { return statePath + '.lock.json'; }
function readLock(statePath) {
  const p = lockPathFor(statePath);
  if (!fs.existsSync(p)) return null;
  return readJson(p);
}
function acquireLock(statePath, { taskId, owner, command, expectedRevision, force=false }) {
  const p = lockPathFor(statePath);
  const lock = { taskId: taskId || null, owner: owner || `pid:${process.pid}`, pid: process.pid, command, expectedRevision: expectedRevision ?? null, createdAt: nowIso(), nonce: crypto.randomBytes(8).toString('hex') };
  try {
    const fd = fs.openSync(p, force ? 'w' : 'wx', 0o644);
    fs.writeFileSync(fd, JSON.stringify(lock, null, 2) + '\n');
    fs.closeSync(fd);
    return lock;
  } catch (e) {
    if (e.code === 'EEXIST') {
      const existing = readLock(statePath);
      throw err(`Lock exists: ${p}`, 4, { existing });
    }
    throw err(`Cannot acquire lock: ${e.message}`, 4);
  }
}
function releaseLock(statePath, { owner, force=false, nonce=null }) {
  const p = lockPathFor(statePath);
  if (!fs.existsSync(p)) return { released:false, reason:'no lock' };
  const existing = readLock(statePath);
  if (!force) {
    if (nonce && existing?.nonce !== nonce) throw err('Lock nonce mismatch; refusing release', 4, { existing });
    if (owner && existing?.owner !== owner) throw err('Lock owner mismatch; refusing release', 4, { existing });
  }
  fs.unlinkSync(p);
  return { released:true, existing };
}

function evidenceExists(repoRoot, evidencePath) {
  if (typeof evidencePath !== 'string' || !evidencePath.trim()) return false;
  // disallow absolute paths outside repo by default; allow absolute if exists but mark
  const p = path.isAbsolute(evidencePath) ? evidencePath : path.join(repoRoot, evidencePath);
  return fs.existsSync(p);
}

function ensureEvidenceForPass(task, repoRoot) {
  const missing = [];
  for (const ev of (task.evidence||[])) {
    if (!evidenceExists(repoRoot, ev)) missing.push(ev);
  }
  if (!task.acceptanceCriteria || task.acceptanceCriteria.length === 0) missing.push('<acceptanceCriteria empty>');
  if ((!task.requiredTests || task.requiredTests.length === 0) && !task.verificationContract) missing.push('<verificationContract/tests missing>');
  return missing;
}

function updateSummary(state) {
  state.summary = { ...(state.summary||{}), ...computeSummary(state.tasks) };
}

function saveState(statePath, state) {
  state.stateRevision = (Number.isInteger(state.stateRevision) ? state.stateRevision : 0) + 1;
  state.updatedAt = nowIso();
  updateSummary(state);
  atomicWriteJson(statePath, state);
  return state;
}

function withMutation(statePath, fn, opts={}) {
  const lock = acquireLock(statePath, opts.lock || {});
  try {
    const state = normalizeState(readJson(statePath));
    if (opts.expectedRevision !== undefined && state.stateRevision !== opts.expectedRevision) {
      throw err(`State revision mismatch: expected ${opts.expectedRevision} got ${state.stateRevision}`, 5, { stateRevision: state.stateRevision });
    }
    const result = fn(state, lock);
    if (result && result.state) {
      saveState(statePath, result.state);
    }
    return result;
  } finally {
    try { releaseLock(statePath, { force:true, nonce: lock.nonce }); } catch {}
  }
}

function cmdStatus(statePath, repoRoot) {
  const state = normalizeState(readJson(statePath));
  const v = validateState(state, { requireApprovalMapping:false });
  const lock = readLock(statePath);
  const next = selectNextTasks(state, repoRoot, {});
  return { ok:v.ok, validationErrors:v.errors, summary:v.summary, stateRevision:state.stateRevision||0, currentCheckpoint: state.currentCheckpoint||null, lock, nextExecutable: next.candidates.slice(0,10), blockedCount: next.blocked.length };
}

function cmdPlan(statePath, repoRoot) {
  const state = normalizeState(readJson(statePath));
  const v = validateState(state);
  const sel = selectNextTasks(state, repoRoot, {});
  return { ok:v.ok, errors:v.errors, next: sel.candidates.slice(0,20), blocked: sel.blocked.slice(0,50), summary:v.summary };
}

function cmdNext(statePath, repoRoot) {
  const state = normalizeState(readJson(statePath));
  const v = validateState(state);
  if (!v.ok) throw err('State invalid; cannot select next task', 6, { errors:v.errors });
  const sel = selectNextTasks(state, repoRoot, {});
  return { next: sel.candidates[0] || null, alternatives: sel.candidates.slice(1,10) };
}

function cmdExplain(statePath, repoRoot, taskId) {
  const state = normalizeState(readJson(statePath));
  const task = getTask(state, taskId);
  if (!task) throw err(`Task not found: ${taskId}`, 7);
  const dep = depsSatisfied(state, task);
  const gate = gateEvaluation(task, state, repoRoot, {});
  return { taskId, status: task.status, priority: task.priority, dependencies: task.dependencies, depsOk: dep.ok, missingDeps: dep.missing, gatesOk: gate.ok, gateReasons: gate.reasons, selectable: isActionableForNext(task) && dep.ok && gate.ok, evidenceCount: (task.evidence||[]).length, acceptanceCriteriaCount: (task.acceptanceCriteria||[]).length };
}

function getStructuredApproval(task) {
  // Structured fields are authoritative when present.
  const a = task.approval;
  if (!a || typeof a !== 'object' || Array.isArray(a)) return null;
  return a;
}

function validateStructuredApproval(task) {
  const a = getStructuredApproval(task);
  const reasons = [];
  if (!a) return { ok: true, reasons, present: false }; // backward compatible for legacy tasks
  const enums = {
    actionType: new Set(['implement','verify','remediate','audit','planning','migration']),
    executionScope: new Set(['local','external','production','mixed']),
    requiresDownload: new Set([true,false]),
    productionImpact: new Set(['none','readiness_only','deploy','migration','live_activation']),
  };
  if (!enums.actionType.has(a.actionType)) reasons.push('approval.actionType missing/invalid');
  if (!enums.executionScope.has(a.executionScope)) reasons.push('approval.executionScope missing/invalid');
  if (!Array.isArray(a.requiredApprovals)) reasons.push('approval.requiredApprovals must be array');
  if (!Array.isArray(a.externalSideEffects)) reasons.push('approval.externalSideEffects must be array');
  if (!enums.requiresDownload.has(a.requiresDownload)) reasons.push('approval.requiresDownload missing/invalid');
  if (!enums.productionImpact.has(a.productionImpact)) reasons.push('approval.productionImpact missing/invalid');
  if (!Array.isArray(a.requiredSecurityGates)) reasons.push('approval.requiredSecurityGates must be array');

  const req = new Set(Array.isArray(a.requiredApprovals) ? a.requiredApprovals : []);
  const effects = new Set(Array.isArray(a.externalSideEffects) ? a.externalSideEffects : []);
  if (a.executionScope === 'external' && !effects.size) reasons.push('approval.externalSideEffects required for external scope');
  if (a.executionScope === 'production' && a.productionImpact === 'none') reasons.push('approval.productionImpact conflicts with production scope');
  if (a.requiresDownload === true && !req.has('OD-005') && !effects.has('download')) reasons.push('approval requires download approval (OD-005)');
  if (effects.has('oauth') || effects.has('publish') || effects.has('live_provider') || effects.has('external_write')) {
    if (!req.has('OD-006')) reasons.push('approval requires OD-006 for external side effects');
  }
  if (a.productionImpact && a.productionImpact !== 'none' && a.productionImpact !== 'readiness_only') {
    if (!req.has('OD-007')) reasons.push('approval requires OD-007 for production impact');
  }
  if (a.executionScope === 'mixed') {
    // mixed must be explicitly split before execution
    reasons.push('approval.executionScope mixed must be split into local/external tasks before claim');
  }
  return { ok: reasons.length===0, reasons, present: true };
}

function ensureTaskMutableForClaim(task, state, repoRoot) {
  const dep = depsSatisfied(state, task);
  if (!dep.ok) throw err(`Dependencies not satisfied for ${task.id}`, 8, { missing: dep.missing });
  const approval = validateStructuredApproval(task);
  if (!approval.ok) throw err(`Structured approval blocked for ${task.id}`, 8, { reasons: approval.reasons });
  const gate = gateEvaluation(task, state, repoRoot, {});
  if (!gate.ok) throw err(`Gates blocked for ${task.id}`, 8, { reasons: gate.reasons });
  if (!isActionableForNext(task)) throw err(`Task not selectable in status ${task.status}`, 8);
}

function cmdClaim(statePath, repoRoot, taskId, owner, expectedRevision) {
  return withMutation(statePath, (state) => {
    const v = validateState(state); if (!v.ok) throw err('State invalid', 6, { errors:v.errors });
    const task = getTask(state, taskId); if (!task) throw err(`Task not found: ${taskId}`, 7);
    ensureTaskMutableForClaim(task, state, repoRoot);
    task.status = 'IN_PROGRESS';
    task.claimedBy = owner || `pid:${process.pid}`;
    task.claimedAt = nowIso();
    task.nextAction = task.nextAction || 'Execute task and record evidence.';
    state.currentTask = task.id;
    state.currentCheckpoint = `CLAIMED:${task.id}:${task.claimedAt}`;
    state.checkpoints.push({ at: task.claimedAt, type:'claim', taskId: task.id, by: task.claimedBy, stateRevisionBeforeSave: state.stateRevision });
    return { state, result: { claimed: task.id, by: task.claimedBy, at: task.claimedAt } };
  }, { lock: { taskId, owner, command:'claim', expectedRevision }, expectedRevision });
}

function cmdCheckpoint(statePath, repoRoot, taskId, note, owner, expectedRevision) {
  return withMutation(statePath, (state) => {
    const v = validateState(state); if (!v.ok) throw err('State invalid', 6, { errors:v.errors });
    const task = getTask(state, taskId); if (!task) throw err(`Task not found: ${taskId}`, 7);
    const cp = { at: nowIso(), type:'checkpoint', taskId, by: owner || `pid:${process.pid}`, note: note || '' , stateRevisionBeforeSave: state.stateRevision };
    state.checkpoints.push(cp);
    state.currentCheckpoint = `CHECKPOINT:${taskId}:${cp.at}`;
    task.lastCheckpointAt = cp.at;
    task.lastCheckpointNote = note || '';
    return { state, result: cp };
  }, { lock: { taskId, owner, command:'checkpoint', expectedRevision }, expectedRevision });
}

function validateTransition(task, newStatus) {
  const from = task.status;
  const allowed = {
    NOT_STARTED: new Set(['IN_PROGRESS','BLOCKED','OWNER_APPROVAL_REQUIRED']),
    PARTIAL: new Set(['IN_PROGRESS','BLOCKED','OWNER_APPROVAL_REQUIRED']),
    IMPLEMENTED_UNVERIFIED: new Set(['IN_PROGRESS','VERIFIED_PASS','VERIFIED_FAIL','PARTIAL','BLOCKED','OWNER_APPROVAL_REQUIRED']),
    IN_PROGRESS: new Set(['IMPLEMENTED_UNVERIFIED','PARTIAL','VERIFIED_PASS','VERIFIED_FAIL','BLOCKED','OWNER_APPROVAL_REQUIRED','NOT_STARTED']),
    VERIFIED_FAIL: new Set(['IN_PROGRESS','PARTIAL','BLOCKED','OWNER_APPROVAL_REQUIRED']),
    BLOCKED: new Set(['NOT_STARTED','PARTIAL','IMPLEMENTED_UNVERIFIED','OWNER_APPROVAL_REQUIRED']),
    OWNER_APPROVAL_REQUIRED: new Set(['NOT_STARTED','PARTIAL','IMPLEMENTED_UNVERIFIED','BLOCKED']),
    VERIFIED_PASS: new Set(['VERIFIED_FAIL']) // reopen only explicitly
  };
  const set = allowed[from] || new Set();
  if (!set.has(newStatus)) throw err(`Invalid transition ${from} -> ${newStatus} for ${task.id}`, 9);
}

function cmdComplete(statePath, repoRoot, taskId, opts) {
  return withMutation(statePath, (state) => {
    const v = validateState(state); if (!v.ok) throw err('State invalid', 6, { errors:v.errors });
    const task = getTask(state, taskId); if (!task) throw err(`Task not found: ${taskId}`, 7);
    const to = opts.status || 'IMPLEMENTED_UNVERIFIED';
    if (!ALLOWED_STATUS.has(to)) throw err(`Invalid status ${to}`, 9);
    validateTransition(task, to);
    // gates
    const dep = depsSatisfied(state, task); if (!dep.ok) throw err(`Dependencies not satisfied for ${task.id}`, 8, { missing: dep.missing });
    const gate = gateEvaluation(task, state, repoRoot, {}); if (!gate.ok && to !== 'BLOCKED' && to !== 'OWNER_APPROVAL_REQUIRED') throw err(`Gates blocked for ${task.id}`, 8, { reasons: gate.reasons });
    if (to === 'VERIFIED_PASS') {
      const missing = ensureEvidenceForPass(task, repoRoot);
      if (missing.length) throw err(`Cannot mark VERIFIED_PASS; missing evidence/contract`, 10, { missing });
      // ensure evidence files exist
      const missingFiles = (task.evidence||[]).filter(ev => !evidenceExists(repoRoot, ev));
      if (missingFiles.length) throw err(`Cannot mark VERIFIED_PASS; evidence files missing`, 10, { missingFiles });
    }
    if (opts.evidence && Array.isArray(opts.evidence)) {
      const merged = new Set([...(task.evidence||[]), ...opts.evidence]);
      task.evidence = [...merged];
    }
    if (opts.note) task.lastCompletionNote = opts.note;
    task.status = to;
    task.completedAt = nowIso();
    task.completedBy = opts.owner || `pid:${process.pid}`;
    if (opts.nextAction) task.nextAction = opts.nextAction;
    state.currentCheckpoint = `COMPLETE:${taskId}:${to}:${task.completedAt}`;
    state.checkpoints.push({ at: task.completedAt, type:'complete', taskId, by: task.completedBy, status: to, note: opts.note || '' });
    if (state.currentTask === taskId && to !== 'IN_PROGRESS') state.currentTask = null;
    return { state, result: { taskId, status: to } };
  }, { lock: { taskId, owner: opts.owner, command:'complete', expectedRevision: opts.expectedRevision }, expectedRevision: opts.expectedRevision });
}

function cmdBlock(statePath, repoRoot, taskId, opts) {
  return withMutation(statePath, (state) => {
    const v = validateState(state); if (!v.ok) throw err('State invalid', 6, { errors:v.errors });
    const task = getTask(state, taskId); if (!task) throw err(`Task not found: ${taskId}`, 7);
    const to = opts.ownerApproval ? 'OWNER_APPROVAL_REQUIRED' : 'BLOCKED';
    validateTransition(task, to);
    task.status = to;
    task.blockedAt = nowIso();
    task.blockedBy = opts.owner || `pid:${process.pid}`;
    task.blocker = { reason: opts.reason || '', type: opts.type || 'BLOCKED', requiredDecision: opts.requiredDecision || null, at: task.blockedAt };
    state.blockers.push({ taskId, ...task.blocker });
    state.currentCheckpoint = `BLOCK:${taskId}:${to}:${task.blockedAt}`;
    state.checkpoints.push({ at: task.blockedAt, type:'block', taskId, by: task.blockedBy, status: to, reason: opts.reason || '' });
    if (state.currentTask === taskId) state.currentTask = null;
    return { state, result: { taskId, status: to } };
  }, { lock: { taskId, owner: opts.owner, command:'block', expectedRevision: opts.expectedRevision }, expectedRevision: opts.expectedRevision });
}

function normalizeImportedTasks(raw) {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object' && Array.isArray(raw.tasks)) return raw.tasks;
  throw err('Import file must be an array of tasks or {tasks:[...]}', 2);
}

function validateTaskShape(t, where) {
  const errors = [];
  if (!t || typeof t !== 'object' || Array.isArray(t)) { errors.push(`${where} must be object`); return errors; }
  for (const k of ['id','phase','status','description','dependencies','acceptanceCriteria','evidence','nextAction']) {
    if (!(k in t)) errors.push(`${where} missing ${k}`);
  }
  if (typeof t.id !== 'string' || !t.id.trim()) errors.push(`${where} invalid id`);
  if (typeof t.status !== 'string' || !ALLOWED_STATUS.has(t.status)) errors.push(`${where} invalid status ${t.status}`);
  for (const arr of ['dependencies','acceptanceCriteria','evidence']) {
    if (!Array.isArray(t[arr])) errors.push(`${where} ${arr} must be array`);
  }
  if ('phase' in t && typeof t.phase !== 'string') errors.push(`${where} phase must be string`);
  if ('description' in t && typeof t.description !== 'string') errors.push(`${where} description must be string`);
  if ('nextAction' in t && typeof t.nextAction !== 'string') errors.push(`${where} nextAction must be string`);
  if (t.priority && !['P0','P1','P2','P3'].includes(t.priority)) errors.push(`${where} invalid priority ${t.priority}`);
  return errors;
}

function cmdImportTasks(statePath, repoRoot, opts) {
  const file = opts.file;
  if (!file) throw err('import-tasks requires --file <path>', 2);
  const abs = path.resolve(repoRoot, file);
  const raw = readJson(abs);
  const incoming = normalizeImportedTasks(raw);
  if (incoming.length === 0) throw err('Import file contains no tasks', 2);

  const dryRun = opts.dryRun !== false; // default true for safety
  const owner = opts.owner || process.env.USER || `pid:${process.pid}`;
  const expectedRevision = opts.expectedRevision;

  const prepare = (state) => {
    const v = validateState(state); if (!v.ok) throw err('State invalid', 6, { errors:v.errors });
    const existingIds = new Set(state.tasks.map(t => t.id));
    const seen = new Set();
    const errors = [];
    const toAdd = [];
    const skipped = [];
    for (let i=0;i<incoming.length;i++) {
      const t = incoming[i];
      const where = `import[${i}](${t?.id ?? 'no-id'})`;
      errors.push(...validateTaskShape(t, where));
      if (!t || typeof t !== 'object') continue;
      if (seen.has(t.id)) errors.push(`${where} duplicate id in import file`);
      seen.add(t.id);
      if (existingIds.has(t.id)) {
        // idempotent: if identical, skip; if different, reject
        const existing = state.tasks.find(x => x.id === t.id);
        const same = JSON.stringify(existing) === JSON.stringify(t);
        if (same) { skipped.push({ id: t.id, reason:'identical_already_present' }); continue; }
        errors.push(`${where} task id already exists with different content`);
        continue;
      }
      toAdd.push(t);
    }
    // dependency refs (existing + new)
    const known = new Set([...existingIds, ...toAdd.map(t=>t.id)]);
    for (const t of toAdd) {
      for (const d of (t.dependencies || [])) {
        if (!known.has(d)) errors.push(`import(${t.id}) dependency missing: ${d}`);
        if (d === t.id) errors.push(`import(${t.id}) self dependency`);
      }
    }
    if (errors.length) throw err('Import validation failed', 6, { errors });

    // simulate merged state for cycle/summary validation
    const merged = JSON.parse(JSON.stringify(state));
    merged.tasks.push(...toAdd);
    merged.summary = computeSummary(merged.tasks);
    const mv = validateState(merged);
    if (!mv.ok) throw err('Merged state invalid', 6, { errors: mv.errors });

    const result = { ok:true, dryRun, file: abs, added: toAdd.map(t=>t.id), skipped, addedCount: toAdd.length, skippedCount: skipped.length, totalAfter: merged.tasks.length, summaryAfter: merged.summary };
    if (dryRun) return { state, result, mutated:false, merged };
    // mutate
    for (const t of toAdd) state.tasks.push(t);
    state.summary = computeSummary(state.tasks);
    state.currentCheckpoint = `IMPORT_TASKS:${toAdd.length}:${nowIso()}`;
    state.checkpoints.push({ at: nowIso(), type:'import_tasks', by: owner, added: toAdd.map(t=>t.id), skipped: skipped.map(x=>x.id), file: path.basename(abs), dryRun:false });
    return { state, result, mutated:true, merged: state };
  };

  if (dryRun) {
    const state = normalizeState(readJson(statePath));
    return prepare(state).result;
  }
  return withMutation(statePath, (state) => {
    const out = prepare(state);
    return { state: out.state, result: out.result };
  }, { lock: { taskId: null, owner, command:'import-tasks', expectedRevision }, expectedRevision }).result;
}

/** Attach executed test commands to a task without changing its status. */
function cmdAttachTests(statePath, repoRoot, id, opts) {
  const tests = String(opts.tests || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!tests.length) throw err('attach-tests requires --tests <comma-separated commands>', 2);
  return withMutation(statePath, (state) => {
    const v = validateState(state); if (!v.ok) throw err('State invalid', 6, { errors: v.errors });
    const task = getTask(state, id);
    if (!task) throw err(`Task not found: ${id}`, 7);
    const merged = new Set([...(task.requiredTests || []), ...tests]);
    task.requiredTests = [...merged];
    state.currentCheckpoint = `ATTACH_TESTS:${id}:${nowIso()}`;
    state.checkpoints.push({ at: nowIso(), type: 'attach_tests', taskId: id, by: opts.owner, tests });
    return { state, result: { taskId: id, requiredTests: task.requiredTests } };
  }, { lock: { taskId: id, owner: opts.owner, command: 'attach-tests', expectedRevision: opts.expectedRevision }, expectedRevision: opts.expectedRevision }).result;
}

function cmdRecover(statePath, repoRoot, opts) {
  const lock = readLock(statePath);
  if (!lock) return { recovered:false, reason:'no lock' };
  // fail closed by default; only recover stale lock with explicit --force and --stale-minutes
  const staleMinutes = Number(opts.staleMinutes || 0);
  if (!opts.force) throw err('Lock exists; recovery requires --force and --stale-minutes', 4, { lock });
  const ageMs = Date.now() - Date.parse(lock.createdAt || 0);
  if (!Number.isFinite(ageMs) || ageMs < staleMinutes*60*1000) throw err('Lock not stale enough for forced recovery', 4, { lock, ageMs, staleMinutes });
  // do not mutate task state automatically; only release lock
  const rel = releaseLock(statePath, { force:true });
  return { recovered:true, released: rel, note:'Lock removed; task state not auto-mutated. Review currentTask/checkpoint before claiming.' };
}

function cmdDoctor(statePath, repoRoot) {
  const exists = fs.existsSync(statePath);
  const out = { statePath, exists };
  if (!exists) return out;
  const state = normalizeState(readJson(statePath));
  const v = validateState(state);
  const owner = loadOwnerDecisions(repoRoot);
  const lock = readLock(statePath);
  out.valid = v.ok; out.errors = v.errors; out.summary = v.summary; out.lock = lock; out.ownerDecisions = { exists: owner.exists, path: owner.path };
  out.currentTask = state.currentTask || null; out.currentCheckpoint = state.currentCheckpoint || null; out.stateRevision = state.stateRevision || 0;
  return out;
}

function cmdRelease(statePath, repoRoot, opts) {
  return { released: releaseLock(statePath, { owner: opts.owner, force: !!opts.force, nonce: opts.nonce || null }) };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const cmd = args._[0] || 'status';
  const repoRoot = process.cwd();
  const statePath = path.resolve(repoRoot, args.state || 'UGC_OS_MASTER_EXECUTION_STATE.json');
  const owner = args.owner || process.env.USER || `pid:${process.pid}`;
  const expectedRevision = args['expected-revision'] !== undefined ? Number(args['expected-revision']) : undefined;
  let result;
  if (cmd === 'status') result = cmdStatus(statePath, repoRoot);
  else if (cmd === 'validate') { const state = normalizeState(readJson(statePath)); const v = validateState(state); result = { ok:v.ok, errors:v.errors, summary:v.summary }; if (!v.ok) { console.error(JSON.stringify(result,null,2)); process.exit(1); } }
  else if (cmd === 'plan') result = cmdPlan(statePath, repoRoot);
  else if (cmd === 'next') result = cmdNext(statePath, repoRoot);
  else if (cmd === 'explain') { const id=args._[1]||args.task; if(!id) throw err('explain requires task id'); result = cmdExplain(statePath, repoRoot, id); }
  else if (cmd === 'claim') { const id=args._[1]||args.task; if(!id) throw err('claim requires task id'); result = cmdClaim(statePath, repoRoot, id, owner, expectedRevision).result; }
  else if (cmd === 'checkpoint') { const id=args._[1]||args.task; if(!id) throw err('checkpoint requires task id'); result = cmdCheckpoint(statePath, repoRoot, id, args.note||'', owner, expectedRevision).result; }
  else if (cmd === 'complete') { const id=args._[1]||args.task; if(!id) throw err('complete requires task id'); const evidence = args.evidence ? String(args.evidence).split(',').map(s=>s.trim()).filter(Boolean) : undefined; result = cmdComplete(statePath, repoRoot, id, { owner, expectedRevision, status: args.status||'IMPLEMENTED_UNVERIFIED', note: args.note||'', nextAction: args['next-action'], evidence }).result; }
  else if (cmd === 'fail') { const id=args._[1]||args.task; if(!id) throw err('fail requires task id'); result = cmdComplete(statePath, repoRoot, id, { owner, expectedRevision, status:'VERIFIED_FAIL', note: args.note||'', nextAction: args['next-action'] }).result; }
  else if (cmd === 'block') { const id=args._[1]||args.task; if(!id) throw err('block requires task id'); result = cmdBlock(statePath, repoRoot, id, { owner, expectedRevision, reason: args.reason||'', type: args.type||'BLOCKED', ownerApproval: args['owner-approval']==='true', requiredDecision: args['required-decision']||null }).result; }
  else if (cmd === 'attach-tests') { const id=args._[1]||args.task; if(!id) throw err('attach-tests requires task id'); result = cmdAttachTests(statePath, repoRoot, id, { owner, tests: args.tests, expectedRevision }); }
  else if (cmd === 'recover') result = cmdRecover(statePath, repoRoot, { force: args.force==='true', staleMinutes: args['stale-minutes']||0 });
  else if (cmd === 'release') result = cmdRelease(statePath, repoRoot, { owner, force: args.force==='true', nonce: args.nonce||null });
  else if (cmd === 'doctor') result = cmdDoctor(statePath, repoRoot);
  else if (cmd === 'import-tasks' || cmd === 'register-mission') {
    const dryRun = args['dry-run'] === undefined ? true : String(args['dry-run']) !== 'false';
    result = cmdImportTasks(statePath, repoRoot, { file: args.file, dryRun, owner, expectedRevision });
  }
  else throw err(`Unknown command: ${cmd}`);
  console.log(JSON.stringify(result, null, 2));
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try { main(); } catch (e) {
    const out = { ok:false, error: e.message, code: e.exitCode || 1, ...(e.extra||{}) };
    console.error(JSON.stringify(out, null, 2));
    process.exit(e.exitCode || 1);
  }
}

export { parseArgs, validateState, computeSummary, selectNextTasks, gateEvaluation, depsSatisfied, withMutation, cmdStatus, cmdPlan, cmdNext, cmdExplain, cmdClaim, cmdCheckpoint, cmdComplete, cmdBlock, cmdAttachTests, cmdImportTasks, cmdRecover, cmdDoctor, cmdRelease, loadOwnerDecisions, atomicWriteJson, readJson, normalizeState };

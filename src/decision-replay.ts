/**
 * Phase L.6 — isolated decision replay and simulation.
 *
 * Decisions are projections of stored rows (or of an explicit bounded task
 * list) through the existing pure CEO synthesis validator. The module never
 * imports the AI gateway, browser, publishing adapters or job queue. It cannot
 * create jobs, approvals, payments or platform calls.
 */
import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { withWorkspaceTransaction } from '../lib/db.js';
import { writeAuditEvent } from '../lib/audit.js';
import { isKillSwitchActive } from '../lib/security.js';
import { validateCeoSynthesis } from './company-agents.js';
import { stableStringify } from './skill-versioning.js';
import { governanceDailyCap, governancePolicyFor } from './governance-policy.js';
import { stopGateActive } from './stop-gate.js';

const MAX_INPUT_BYTES = 64_000;

const simulationTask = z.object({
  id: z.string().trim().max(64),
  departmentKey: z.string().trim().max(64),
  action: z.string().trim().max(64),
  status: z.string().trim().max(32),
  dependsOn: z.array(z.string().trim().max(64)).max(50).default([]),
});

const simulateInput = z.object({
  tasks: z.array(simulationTask).min(1).max(100),
  note: z.string().trim().max(500).optional(),
});

export class DecisionReplayError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = 'DecisionReplayError';
  }
}

function invalid(code: string, message: string): DecisionReplayError {
  return new DecisionReplayError(code, message);
}

function assertBounded(value: unknown): void {
  if (Buffer.byteLength(stableStringify(value)) > MAX_INPUT_BYTES) {
    throw invalid('INPUT_TOO_LARGE', `Replay input exceeds ${MAX_INPUT_BYTES} bytes`);
  }
}

function hash(input: unknown, decision: unknown): string {
  return createHash('sha256').update(stableStringify({ input, decision })).digest('hex');
}

async function persist(
  workspaceId: string,
  data: {
    key: string;
    mode: string;
    sourceType: string;
    sourceId: string | null;
    input: unknown;
    decision: unknown;
    outcome: string;
    evidence: unknown;
    provenance: unknown;
  },
  actor: string | null,
  tx: any,
): Promise<any> {
  const contentHash = hash(data.input, data.decision);
  const row = await tx.decisionReplay.create({
    data: {
      workspaceId,
      ...data,
      contentHash,
      createdBy: actor,
    },
  });
  await writeAuditEvent({
    workspaceId, userId: actor, actor, type: 'decision_replay_created',
    data: {
      replayId: row.id, mode: row.mode, sourceType: row.sourceType,
      sourceId: row.sourceId, outcome: row.outcome, contentHash,
    },
    tx,
  });
  return row;
}

export async function replayOrchestrationDecision(
  workspaceId: string,
  runId: string,
  mode: 'replay' | 'simulate',
  actor: string | null = null,
): Promise<any> {
  if (mode !== 'replay' && mode !== 'simulate') throw invalid('INVALID_MODE', 'Unknown replay mode');
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    if (await isKillSwitchActive(workspaceId, tx)) throw invalid('KILL_SWITCH_ACTIVE', 'Governance kill switch is active');
    const run: any = await tx.orchestrationRun.findFirst({ where: { id: runId, workspaceId } });
    if (!run) throw invalid('NOT_FOUND', 'Orchestration run does not exist in this workspace');
    const tasks: any[] = await tx.orchestrationTask.findMany({ where: { workspaceId, runId }, orderBy: { createdAt: 'asc' } });
    const projection = {
      runId: run.id,
      goal: String(run.goal ?? '').slice(0, 4000),
      tasks: tasks.map((task) => ({
        id: task.id,
        departmentKey: task.departmentKey,
        action: task.action,
        status: task.status,
        dependsOn: Array.isArray(task.dependsOn) ? task.dependsOn : [],
      })),
    };
    assertBounded(projection);
    const validation = validateCeoSynthesis(run, tasks);
    const decision = mode === 'replay'
      ? { validation, storedStrategy: run.strategy ?? null, storedResult: run.result ?? null }
      : { validation, wouldRetry: tasks.filter((task) => ['failed', 'dead_letter', 'cancelled'].includes(task.status)).map((task) => task.id) };
    return persist(workspaceId, {
      key: `${mode}-${runId}`.slice(0, 120),
      mode,
      sourceType: 'orchestration_run',
      sourceId: runId,
      input: projection,
      decision,
      outcome: validation.status,
      evidence: { taskCount: tasks.length, source: 'stored_rows', readOnly: true },
      provenance: { source: 'orchestration_run', recordedAt: new Date().toISOString() },
    }, actor, tx);
  });
}

export async function simulateDecision(
  workspaceId: string,
  input: unknown,
  actor: string | null = null,
): Promise<any> {
  let parsed: z.infer<typeof simulateInput>;
  try {
    parsed = simulateInput.parse(input);
  } catch {
    throw invalid('INVALID_INPUT', 'Simulation input failed validation');
  }
  assertBounded(parsed);
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    if (await isKillSwitchActive(workspaceId, tx)) throw invalid('KILL_SWITCH_ACTIVE', 'Governance kill switch is active');
    const tasks = parsed.tasks.map((task, index) => ({ ...task, id: task.id || `sim-${index}` }));
    const validation = validateCeoSynthesis({ id: 'simulation' }, tasks);
    // checkedAt is wall-clock time and would break reproducibility; the
    // stored evidence keeps the real timestamp in provenance instead.
    const { checkedAt: _checkedAt, ...reproducibleValidation } = validation;
    // Read-only policy/budget/skill/memory projection. No provider, queue,
    // browser, publisher or external call is imported by this module.
    const [activeSkills, visibleMemory, aiRequestsUsed] = await Promise.all([
      tx.skillVersion.findMany({ where: { workspaceId, status: 'ACTIVE' }, select: { id: true, version: true, skill: { select: { key: true, capability: true } } }, take: 50 }),
      tx.enterpriseMemory.findMany({ where: { workspaceId, supersededById: null }, select: { key: true, visibility: true, allowedDepartments: true }, take: 50 }),
      tx.auditEvent.count({ where: { workspaceId, type: 'ai_request', createdAt: { gte: (() => { const day = new Date(); day.setUTCHours(0, 0, 0, 0); return day; })() } } }),
    ]);
    const failed = tasks.filter((task) => ['failed', 'dead_letter', 'cancelled'].includes(task.status));
    const decision = {
      validation: reproducibleValidation,
      wouldRetry: failed.filter((task) => task.status !== 'cancelled').map((task) => task.id),
      alternatives: failed.map((task) => ({
        taskId: task.id,
        options: [
          { action: 'retry', condition: task.status !== 'cancelled' && aiRequestsUsed < governanceDailyCap() },
          { action: 'escalate', condition: true },
        ],
      })),
      policy: {
        killSwitchActive: await isKillSwitchActive(workspaceId, tx),
        stopActive: stopGateActive(),
        approvalPolicy: governancePolicyFor('simulation'),
      },
      budget: { aiRequestsUsed, autonomousDailyCap: governanceDailyCap() },
      skills: activeSkills.map((skill: any) => ({ key: skill.skill?.key ?? null, version: skill.version })),
      memory: { visibleKeys: visibleMemory.map((entry: any) => entry.key), count: visibleMemory.length },
    };
    // contentHash stays deterministic for identical input; the key is unique so
    // repeated simulations remain separate audited records.
    const key = `simulate-${createHash('sha256').update(stableStringify(parsed)).digest('hex').slice(0, 24)}-${randomUUID().slice(0, 8)}`;
    return persist(workspaceId, {
      key,
      mode: 'simulate',
      sourceType: 'explicit_input',
      sourceId: null,
      input: parsed,
      decision,
      outcome: validation.status,
      evidence: { taskCount: tasks.length, source: 'explicit_input', readOnly: true },
      provenance: { source: 'simulation_input', recordedAt: new Date().toISOString() },
    }, actor, tx);
  });
}

export async function listReplays(workspaceId: string): Promise<any[]> {
  return withWorkspaceTransaction(workspaceId, (tx: any) =>
    tx.decisionReplay.findMany({ where: { workspaceId }, orderBy: { createdAt: 'desc' } }),
  );
}

export async function getReplay(workspaceId: string, id: string): Promise<any | null> {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
  return withWorkspaceTransaction(workspaceId, (tx: any) =>
    tx.decisionReplay.findFirst({ where: { id, workspaceId } }),
  );
}

export function replayErrorStatus(error: unknown): number {
  if (error instanceof DecisionReplayError) {
    if (error.code === 'NOT_FOUND') return 404;
    return 400;
  }
  return 500;
}

export function replayErrorBody(error: unknown): { error: string; message?: string } {
  if (error instanceof DecisionReplayError) return { error: error.code, message: error.message };
  return { error: 'DECISION_REPLAY_FAILED' };
}

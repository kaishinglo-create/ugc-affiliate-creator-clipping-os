import 'node:crypto';
import { createHash, randomUUID } from 'node:crypto';
import { withWorkspaceTransaction } from '../lib/db.js';
import { writeAuditEvent } from '../lib/audit.js';
import { isKillSwitchActive } from '../lib/security.js';
import { stopGateActive } from './stop-gate.js';
import { runAgentTask } from './ai/agent-runtime.js';
import { phaseHAgentContext } from './phase-h-agent-context.js';
import {
  assertOrchestrationLease,
  claimOrchestrationLease,
  heartbeatOrchestrationLease,
  releaseOrchestrationLease,
  type OrchestrationLease,
} from './orchestration-lease.js';
import { isAIGatewayError } from './ai/errors.js';
import {
  recordCooDecisionInTx,
  persistCeoSynthesisInTx,
  validateCeoSynthesis,
} from './company-agents.js';
import { newSpan, trace } from './qa-trace.js';
import {
  createJob,
  claimJobById,
  getJob,
  recoverExpiredJobs,
  completeJob,
  failJob,
  cancelJob,
  heartbeatJob,
  markWaitingForApproval,
} from './jobs.js';

import { DEPARTMENT_KEYS, seededAgentDefinitions } from './agent-registry.js';
export { DEPARTMENT_KEYS };

export const DEPARTMENT_NAMES: Record<string, string> = {
  research: 'Research & Market Intelligence',
  strategy: 'Strategy & Campaign Planning',
  creative: 'Creative & Ghostwriting',
  video: 'Video Production & Clipping',
  growth: 'Affiliate & Growth',
  publishing: 'Publishing & Distribution',
  analytics: 'Analytics & Optimization',
  qa: 'QA & Content Compliance',
  security: 'Security & Governance',
  ceo: 'CEO / Orchestrator',
};

export const DEPARTMENT_ALLOWED_TOOLS: Record<string, string[]> = {
  research: ['read_analytics', 'read_content', 'read_products'],
  strategy: ['read_research', 'write_campaign_plan'],
  creative: ['read_strategy', 'write_scripts', 'write_captions'],
  video: ['analyze_video', 'prepare_edit'],
  growth: ['read_analytics', 'write_affiliate_plan'],
  publishing: ['read_qa', 'plan_publication'],
  analytics: ['read_performance', 'write_optimization_report'],
  qa: ['validate_content', 'review_compliance'],
  security: ['review_policy', 'audit_log'],
};

export const DEPARTMENT_ALLOWED_ACTIONS: Record<string, Set<string>> = {
  research: new Set(['research_market']),
  analytics: new Set(['analyze_metrics']),
  strategy: new Set(['build_campaign_plan']),
  creative: new Set(['generate_variants']),
  video: new Set(['prepare_clips']),
  growth: new Set(['build_affiliate_plan']),
  qa: new Set(['validate_content']),
  publishing: new Set(['plan_publication']),
  security: new Set(['review_governance']),
  ceo: new Set(['orchestrate', 'synthesize']),
};

const DEPARTMENT_DESCRIPTIONS: Record<string, string> = {
  research: 'Market, niche, trend, and competitor research with source attribution.',
  strategy: 'Campaign planning and task translation from research.',
  creative: 'Hooks, scripts, storyboards, captions, and variants.',
  video: 'Video analysis and clipping instructions.',
  growth: 'Affiliate, CTA variant, and conversion hypotheses.',
  publishing: 'Publication planning and platform-specific formats.',
  analytics: 'Metrics analysis and optimization recommendations.',
  qa: 'Quality, compliance, and approval checks.',
  security: 'Governance, permissions, risk, and audit oversight.',
};

function now(): Date {
  return new Date();
}

function canonicalRequestHash(input: any): string {
  const normalized = {
    goal: String(input?.goal ?? '').trim(),
    maxConcurrency: Math.max(1, Math.min(8, Number(input?.maxConcurrency ?? 2) || 2)),
    budgetUnits: Math.max(1, Math.min(10000, Number(input?.budgetUnits ?? 100) || 100)),
  };
  const keys = Object.keys(normalized).sort();
  const ordered: any = {};
  for (const key of keys) ordered[key] = (normalized as any)[key];
  return createHash('sha256').update(JSON.stringify(ordered)).digest('hex');
}

function sanitizeError(error: unknown): string {
  return String(error ?? 'UNKNOWN_ERROR').replace(/\r/g, ' ').trim().slice(0, 4000);
}

export async function ensureDepartments(workspaceId: string): Promise<any[]> {
  return withWorkspaceTransaction(workspaceId, async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${workspaceId}), hashtext(${'departments'}))::text`;
    const existing = (await tx.department.findMany({ where: { workspaceId } })) as any[];
    const byKey = new Map(existing.map((row: any) => [row.key, row]));
    const created: any[] = [];
    for (const key of DEPARTMENT_KEYS) {
      if (byKey.has(key)) {
        created.push(byKey.get(key));
        continue;
      }
      const row = await tx.department.create({
        data: {
          workspaceId,
          key,
          name: DEPARTMENT_NAMES[key],
          description: DEPARTMENT_DESCRIPTIONS[key],
          allowedTools: DEPARTMENT_ALLOWED_TOOLS[key],
        },
      });
      created.push(row);
    }
    await writeAuditEvent({ workspaceId, type: 'departments_ensured', actor: null, data: { count: created.length }, tx });
    return created;
  });
}

export async function ensureCompanyAgents(workspaceId: string): Promise<any[]> {
  return withWorkspaceTransaction(workspaceId, async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${workspaceId}), hashtext(${'company-agents'}))::text`;
    const created: any[] = [];
    // One authoritative registry supplies every seeded identity. Existing rows
    // are matched by their stable name, so no data or relation is rewritten.
    for (const entry of seededAgentDefinitions()) {
      const capabilities = entry.departmentKey ? DEPARTMENT_ALLOWED_TOOLS[entry.departmentKey] : entry.capabilities;
      let row = await tx.agentDefinition.findFirst({ where: { workspaceId, name: entry.name } });
      if (!row) row = await tx.agentDefinition.create({
        data: { workspaceId, name: entry.name, role: entry.departmentKey || entry.role === 'specialist' ? entry.key : entry.role, capabilities: [...capabilities], enabled: true },
      });
      created.push(row);
    }
    return created;
  });
}

export async function listDepartments(workspaceId: string): Promise<any[]> {
  await ensureDepartments(workspaceId);
  return withWorkspaceTransaction(workspaceId, (tx) => tx.department.findMany({ where: { workspaceId }, orderBy: { key: 'asc' } }));
}

async function getRun(workspaceId: string, runId: string): Promise<any> {
  return withWorkspaceTransaction(workspaceId, (tx) => tx.orchestrationRun.findUnique({ where: { id: runId }, include: { tasks: true }, omit: { leaseToken: true } }));
}

function validateDependencyGraph(tasks: { id: string; dependsOn: string[] }[]): boolean {
  const ids = new Set(tasks.map((task) => task.id));
  for (const task of tasks) for (const dep of task.dependsOn) if (!ids.has(dep)) return false;
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const visiting = new Set<string>();
  const visited = new Set<string>();
  function visit(id: string): boolean {
    if (visited.has(id)) return true;
    if (visiting.has(id)) return false;
    visiting.add(id);
    for (const dep of byId.get(id)?.dependsOn ?? []) if (!visit(dep)) return false;
    visiting.delete(id);
    visited.add(id);
    return true;
  }
  return tasks.every((task) => visit(task.id));
}

function departmentAllowed(departmentKey: string, action: string): boolean {
  return Boolean(DEPARTMENT_ALLOWED_ACTIONS[departmentKey]?.has(action));
}

export function departmentProduces(departmentKey: string, action: string, goal: string): any {
  switch (departmentKey) {
    case 'research':
      return { summary: `Research plan for: ${goal}`, questions: ['market trend', 'competitor angle', 'audience pain point'], tools: DEPARTMENT_ALLOWED_TOOLS.research };
    case 'analytics':
      return { summary: `Analytics hypothesis for: ${goal}`, metrics: ['views', 'clicks', 'conversions'], tools: DEPARTMENT_ALLOWED_TOOLS.analytics };
    case 'strategy':
      return { summary: `Campaign strategy for: ${goal}`, channels: ['short-form', 'affiliate', 'email'], planningWindow: '30 days' };
    case 'creative':
      return { variants: [`Variant A: ${goal}`, `Variant B: ${goal} (proof-led)`, `Variant C: ${goal} (story-led)`], tools: DEPARTMENT_ALLOWED_TOOLS.creative };
    case 'video':
      return { clips: [{ start: 0, end: 15, rationale: 'hook segment' }, { start: 15, end: 45, rationale: 'value segment' }], tools: DEPARTMENT_ALLOWED_TOOLS.video };
    case 'growth':
      return { ctaVariants: ['link-in-bio', 'pinned comment', 'description CTA'], hypotheses: ['proof reduces friction', 'shorter CTA increases clicks'], tools: DEPARTMENT_ALLOWED_TOOLS.growth };
    case 'qa':
      return { passed: null, checks: ['required fields present', 'brand safety', 'format validity'], approvedFor: 'manual_review_required' };
    case 'publishing':
      return { status: 'planned_only', platforms: ['tiktok', 'instagram', 'youtube'], requiresExternalIntegration: true, plannedPosts: null };
    case 'security':
      // A planner cannot verify runtime enforcement; only report heuristics.
      return { riskClass: 'medium', checks: ['approval gate present', 'allowed tools only', 'no secret exposure'], killSwitchRespected: null, verification: 'not_verified_by_planner' };
    case 'ceo':
      if (action === 'synthesize') return { summary: `CEO synthesis for: ${goal}`, dependenciesResolved: null, status: 'awaiting_validation' };
      return { summary: `CEO orchestration for: ${goal}`, stage: 'coordination' };
    case 'coo':
      return { summary: `COO operations routing for: ${goal}`, routing: 'delegated', approvalStatus: 'manual_review_required' };
    case 'affiliate':
      return { summary: `Affiliate plan for: ${goal}`, attribution: 'stored_rows_only', payouts: 'manual_status_transitions' };
    case 'api_integration':
      return { summary: `API integration plan for: ${goal}`, connectionStatus: 'probe_required', secretsInResponses: false };
    default:
      throw new Error(`UNKNOWN_DEPARTMENT:${departmentKey}`);
  }
}

function withRunLease<T>(lease: OrchestrationLease, work: (tx: any) => Promise<T>): Promise<T> {
  const started = Date.now();
  const span = newSpan();
  trace('orchestration_tx.start', { span, workspaceId: lease.workspaceId, runId: lease.runId, epoch: lease.epoch, owner: lease.owner });
  return withWorkspaceTransaction(lease.workspaceId, async (tx) => {
    await assertOrchestrationLease(lease, tx);
    try {
      const result = await work(tx);
      trace('orchestration_tx.end', { span, runId: lease.runId, durationMs: Date.now() - started, ok: true });
      return result;
    } catch (error) {
      trace('orchestration_tx.error', { span, runId: lease.runId, durationMs: Date.now() - started, error: error instanceof Error ? error.message.slice(0, 200) : String(error).slice(0, 200) });
      throw error;
    }
  });
}

async function reserveBudget(tx: any, workspaceId: string, runId: string, amount: number): Promise<boolean> {
  const count = await tx.$executeRaw`
    UPDATE "OrchestrationRun"
    SET "spentUnits" = "spentUnits" + ${amount},
        "updatedAt" = NOW()
    WHERE "id" = ${runId}
      AND "workspaceId" = ${workspaceId}
      AND ("spentUnits" + ${amount} <= "budgetUnits")
  `;
  return Number(count) === 1;
}

export async function createOrchestrationRun(workspaceId: string, input: any): Promise<any> {
  await ensureDepartments(workspaceId);
  await ensureCompanyAgents(workspaceId);

  const goal = String(input?.goal ?? '').trim();
  if (!goal) throw Object.assign(new Error('INVALID_GOAL'), { statusCode: 400 });
  const maxConcurrency = Math.max(1, Math.min(8, Number(input?.maxConcurrency ?? 2) || 2));
  const budgetUnits = Math.max(1, Math.min(10000, Number(input?.budgetUnits ?? 100) || 100));
  const idempotencyKey = input?.idempotencyKey ? String(input.idempotencyKey).trim() : null;
  if (idempotencyKey && !/^[A-Za-z0-9._:-]{1,128}$/.test(idempotencyKey)) {
    throw Object.assign(new Error('INVALID_IDEMPOTENCY_KEY'), { statusCode: 400 });
  }
  const requestHash = canonicalRequestHash({ goal, maxConcurrency, budgetUnits });

  const normalizedInput = { goal, maxConcurrency, budgetUnits };
  try {
    return await withWorkspaceTransaction(workspaceId, async (tx) => {
      if (input.sourceAgentTaskId) {
        const locked = await tx.agentTask.updateMany({
          where: { id: input.sourceAgentTaskId, workspaceId, status: 'queued' },
          data: { status: 'queued' },
        });
        if (locked.count !== 1) {
          throw Object.assign(new Error('AGENT_TASK_NOT_QUEUED'), { statusCode: 409 });
        }
      }
      if (idempotencyKey) {
        const existing = await tx.orchestrationRun.findUnique({ where: { workspaceId_idempotencyKey: { workspaceId, idempotencyKey } }, include: { tasks: true }, omit: { leaseToken: true } });
        if (existing) {
          if ((existing as any).requestHash && (existing as any).requestHash !== requestHash) {
            throw Object.assign(new Error('IDEMPOTENCY_KEY_PAYLOAD_MISMATCH'), { statusCode: 409 });
          }
          await writeAuditEvent({ workspaceId, runId: null, type: 'orchestration_idempotent_replay', actor: input?.requestedBy ?? null, data: { key: idempotencyKey }, tx });
          return existing;
        }
      }

      const run = await tx.orchestrationRun.create({
        data: {
          workspaceId,
          goal,
          idempotencyKey,
          requestHash,
          requestedBy: input?.requestedBy ?? null,
          status: 'queued',
          budgetUnits,
          maxConcurrency,
          strategy: {
            ceo: 'decompose into research, analytics, strategy, creative, video, growth, qa, publishing, security, synthesis',
            coo: 'dependency-aware job-backed fan-out and fan-in',
          },
        },
      });

      const taskDefs: { id: string; departmentKey: string; action: string; priority: number; estimatedUnits: number; dependsOn: string[]; requiresApproval: boolean }[] = [];
      const mk = (departmentKey: string, action: string, priority: number, estimatedUnits: number, dependsOn: string[]) => {
        const id = `${run.id}-${departmentKey}-${taskDefs.length}`;
        taskDefs.push({ id, departmentKey, action, priority, estimatedUnits, dependsOn, requiresApproval: departmentKey === 'publishing' });
        return id;
      };
      const rootId = `${run.id}-ceo-root`;
      taskDefs.push({ id: rootId, departmentKey: 'ceo', action: 'orchestrate', priority: 10, estimatedUnits: 1, dependsOn: [], requiresApproval: false });
      const researchId = mk('research', 'research_market', 8, 10, [rootId]);
      const analyticsId = mk('analytics', 'analyze_metrics', 7, 6, [rootId]);
      const strategyId = mk('strategy', 'build_campaign_plan', 8, 8, [researchId, analyticsId]);
      const creativeId = mk('creative', 'generate_variants', 7, 12, [strategyId]);
      const videoId = mk('video', 'prepare_clips', 6, 15, [creativeId]);
      const growthId = mk('growth', 'build_affiliate_plan', 6, 8, [strategyId, analyticsId]);
      const qaId = mk('qa', 'validate_content', 7, 5, [creativeId, videoId]);
      const publishingId = mk('publishing', 'plan_publication', 5, 4, [qaId]);
      const securityId = mk('security', 'review_governance', 9, 4, [qaId, publishingId]);
      mk('ceo', 'synthesize', 10, 2, [publishingId, securityId, growthId]);

      if (!validateDependencyGraph(taskDefs.map((task) => ({ id: task.id, dependsOn: task.dependsOn })))) {
        throw Object.assign(new Error('INVALID_ORCHESTRATION_GRAPH'), { statusCode: 500 });
      }

      for (const task of taskDefs) {
        await tx.orchestrationTask.create({
          data: {
            id: task.id,
            workspaceId,
            runId: run.id,
            parentTaskId: task.id === rootId ? null : rootId,
            departmentKey: task.departmentKey,
            agentType: task.departmentKey === 'ceo' ? 'CEO' : `${task.departmentKey}_lead`,
            action: task.action,
            status: 'queued',
            priority: task.priority,
            dependsOn: task.dependsOn,
            requiresApproval: task.requiresApproval,
            estimatedUnits: task.estimatedUnits,
            input: { goal, task: task.id, normalized: normalizedInput },
            timeoutMs: 30000,
          },
        });
      }

      const delegation = await tx.delegationRecord.create({
        data: {
          workspaceId,
          runId: null,
          fromRole: 'CEO',
          toDepartment: 'multiple',
          taskIds: taskDefs.map((task) => task.id),
          reason: 'initial persistently queued orchestration decomposition',
        },
      });
      await recordCooDecisionInTx(tx, workspaceId, run.id, {
        kind: 'route',
        taskIds: taskDefs.filter((task) => task.departmentKey !== 'ceo').map((task) => task.id),
        reason: `initial routing plan for ${taskDefs.length} tasks`,
        evidence: { maxConcurrency, budgetUnits, taskCount: taskDefs.length },
        decidedAt: now().toISOString(),
      });
      await writeAuditEvent({
        workspaceId,
        runId: null,
        type: 'orchestration_created',
        actor: input?.requestedBy ?? null,
        data: { goal, maxConcurrency, budgetUnits, taskCount: taskDefs.length, delegationId: delegation.id, idempotencyKey },
        tx,
      });
      return tx.orchestrationRun.findUnique({ where: { id: run.id }, include: { tasks: true }, omit: { leaseToken: true } });
    });
  } catch (e: any) {
    if (idempotencyKey && (e?.code === 'P2002' || String(e?.message ?? '').includes('Unique constraint'))) {
      const existing = await withWorkspaceTransaction(workspaceId, (tx) => tx.orchestrationRun.findUnique({ where: { workspaceId_idempotencyKey: { workspaceId, idempotencyKey } }, include: { tasks: true }, omit: { leaseToken: true } }));
      if (existing) {
        if ((existing as any).requestHash && (existing as any).requestHash !== requestHash) throw Object.assign(new Error('IDEMPOTENCY_KEY_PAYLOAD_MISMATCH'), { statusCode: 409 });
        return existing;
      }
    }
    if (e?.statusCode === 409) throw e;
    throw e;
  }
}

async function ensureTaskJob(tx: any, workspaceId: string, runId: string, task: any): Promise<string> {
  if (task.jobId) return task.jobId;
  const job = await createJob({
    workspaceId,
    type: 'AGENT_TASK',
    category: 'orchestration_task',
    priority: Number(task.priority ?? 0),
    payload: {
      orchestrationRunId: runId,
      orchestrationTaskId: task.id,
      departmentKey: task.departmentKey,
      action: task.action,
      goal: null,
    },
    idempotencyKey: `orchestration-task:${task.id}`,
    maxAttempts: Number(task.maxAttempts ?? 2),
    timeoutMs: Number(task.timeoutMs ?? 30000),
    workflowRunId: null,
    agentTaskId: null,
  }, tx);
  await tx.orchestrationTask.update({ where: { id: task.id }, data: { jobId: job.id } });
  return job.id;
}


async function processOrchestrationJob(workspaceId: string, runId: string, jobId: string, lease: OrchestrationLease, leaseId: string): Promise<void> {
  const workerId = lease.owner;
  await withRunLease(lease, (tx) => heartbeatJob(jobId, leaseId, workerId, { now: now(), extendMs: 30000, workspaceId }, tx));
  const task: any = await withRunLease(lease, (tx) => tx.orchestrationTask.findFirst({ where: { jobId } }));
  const run: any = await withRunLease(lease, (tx) => tx.orchestrationRun.findUnique({ where: { id: runId } }));
  if (!task || !run) {
    await withRunLease(lease, (tx) => failJob(jobId, { error: 'ORCHESTRATION_TASK_MISSING', retryable: false }, { leaseId, workerId, workspaceId }, tx));
    return;
  }
  const action = String(task.action ?? '');
  if (!departmentAllowed(String(task.departmentKey), action)) {
    await withRunLease(lease, (tx) => tx.orchestrationTask.update({ where: { id: task.id }, data: { status: 'failed', error: `ACTION_NOT_ALLOWED:${task.departmentKey}:${action}`, finishedAt: now() } }));
    await withRunLease(lease, (tx) => failJob(jobId, { error: `ACTION_NOT_ALLOWED:${task.departmentKey}:${action}`, retryable: false }, { leaseId, workerId, workspaceId }, tx));
    return;
  }
  const taskRunGoal = String((task.input as any)?.goal ?? run.goal ?? '');

  if (await withRunLease(lease, (tx) => isKillSwitchActive(workspaceId, tx))) {
    await withRunLease(lease, (tx) => tx.orchestrationTask.update({ where: { id: task.id }, data: { status: 'cancelled', error: 'KILL_SWITCH_ACTIVE', finishedAt: now() } }));
    await withRunLease(lease, (tx) => cancelJob(jobId, { reason: 'KILL_SWITCH_ACTIVE', leaseId, workerId, workspaceId }, tx));
    return;
  }
  if (stopGateActive()) {
    await withRunLease(lease, (tx) => tx.orchestrationTask.update({ where: { id: task.id }, data: { status: 'cancelled', error: 'STOP_ACTIVE', finishedAt: now() } }));
    await withRunLease(lease, (tx) => cancelJob(jobId, { reason: 'STOP_ACTIVE', leaseId, workerId, workspaceId }, tx));
    return;
  }

  await withRunLease(lease, (tx) => tx.orchestrationTask.update({ where: { id: task.id }, data: { status: 'running', startedAt: now(), attemptCount: { increment: 1 } } }));
  const updatedTask: any = await withRunLease(lease, (tx) => tx.orchestrationTask.findUnique({ where: { id: task.id } }));

  if (task.requiresApproval) {
    // An approval is a decision about the task, not about one attempt: reuse the
    // existing row so a granted approval lets the retried task run and a
    // rejection stops it, instead of asking for approval again on every attempt.
    const existing: any = await withRunLease(lease, async (tx) => {
      if (task.approvalId) {
        const row = await tx.approval.findUnique({ where: { id: String(task.approvalId) } });
        if (row) return row;
      }
      return tx.approval.findFirst({
        where: { workspaceId, entityType: 'orchestration_task', entityId: String(task.id) },
        orderBy: { createdAt: 'desc' },
      });
    });

    if (existing && existing.status === 'rejected') {
      await withRunLease(lease, (tx) => tx.orchestrationTask.update({
        where: { id: task.id },
        data: { status: 'failed', error: 'APPROVAL_REJECTED', approvalId: existing.id, finishedAt: now() },
      }));
      await withRunLease(lease, (tx) => failJob(jobId, { error: 'APPROVAL_REJECTED', retryable: false }, { leaseId, workerId, workspaceId }, tx));
      return;
    }

    if (!existing || existing.status === 'pending') {
      await withRunLease(lease, async (tx) => {
        const approval = existing ?? await tx.approval.create({
          data: { workspaceId, entityType: 'orchestration_task', entityId: String(task.id), requestedBy: null },
        });
        await tx.orchestrationTask.update({ where: { id: task.id }, data: { status: 'waiting_for_approval', approvalId: approval.id } });
        await markWaitingForApproval(jobId, { leaseId, workerId, workspaceId }, tx);
        await recordCooDecisionInTx(tx, workspaceId, runId, {
          kind: 'approval_gate',
          taskIds: [String(task.id)],
          reason: 'publishing task requires mandatory manual approval before execution',
          evidence: { jobId, approvalId: approval.id, department: task.departmentKey },
          decidedAt: now().toISOString(),
        });
        await writeAuditEvent({ workspaceId, runId: null, type: 'orchestration_task_approval_requested', actor: null, data: { jobId, taskId: task.id, approvalId: approval.id }, tx });
      });
      return;
    }
    // Approved: fall through and execute the task.
  }

  const agentSpan = newSpan();
  const agentStarted = Date.now();
  trace('agent_task.start', { span: agentSpan, workspaceId, runId, taskId: String(task.id), jobId: String(jobId), workerId, department: String(task.departmentKey), action: String(action) });
  try {
    // The agent runtime enforces the task timeout on the provider request and
    // returns deterministic planner output only when AI is not configured.
    const departmentKey = String(task.departmentKey);
    // Select a concrete enabled identity in a stable order. Runtime rechecks
    // workspace, role and availability immediately before execution.
    const candidates = await withWorkspaceTransaction<{ id: string; capabilities: unknown }[]>(workspaceId, (tx: any) =>
      tx.agentDefinition.findMany({
        where: { workspaceId, enabled: true, role: { equals: departmentKey, mode: 'insensitive' } },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        take: 100,
        select: { id: true, capabilities: true },
      }));
    // Exact declared action match is a routing preference, never authorization.
    // Stable ordering remains the fallback for legacy capability vocabularies.
    const selectedAgent = candidates.find(candidate =>
      Array.isArray(candidate.capabilities) && candidate.capabilities.includes(action)
    ) ?? candidates[0];
    const output = await runAgentTask({
      workspaceId,
      agentId: selectedAgent?.id,
      departmentKey,
      action,
      goal: taskRunGoal,
      timeoutMs: Number(task.timeoutMs ?? 30000),
      deterministic: async () => {
        const plan = departmentProduces(String(task.departmentKey), action, taskRunGoal);
        // Every factual number below comes from persisted workspace rows.
        // Failures fall back to the honest planner plan, never to invented data.
        const context = await phaseHAgentContext(workspaceId, String(task.departmentKey)).catch(() => ({}));
        const phaseIContext = await (await import('./phase-i-agent-context.js'))
          .phaseIAgentContext(workspaceId, String(task.departmentKey)).catch(() => ({}));
        return { ...plan, ...context, ...phaseIContext };
      },
    });

    trace('agent_task.end', { span: agentSpan, runId, taskId: String(task.id), durationMs: Date.now() - agentStarted, ok: true });
    await withRunLease(lease, async (tx) => {
      const { applied, job } = await completeJob(jobId, { leaseId, workerId, workspaceId }, tx);
      if (!applied || job?.status !== 'SUCCEEDED') throw new Error('ORCHESTRATION_JOB_LEASE_LOST');
      await tx.orchestrationTask.update({ where: { id: task.id }, data: { status: 'succeeded', output, finishedAt: now(), actualUnits: Number(task.estimatedUnits ?? 1) } });
      await writeAuditEvent({ workspaceId, runId: null, type: 'orchestration_task_succeeded', actor: null, data: { jobId, taskId: task.id, department: task.departmentKey } , tx });
    });
  } catch (error) {
    trace('agent_task.end', { span: agentSpan, runId, taskId: String(task.id), durationMs: Date.now() - agentStarted, error: error instanceof Error ? error.message.slice(0, 200) : String(error).slice(0, 200) });
    if (error instanceof Error && ['ORCHESTRATION_LEASE_LOST', 'ORCHESTRATION_JOB_LEASE_LOST'].includes(error.message)) throw error;
    const message = sanitizeError(error);
    // AI configuration and budget failures are not retryable; upstream timeouts are.
    const retryable = !isAIGatewayError(error) || error.retryable;
    const jobAfter = await withRunLease(lease, (tx) => failJob(jobId, { error: message, retryable }, { leaseId, workerId, workspaceId }, tx));
    const attempts = Number(updatedTask?.attemptCount ?? 0);
    const maxAttempts = Number(task.maxAttempts ?? 2);
    if (retryable && attempts < maxAttempts && jobAfter?.status === 'RETRY_WAIT') {
      await withRunLease(lease, async (tx) => {
        await tx.orchestrationTask.update({ where: { id: task.id }, data: { status: 'queued', error: message, startedAt: null, finishedAt: null } });
        await recordCooDecisionInTx(tx, workspaceId, runId, {
          kind: 'retry',
          taskIds: [String(task.id)],
          reason: 'retryable task failure scheduled within attempt budget',
          evidence: { attempts, maxAttempts, jobStatus: jobAfter?.status ?? null, errorClass: message.slice(0, 200) },
          decidedAt: now().toISOString(),
        });
      });
    } else {
      const finalStatus = jobAfter?.status === 'DEAD_LETTER' ? 'dead_letter' : 'failed';
      await withRunLease(lease, async (tx) => {
        await tx.orchestrationTask.update({ where: { id: task.id }, data: { status: finalStatus, error: message, finishedAt: now() } });
        await recordCooDecisionInTx(tx, workspaceId, runId, {
          kind: 'escalate',
          taskIds: [String(task.id)],
          reason: 'task exhausted retries or hit a non-retryable failure; escalated for manual review',
          evidence: { attempts, maxAttempts, jobStatus: jobAfter?.status ?? null, errorClass: message.slice(0, 200), finalStatus },
          decidedAt: now().toISOString(),
        });
        await writeAuditEvent({ workspaceId, runId: null, type: 'orchestration_task_failed', actor: null, data: { jobId, taskId: task.id, department: task.departmentKey, error: message }, tx });
      });
    }
  }
}

export async function runOrchestration(workspaceId: string, runId: string): Promise<any> {
  const driverSpan = newSpan();
  const driverStarted = Date.now();
  const owner = randomUUID();
  trace('orchestration.driver.start', { span: driverSpan, workspaceId, runId, owner });
  if (stopGateActive()) {
    const stoppedRun = await getRun(workspaceId, runId);
    trace('orchestration.driver.stopped', { span: driverSpan, workspaceId, runId });
    return stoppedRun;
  }
  await ensureDepartments(workspaceId);
  await ensureCompanyAgents(workspaceId);

  const lease = await claimOrchestrationLease(workspaceId, runId, owner);
  if (!lease) {
    const run = await getRun(workspaceId, runId);
    trace('orchestration.driver.no_lease', { span: driverSpan, workspaceId, runId, status: run?.status ?? null, durationMs: Date.now() - driverStarted });
    if (!run) throw new Error('RUN_NOT_FOUND');
    return run;
  }
  trace('orchestration.driver.lease_claimed', { span: driverSpan, workspaceId, runId, epoch: lease.epoch, owner, claimDurationMs: Date.now() - driverStarted });

  let heartbeats = 0;
  const heartbeat = setInterval(() => {
    heartbeats += 1;
    trace('orchestration.driver.heartbeat', { span: driverSpan, runId, count: heartbeats, epoch: lease.epoch });
    void heartbeatOrchestrationLease(lease).catch(() => undefined);
  }, 10_000);
  heartbeat.unref();
  try {
    const result = await driveOrchestration(lease);
    trace('orchestration.driver.end', { span: driverSpan, workspaceId, runId, status: result?.status ?? null, durationMs: Date.now() - driverStarted, heartbeats, epoch: lease.epoch });
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    trace('orchestration.driver.error', { span: driverSpan, workspaceId, runId, error: message.slice(0, 200), durationMs: Date.now() - driverStarted, heartbeats, epoch: lease.epoch });
    if (!(error instanceof Error) || !['ORCHESTRATION_LEASE_LOST', 'ORCHESTRATION_JOB_LEASE_LOST'].includes(error.message)) throw error;
    return getRun(workspaceId, runId);
  } finally {
    clearInterval(heartbeat);
    await releaseOrchestrationLease(lease);
    trace('orchestration.driver.lease_released', { span: driverSpan, workspaceId, runId, epoch: lease.epoch, durationMs: Date.now() - driverStarted });
  }
}

async function driveOrchestration(lease: OrchestrationLease): Promise<any> {
  const { workspaceId, runId, owner: workerId } = lease;
  const driveSpan = newSpan();
  const driveStarted = Date.now();
  let guard = 0;
  trace('orchestration.drive.start', { span: driveSpan, workspaceId, runId, workerId, epoch: lease.epoch });
  while (guard < 10000) {
    guard += 1;
    trace('orchestration.drive.iteration', { span: driveSpan, runId, workerId, iteration: guard, elapsedMs: Date.now() - driveStarted, epoch: lease.epoch });
    if (await withRunLease(lease, (tx) => isKillSwitchActive(workspaceId, tx))) {
      return cancelOrchestrationRun(workspaceId, runId, 'KILL_SWITCH_ACTIVE', lease);
    }
    // Re-check on every iteration: a STOP raised mid-run blocks all further
    // task creation/dispatch, while lease heartbeat and cleanup continue.
    if (stopGateActive()) {
      return cancelOrchestrationRun(workspaceId, runId, 'STOP_ACTIVE', lease);
    }
    const run: any = await getRun(workspaceId, runId);
    if (!run) throw new Error('RUN_NOT_FOUND');
    if (run.status === 'succeeded' || run.status === 'failed' || run.status === 'cancelled') return run;
    if (run.status === 'queued') {
      trace('orchestration.state.transition', { span: driveSpan, runId, workerId, from: 'queued', to: 'running', iteration: guard });
      await withRunLease(lease, (tx) => tx.orchestrationRun.update({ where: { id: runId }, data: { status: 'running', startedAt: now(), currentStage: 'executing' } }));
    }

    const tasks: any[] = await withRunLease(lease, (tx) => tx.orchestrationTask.findMany({ where: { workspaceId, runId }, orderBy: { priority: 'desc' } }));
    // Synchronize from job runtime.
    const succeededIds = new Set(tasks.filter((task) => task.status === 'succeeded').map((task) => task.id));
    await recoverExpiredJobs(workspaceId);
    for (const task of tasks) {
      if (!task.jobId) continue;
      const job: any = await getJob(String(task.jobId), workspaceId);
      if (!job) continue;
      if (job.status === 'SUCCEEDED' && task.status !== 'succeeded') {
        await withRunLease(lease, (tx) => tx.orchestrationTask.update({ where: { id: task.id }, data: { status: 'succeeded', finishedAt: now(), actualUnits: Number(task.estimatedUnits ?? 1) } }));
        task.status = 'succeeded';
      } else if ((job.status === 'FAILED' || job.status === 'DEAD_LETTER') && task.status !== 'failed' && task.status !== 'dead_letter') {
        await withRunLease(lease, (tx) => tx.orchestrationTask.update({ where: { id: task.id }, data: { status: job.status === 'DEAD_LETTER' ? 'dead_letter' : 'failed', error: job.lastError ?? null, finishedAt: now() } }));
        task.status = job.status === 'DEAD_LETTER' ? 'dead_letter' : 'failed';
      } else if (job.status === 'CANCELLED' && task.status !== 'cancelled') {
        await withRunLease(lease, (tx) => tx.orchestrationTask.update({ where: { id: task.id }, data: { status: 'cancelled', finishedAt: now(), error: 'RUN_CANCELLED' } }));
        task.status = 'cancelled';
      } else if (job.status === 'WAITING_FOR_APPROVAL' && task.status !== 'waiting_for_approval') {
        await withRunLease(lease, (tx) => tx.orchestrationTask.update({ where: { id: task.id }, data: { status: 'waiting_for_approval' } }));
        task.status = 'waiting_for_approval';
      } else if ((job.status === 'QUEUED' || job.status === 'RETRY_WAIT' || job.status === 'RUNNING') && (task.status === 'running' || task.status === 'waiting_for_approval')) {
        if (job.status === 'QUEUED' || job.status === 'RETRY_WAIT') {
          await withRunLease(lease, (tx) => tx.orchestrationTask.update({ where: { id: task.id }, data: { status: 'queued', startedAt: null } }));
          task.status = 'queued';
        }
      }
    }
    if (tasks.length > 0 && tasks.every((task) => task.status === 'succeeded')) {
      trace('orchestration.state.transition', { span: driveSpan, runId, workerId, from: run.status, to: 'succeeded', iteration: guard });
      const validation = validateCeoSynthesis(run, tasks);
      await withRunLease(lease, async (tx) => {
        if (validation.status !== 'valid') throw new Error('CEO_SYNTHESIS_VALIDATION_FAILED');
        await persistCeoSynthesisInTx(tx, workspaceId, validation);
        await tx.orchestrationRun.update({ where: { id: runId }, data: { status: 'succeeded', result: { tasks: tasks.map((task) => ({ id: task.id, output: task.output })), ceoValidation: validation }, finishedAt: now(), currentStage: 'completed' } });
        await writeAuditEvent({ workspaceId, runId: null, type: 'orchestration_succeeded', actor: null, data: { taskCount: tasks.length, ceoValidation: validation.status } , tx });
      });
      return getRun(workspaceId, runId);
    }
    if (tasks.some((task) => task.status === 'failed' || task.status === 'dead_letter')) {
      const first = tasks.find((task) => task.status === 'failed' || task.status === 'dead_letter');
      trace('orchestration.state.transition', { span: driveSpan, runId, workerId, from: run.status, to: 'failed', iteration: guard, error: first?.error ? String(first.error).slice(0, 200) : null });
      await withRunLease(lease, (tx) => tx.orchestrationRun.update({ where: { id: runId }, data: { status: 'failed', error: first?.error ?? 'TASK_FAILED', finishedAt: now(), currentStage: first?.departmentKey ?? 'failed' } }));
      return getRun(workspaceId, runId);
    }
    if (tasks.some((task) => task.status === 'waiting_for_approval')) {
      trace('orchestration.state.transition', { span: driveSpan, runId, workerId, from: run.status, to: 'waiting_for_approval', iteration: guard });
      await withRunLease(lease, (tx) => tx.orchestrationRun.update({ where: { id: runId }, data: { status: 'waiting_for_approval', currentStage: tasks.find((task) => task.status === 'waiting_for_approval')?.departmentKey } }));
      return getRun(workspaceId, runId);
    }
    if (tasks.some((task) => task.status === 'cancelled')) {
      trace('orchestration.state.transition', { span: driveSpan, runId, workerId, from: run.status, to: 'cancelled', iteration: guard });
      await withRunLease(lease, (tx) => tx.orchestrationRun.update({ where: { id: runId }, data: { status: 'cancelled', finishedAt: now(), currentStage: 'cancelled' } }));
      return getRun(workspaceId, runId);
    }

    const readyTasks = tasks.filter((task) => task.status === 'queued' && (task.dependsOn ?? []).every((dep: string) => succeededIds.has(dep)))
      .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));

    trace('orchestration.drive.tasks', { span: driveSpan, runId, workerId, iteration: guard, taskCount: tasks.length, statuses: tasks.map((task: any) => ({ id: task.id, status: task.status, jobId: task.jobId ? String(task.jobId) : null })), readyTasks: readyTasks.length });

    if (readyTasks.length === 0) {
      const pending = tasks.filter((task) => task.status === 'queued' || task.status === 'running');
      trace('orchestration.drive.bounded_wait', { span: driveSpan, runId, workerId, iteration: guard, pending: pending.length, elapsedMs: Date.now() - driveStarted });
      if (pending.length === 0) break;
      // Wait for any retry backoff or other process; bounded wait.
      await new Promise((resolve) => setTimeout(resolve, 100));
      continue;
    }

    // Reserve budget atomically before any job creation.
    const dispatchedTaskIds: string[] = [];
    let batchStarted = 0;
    for (const task of readyTasks) {
      if (!task.jobId) {
        const prepared = await withRunLease(lease, async (tx) => {
          const estimated = Number(task.estimatedUnits ?? 1);
          if (!(await reserveBudget(tx, workspaceId, runId, estimated))) {
            await tx.orchestrationTask.update({ where: { id: task.id }, data: { status: 'failed', error: 'BUDGET_EXCEEDED', finishedAt: now() } });
            return false;
          }
          await ensureTaskJob(tx, workspaceId, runId, task);
          return true;
        });
        if (!prepared) continue;
      }
      dispatchedTaskIds.push(String(task.id));
      batchStarted += 1;
      if (batchStarted >= Number(run.maxConcurrency ?? 2)) break;
    }
    if (dispatchedTaskIds.length > 0) {
      await withRunLease(lease, (tx) => recordCooDecisionInTx(tx, workspaceId, runId, {
        kind: 'route',
        taskIds: dispatchedTaskIds,
        reason: 'dependency-aware dispatch within concurrency and budget limits',
        evidence: { dispatched: dispatchedTaskIds.length, ready: readyTasks.length, maxConcurrency: Number(run.maxConcurrency ?? 2), spentUnits: Number(run.spentUnits ?? 0) },
        decidedAt: now().toISOString(),
      }));
    }

    const refreshedTasks: any[] = await withRunLease(lease, (tx) => tx.orchestrationTask.findMany({ where: { workspaceId, runId }, orderBy: { priority: 'desc' } }));
    const prepared = refreshedTasks.filter((task) => task.status === 'queued' && (task.dependsOn ?? []).every((dep: string) => succeededIds.has(dep)) && task.jobId).slice(0, Number(run.maxConcurrency ?? 2));
    if (prepared.length === 0) continue;

    let claimed = false;
    for (const task of prepared) {
      const claimedJob: any = await withRunLease(lease, (tx) => claimJobById(String(task.jobId), workerId, { leaseTtlMs: 30000, now: now(), workspaceId }, tx));
      if (!claimedJob || claimedJob.status !== 'RUNNING' || claimedJob.leaseOwner !== workerId) continue;
      claimed = true;
      await processOrchestrationJob(workspaceId, runId, String(task.jobId), lease, String(claimedJob.leaseId));
    }
    if (!claimed) await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return getRun(workspaceId, runId);
}

export async function cancelOrchestrationRun(workspaceId: string, runId: string, reason = 'MANUAL_CANCEL', lease?: OrchestrationLease): Promise<any> {
  return withWorkspaceTransaction(workspaceId, async (tx) => {
    if (lease) await assertOrchestrationLease(lease, tx);
    const changed = await tx.orchestrationRun.updateMany({
      where: { id: runId, workspaceId, status: { notIn: ['succeeded', 'failed', 'cancelled'] } },
      data: { status: 'cancelled', error: reason, finishedAt: now(), currentStage: 'cancelled', leaseOwner: null, leaseToken: null, leaseExpiresAt: null },
    });
    const run = await tx.orchestrationRun.findUnique({ where: { id: runId }, include: { tasks: true }, omit: { leaseToken: true } });
    if (!run) throw new Error('RUN_NOT_FOUND');
    if (changed.count === 0) return run;
    const tasks = run.tasks;
    const cancelErrors: { jobId: string; error: string }[] = [];
    for (const task of tasks) {
      if (!task.jobId) continue;
      const job = await cancelJob(String(task.jobId), { reason: String(reason), workspaceId }, tx);
      if (job && !['CANCELLED', 'SUCCEEDED', 'FAILED', 'DEAD_LETTER'].includes(job.status)) {
        cancelErrors.push({ jobId: task.jobId, error: 'JOB_NOT_CANCELLED' });
      }
    }
    await tx.orchestrationTask.updateMany({ where: { workspaceId, runId, status: { in: ['queued', 'running', 'waiting_for_approval'] } }, data: { status: 'cancelled', finishedAt: now(), error: reason } });
    await writeAuditEvent({ workspaceId, runId: null, type: 'orchestration_cancel_requested', actor: null, data: { reason, requestedJobs: tasks.map((t: any) => t.jobId).filter(Boolean) } , tx });
    await writeAuditEvent({ workspaceId, runId: null, type: cancelErrors.length ? 'orchestration_cancel_failed' : 'orchestration_cancel_succeeded', actor: null, data: { reason, cancelErrors } , tx });
    return tx.orchestrationRun.findUnique({ where: { id: runId }, include: { tasks: true }, omit: { leaseToken: true } });
  });
}

export async function decideOrchestrationTaskApproval(workspaceId: string, runId: string, taskId: string, approved: boolean, actor?: string | null, reason?: string | null): Promise<any> {
  const span = newSpan();
  trace('approval.transition.start', { span, workspaceId, runId, taskId, decision: approved ? 'approved' : 'rejected' });
  await ensureDepartments(workspaceId);
  const killActive = await withWorkspaceTransaction(workspaceId, (tx) => isKillSwitchActive(workspaceId, tx));
  if (killActive) throw Object.assign(new Error('KILL_SWITCH_ACTIVE'), { statusCode: 409 });
  if (stopGateActive()) throw Object.assign(new Error('STOP_ACTIVE'), { statusCode: 409 });
  return withWorkspaceTransaction(workspaceId, async (tx) => {
    const task = await tx.orchestrationTask.findUnique({ where: { id: taskId } });
    if (!task || task.runId !== runId) throw Object.assign(new Error('TASK_NOT_FOUND'), { statusCode: 404 });
    if (!task.approvalId) throw Object.assign(new Error('APPROVAL_NOT_FOUND'), { statusCode: 404 });
    const decision = await tx.approval.updateMany({ where: { id: task.approvalId, status: 'pending' }, data: { status: approved ? 'approved' : 'rejected', decidedBy: actor ?? null, decidedAt: now(), reason: reason ?? null } });
    if (decision.count !== 1) throw Object.assign(new Error('APPROVAL_NOT_PENDING'), { statusCode: 409 });
    trace('approval.transition.decided', { span, workspaceId, runId, taskId, fromTaskStatus: task.status, toTaskStatus: approved ? 'queued' : 'failed', approval: approved ? 'approved' : 'rejected' });
    await tx.orchestrationTask.update({ where: { id: taskId }, data: { status: approved ? 'queued' : 'failed', error: approved ? null : (reason ?? 'APPROVAL_REJECTED'), finishedAt: approved ? null : now() } });
    if (task.jobId) {
      if (approved) {
        try {
          await tx.job.update({ where: { id: String(task.jobId) }, data: { status: 'QUEUED', runAt: now(), finishedAt: null, lastError: null } });
        } catch {}
      } else {
        try {
          await tx.job.update({ where: { id: String(task.jobId) }, data: { status: 'FAILED', finishedAt: now(), lastError: reason ?? 'APPROVAL_REJECTED' } });
        } catch {}
      }
    }
    await writeAuditEvent({ workspaceId, runId: null, type: 'orchestration_approval_decided', actor: actor ?? null, data: { taskId, approved, reason } , tx });
    const result = await tx.orchestrationRun.findUnique({ where: { id: runId }, include: { tasks: true }, omit: { leaseToken: true } });
    trace('approval.transition.end', { span, workspaceId, runId, taskId, runStatus: result?.status ?? null, ok: true });
    return result;
  });
}

export async function getOrchestrationRun(workspaceId: string, runId: string): Promise<any> {
  return withWorkspaceTransaction(workspaceId, (tx) => tx.orchestrationRun.findUnique({ where: { id: runId }, include: { tasks: true }, omit: { leaseToken: true } }));
}

export async function listOrchestrationRuns(workspaceId: string): Promise<any[]> {
  return withWorkspaceTransaction(workspaceId, (tx) => tx.orchestrationRun.findMany({ where: { workspaceId }, orderBy: { createdAt: 'desc' }, include: { tasks: true }, omit: { leaseToken: true } }));
}

export const orchestrate = createOrchestrationRun;
export const createOrchestration = createOrchestrationRun;
export const startOrchestration = createOrchestrationRun;
export const processOrchestrationRun = runOrchestration;
export const runOrchestrationRun = runOrchestration;
export const getOrchestration = getOrchestrationRun;
export const listOrchestrations = listOrchestrationRuns;
export const decideTaskApproval = decideOrchestrationTaskApproval;
export { getCompanyAgentRecord } from './company-agents.js';

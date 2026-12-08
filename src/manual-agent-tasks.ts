import { withWorkspaceTransaction } from '../lib/db.js';
import { writeAuditEvent } from '../lib/audit.js';
import { isKillSwitchActive } from '../lib/security.js';
import { REPORT_AGENTS } from './agent-registry.js';
import type { Prisma } from './generated/prisma/index.js';
import { markDeterministicOutput, runAgentTask } from './ai/agent-runtime.js';
import { DEPARTMENT_ALLOWED_ACTIONS, departmentProduces } from './orchestration.js';
import { phaseHAgentContext } from './phase-h-agent-context.js';
import { phaseIAgentContext } from './phase-i-agent-context.js';
import { readAffiliateMonitoring, readFinancialReport } from './report-agents.js';
import { assertStopClear } from './stop-gate.js';

export function manualAgentAction(role: string): string | null {
  const key = role.toLowerCase();
  if (Object.hasOwn(REPORT_AGENTS, key)) return 'report';
  if (key === 'coo') return 'route';
  if (!Object.hasOwn(DEPARTMENT_ALLOWED_ACTIONS, key)) return null;
  return DEPARTMENT_ALLOWED_ACTIONS[key].values().next().value ?? null;
}

function taskError(code: string, statusCode = 409) {
  return Object.assign(new Error(code), { statusCode });
}

export async function executeManualAgentTask(workspaceId: string, taskId: string, actor: string) {
  const claim = await withWorkspaceTransaction(workspaceId, async (tx) => {
    const task = await tx.agentTask.findFirst({ where: { id: taskId, workspaceId } });
    if (!task) throw taskError('NOT_FOUND', 404);
    if (await isKillSwitchActive(workspaceId, tx)) throw taskError('KILL_SWITCH_ACTIVE');
    if (task.status === 'succeeded') return { task, execution: null };
    if (!task.agentId) throw taskError('AGENT_REQUIRED');
    assertStopClear('manual_agent_task');
    const agent = await tx.agentDefinition.findFirst({
      where: { id: task.agentId, workspaceId, enabled: true },
      select: { role: true },
    });
    if (!agent) throw taskError('AGENT_NOT_ENABLED');
    const role = agent.role.toLowerCase();
    const action = manualAgentAction(role);
    if (!action) throw taskError('AGENT_ROLE_UNSUPPORTED', 422);
    if (task.dependsOn && !await tx.agentTask.findFirst({
      where: { id: task.dependsOn, workspaceId, status: 'succeeded' }, select: { id: true },
    })) throw taskError('AGENT_DEPENDENCY_PENDING');
    const startedAt = new Date();
    const claimed = await tx.agentTask.updateMany({
      where: {
        id: task.id, workspaceId,
        OR: [
          { status: { in: ['queued', 'failed'] } },
          { status: 'running', startedAt: { lt: new Date(startedAt.getTime() - 120_000) } },
        ],
      },
      data: { status: 'running', startedAt, finishedAt: null, error: null },
    });
    if (claimed.count !== 1) throw taskError('AGENT_TASK_NOT_RUNNABLE');
    const orchestration = await tx.orchestrationRun.findUnique({
      where: { workspaceId_idempotencyKey: { workspaceId, idempotencyKey: `agent-task:${taskId}` } },
      select: { id: true },
    });
    if (orchestration) throw taskError('AGENT_TASK_ALREADY_ORCHESTRATED');

    return { task, execution: { role, action, startedAt } };
  });
  if (!claim.execution) return claim.task;
  const { task } = claim;
  const { role, action, startedAt } = claim.execution;
  const input = task.input;
  const briefing = typeof input === 'string' ? input : input && typeof input === 'object' && !Array.isArray(input)
    ? input.goal ?? input.q : null;
  const goal = ((typeof briefing === 'string' && briefing.trim()) || task.name).slice(0, 4000);

  let output: Prisma.InputJsonValue;
  try {
    assertStopClear('manual_agent_task');
    if (action === 'report') {
      output = await withWorkspaceTransaction(workspaceId, async (tx) => ({
        ...await (role === 'finance' ? readFinancialReport(tx, workspaceId) : readAffiliateMonitoring(tx, workspaceId)),
        _meta: { source: 'workspace_data' },
      }));
    } else if (role === 'coo') {
      output = markDeterministicOutput(departmentProduces(role, action, goal), 'mode_off');
    } else {
      output = await runAgentTask({
        workspaceId, agentId: task.agentId ?? undefined, departmentKey: role, action, goal, timeoutMs: 30_000,
        deterministic: async () => {
          const [production, operations] = await Promise.all([
            phaseHAgentContext(workspaceId, role).catch(() => ({})),
            phaseIAgentContext(workspaceId, role).catch(() => ({})),
          ]);
          return { ...departmentProduces(role, action, goal), ...production, ...operations };
        },
      });
    }
  } catch (error) {
    const code = error instanceof Error && 'code' in error && typeof error.code === 'string'
      && /^[A-Z0-9_]{1,64}$/.test(error.code) ? error.code : 'AGENT_EXECUTION_FAILED';
    return finish('failed', undefined, code);
  }
  return finish('succeeded', output, null);

  function finish(status: 'succeeded' | 'failed', result: Prisma.InputJsonValue | undefined, error: string | null) {
    return withWorkspaceTransaction(workspaceId, async (tx) => {
      const updated = await tx.agentTask.updateMany({
        where: { id: taskId, workspaceId, status: 'running', startedAt },
        data: { status, ...(result === undefined ? {} : { output: result }), error, finishedAt: new Date() },
      });
      if (updated.count !== 1) throw taskError('AGENT_TASK_CLAIM_LOST');
      await writeAuditEvent({
        workspaceId, actor, userId: actor, type: 'manual_agent_task_finished',
        data: { taskId, role, action, status, error }, tx,
      });
      return tx.agentTask.findFirst({ where: { id: taskId, workspaceId } });
    });
  }
}

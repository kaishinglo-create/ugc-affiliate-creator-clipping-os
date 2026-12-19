import { z } from 'zod';
import { withWorkspaceTransaction } from '../../lib/db.js';
import { writeAuditEvent } from '../../lib/audit.js';
import { AGENT_KEYS } from './agents.js';
import { AIConfigurationError, AIGatewayError, AIUsageLimitError, AIValidationError } from './errors.js';
import { resolveAgentModel } from './models.js';
import { OllamaCloudProvider, OpenCodeZenProvider, OpenCodeRuntimeProvider, OpenCodeGoProvider, DirectPaidProvider, type AIProvider, type AIUsage } from './provider.js';
import { assertFreeModel, resolveFreeAgentModel } from './free-models.js';
import { stopGateActive } from '../stop-gate.js';

export type AgentAIMode = 'auto' | 'off' | 'required';

const DEFAULT_DAILY_REQUEST_LIMIT = 100;
const AUDIT_TYPE = 'ai_request';

/** `auto`: use AI when configured, mark deterministic output otherwise. `required`: fail instead of falling back. */
export function agentMode(env: NodeJS.ProcessEnv = process.env): AgentAIMode {
  const raw = String(env.AGENT_AI_MODE ?? 'auto').trim().toLowerCase();
  return raw === 'off' || raw === 'required' ? raw : 'auto';
}

/** Per-workspace daily cap, shared default with the existing Ollama chat budget. 0 disables AI. */
export function dailyRequestLimit(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.AI_MAX_DAILY_REQUESTS_PER_WORKSPACE ?? env.OLLAMA_MAX_DAILY_REQUESTS_PER_WORKSPACE;
  if (raw === undefined || String(raw).trim() === '') return DEFAULT_DAILY_REQUEST_LIMIT;
  const value = String(raw).trim();
  if (!/^\d+$/.test(value)) return 0;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 0;
}

export function defaultProvider(override?: string): AIProvider {
  const selected = override ?? String(process.env.AGENT_AI_PROVIDER ?? 'opencode-runtime').trim();
  if (selected === 'opencode-runtime') return new OpenCodeRuntimeProvider();
  if (selected === 'opencode-go') return new OpenCodeGoProvider();
  if (selected === 'opencode-zen') return new OpenCodeZenProvider();
  if (selected === 'openai' || selected === 'anthropic') return new DirectPaidProvider(selected);
  if (selected === 'ollama-cloud') return new OllamaCloudProvider();
  throw new AIConfigurationError('AI_PROVIDER_NOT_SUPPORTED');
}

export function isAIConfigured(provider: AIProvider = defaultProvider()): boolean {
  return provider.configured && dailyRequestLimit() > 0;
}

function startOfUtcDay(): Date {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  return start;
}

async function countTodayRequests(workspaceId: string): Promise<number> {
  return withWorkspaceTransaction(workspaceId, (tx) =>
    tx.auditEvent.count({ where: { workspaceId, type: AUDIT_TYPE, createdAt: { gte: startOfUtcDay() } } }),
  );
}

/**
 * Serialize reservations across processes with a transaction-scoped PostgreSQL
 * advisory lock. The audit row is the durable reservation and is never deleted:
 * even a failed provider request consumes one daily request slot.
 */
export async function reserveRequest(workspaceId: string, context: AIUsageContext, provider: string, model: string, enforceFreeModel = true): Promise<string> {
  if (stopGateActive()) throw new AIConfigurationError('AI_STOPPED', { provider });
  if (enforceFreeModel) assertFreeModel(model);
  const limit = dailyRequestLimit();
  if (limit <= 0) throw new AIConfigurationError('AI_BUDGET_DISABLED', { limit });
  const day = startOfUtcDay();
  return withWorkspaceTransaction(workspaceId, async (tx) => {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${'ai_request:' + workspaceId + ':' + day.toISOString()}, 0))`;
    const used = await tx.auditEvent.count({
      where: { workspaceId, type: AUDIT_TYPE, createdAt: { gte: day } },
    });
    if (used >= limit) throw new AIUsageLimitError('AI_BUDGET_EXCEEDED', { used, limit });
    // Optional per-agent daily ceiling, enforced under the same workspace lock.
    // Unattributed legacy/chat requests remain subject to the workspace ceiling.
    const rawAgentLimit = process.env.AI_MAX_DAILY_REQUESTS_PER_AGENT;
    if (context.agentId) {
      const agent = await tx.agentDefinition.findFirst({
        where: { id: context.agentId, workspaceId },
        select: { enabled: true, dailyRequestLimit: true, configurationVersion: true, approvedConfigurationVersion: true },
      });
      if (!agent || (!agent.enabled && !(context.diagnosticVersion !== undefined && context.action === 'agent_diagnostic' && agent.configurationVersion === context.diagnosticVersion && agent.approvedConfigurationVersion === context.diagnosticVersion))) throw new AIConfigurationError('AGENT_DISABLED');
      const raw = rawAgentLimit?.trim();
      const globalLimit = raw === undefined ? limit : /^\d+$/.test(raw) ? Number(raw) : 0;
      const ceiling = Number.isSafeInteger(globalLimit) && globalLimit >= 0 ? globalLimit : 0;
      const agentLimit = Math.min(limit, ceiling, agent.dailyRequestLimit ?? limit);
      if (agentLimit <= 0) throw new AIUsageLimitError('AI_AGENT_BUDGET_EXCEEDED', { limit: 0 });
      const agentUsed = await tx.auditEvent.count({
        where: { workspaceId, type: AUDIT_TYPE, createdAt: { gte: day },
          data: { path: ['agentId'], equals: context.agentId } },
      });
      if (agentUsed >= agentLimit) throw new AIUsageLimitError('AI_AGENT_BUDGET_EXCEEDED', { used: agentUsed, limit: agentLimit });
    }
    const row = await writeAuditEvent({
      workspaceId, type: AUDIT_TYPE, actor: null, tx,
      data: {
        agent: context.agentKey, agentId: context.agentId ?? null, diagnosticVersion: context.diagnosticVersion ?? null, department: context.departmentKey,
        action: context.action, provider, model,
        goalLength: context.goalLength, outcome: 'reserved',
      },
    });
    return row.id;
  });
}

export interface AIUsageContext {
  diagnosticVersion?: number;
  workspaceId: string;
  agentId?: string;
  agentKey: string;
  departmentKey: string;
  action: string;
  goalLength: number;
}

function parseJsonObject(content: string): { ok: true; value: unknown } | { ok: false; reason: string } {
  const trimmed = content.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    const value = JSON.parse(trimmed);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, reason: 'NOT_A_JSON_OBJECT' };
    return { ok: true, value };
  } catch {
    return { ok: false, reason: 'INVALID_JSON' };
  }
}

/**
 * Complete the durable reservation. Audit failures are never silently ignored.
 * `extra` carries route-specific audit fields (HTTP status, prompt length);
 * canonical gateway fields always win if a key collides.
 */
export async function recordRequestUsage(
  context: AIUsageContext,
  reservationId: string,
  data: {
    provider: string;
    model: string | null;
    latencyMs: number;
    outcome: 'success' | 'error' | 'invalid_output';
    errorCode: string | null;
    extra?: Record<string, unknown>;
  },
  usage: AIUsage | null,
): Promise<void> {
  await withWorkspaceTransaction(context.workspaceId, async (tx) => {
    const updated = await tx.auditEvent.updateMany({
      where: { id: reservationId, workspaceId: context.workspaceId, type: AUDIT_TYPE },
      data: { data: {
        ...(data.extra ?? {}),
        agent: context.agentKey, agentId: context.agentId ?? null, diagnosticVersion: context.diagnosticVersion ?? null, department: context.departmentKey,
        action: context.action, provider: data.provider, model: data.model,
        latencyMs: data.latencyMs, outcome: data.outcome,
        errorCode: data.errorCode, goalLength: context.goalLength,
        promptTokens: usage?.promptTokens ?? null,
        completionTokens: usage?.completionTokens ?? null,
        totalTokens: usage?.totalTokens ?? null,
      } },
    });
    if (updated.count !== 1) throw new Error('AI_AUDIT_RESERVATION_MISSING');
  });
}

export interface GenerateStructuredInput<T> {
  diagnosticVersion?: number;
  workspaceId: string;
  agentId?: string;
  agentKey: string;
  departmentKey: string;
  action: string;
  goal: string;
  systemPrompt: string;
  userPrompt: string;
  schema: z.ZodType<T>;
  model?: string;
  timeoutMs?: number;
  temperature?: number;
  provider?: AIProvider;
  providerOverride?: 'opencode-go' | 'opencode-zen';
}

export interface GeneratedStructured<T> {
  data: T;
  model: string;
  provider: string;
  usage: AIUsage;
  latencyMs: number;
}

/**
 * Single entry point for structured agent generations: configuration check,
 * per-workspace budget, provider call, JSON parsing, Zod validation and usage
 * accounting. Throws AIGatewayError subclasses; never returns a fabricated
 * answer on failure.
 */
export async function generateStructured<T>(input: GenerateStructuredInput<T>): Promise<GeneratedStructured<T>> {
  const provider = input.provider ?? defaultProvider(input.providerOverride);
  if (!provider.configured) throw new AIConfigurationError('AI_NOT_CONFIGURED', { provider: provider.name });

  const usingDefaultProvider = !input.provider;
  const approvedGo = usingDefaultProvider && provider instanceof OpenCodeGoProvider;
  const approvedDirect = usingDefaultProvider && provider instanceof DirectPaidProvider;
  const approvedPaid = approvedGo || approvedDirect;
  const resolvedModel = approvedDirect ? (provider as DirectPaidProvider).approvedModel : approvedGo ? process.env.OPENCODE_GO_MODEL?.trim() : usingDefaultProvider ? resolveFreeAgentModel(input.agentKey) : null;
  if (usingDefaultProvider && !resolvedModel) throw new AIConfigurationError('AI_MODEL_NOT_FREE', { agentKey: input.agentKey });
  const model = input.model?.trim() || resolvedModel || resolveAgentModel(input.agentKey);
  if (approvedPaid && model !== resolvedModel) throw new AIConfigurationError('AI_MODEL_NOT_APPROVED');
  if (usingDefaultProvider && !approvedPaid) assertFreeModel(model);
  const usageContext: AIUsageContext = {
    workspaceId: input.workspaceId,
    agentKey: input.agentKey,
    agentId: input.agentId,
    diagnosticVersion: input.diagnosticVersion,
    departmentKey: input.departmentKey,
    action: input.action,
    goalLength: input.goal.length,
  };

  const reservationId = await reserveRequest(input.workspaceId, usageContext, provider.name, model, usingDefaultProvider && !approvedPaid);
  const startedAt = Date.now();
  let result;
  try {
    result = await provider.chat({
      model,
      messages: [
        { role: 'system', content: input.systemPrompt },
        { role: 'user', content: input.userPrompt },
      ],
      responseFormat: 'json',
      temperature: input.temperature,
      timeoutMs: input.timeoutMs,
    });
  } catch (error) {
    const code = error instanceof AIGatewayError ? error.code : 'AI_UPSTREAM_ERROR';
    await recordRequestUsage(usageContext, reservationId, { provider: provider.name, model, latencyMs: Date.now() - startedAt, outcome: 'error', errorCode: code }, null);
    throw error;
  }

  const latencyMs = Date.now() - startedAt;
  const parsed = parseJsonObject(result.content);
  if (!parsed.ok) {
    const error = new AIValidationError({ reason: parsed.reason });
    await recordRequestUsage(usageContext, reservationId, { provider: provider.name, model: result.model, latencyMs, outcome: 'invalid_output', errorCode: error.code }, result.usage);
    throw error;
  }

  const validated = input.schema.safeParse(parsed.value);
  if (!validated.success) {
    const error = new AIValidationError({
      issues: validated.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    });
    await recordRequestUsage(usageContext, reservationId, { provider: provider.name, model: result.model, latencyMs, outcome: 'invalid_output', errorCode: error.code }, result.usage);
    throw error;
  }

  await recordRequestUsage(usageContext, reservationId, { provider: provider.name, model: result.model, latencyMs, outcome: 'success', errorCode: null }, result.usage);
  return { data: validated.data as T, model: result.model, provider: provider.name, usage: result.usage, latencyMs };
}

export interface AIStatus {
  provider: string;
  configured: boolean;
  mode: AgentAIMode;
  budget: { limit: number; used: number; remaining: number; window: 'utc_day' };
  agents: { agentKey: string; departmentKey: string; model: string }[];
}

export async function getAIStatus(workspaceId: string): Promise<AIStatus & { error?: string }> {
  const limit = dailyRequestLimit();
  const mode = agentMode();
  let provider: AIProvider | null = null;
  let providerName = String(process.env.AGENT_AI_PROVIDER ?? 'opencode-runtime').trim() || 'opencode-runtime';
  let error: string | undefined;
  try {
    provider = defaultProvider();
    providerName = provider.name;
  } catch (e: any) {
    // Fail closed: invalid/misconfigured provider never enables AI and never throws 500 from status.
    error = typeof e?.message === 'string' && e.message ? e.message : 'AI_PROVIDER_INVALID';
    provider = null;
  }
  let used = 0;
  try {
    used = await countTodayRequests(workspaceId);
  } catch {
    // Budget/count lookup failure must not turn a status endpoint into 500.
    used = 0;
    error = error ?? 'AI_STATUS_DEGRADED';
  }
  const configured = provider !== null && provider.configured && limit > 0 && mode !== 'off';
  return {
    provider: providerName,
    configured,
    mode,
    ...(error ? { error } : {}),
    budget: { limit, used, remaining: Math.max(0, limit - used), window: 'utc_day' },
    agents: AGENT_KEYS.map((key) => ({
      agentKey: key,
      departmentKey: key,
      model: provider instanceof DirectPaidProvider
        ? (provider.approvedModel || 'NOT_CONFIGURED')
        : provider instanceof OpenCodeGoProvider
          ? (process.env.OPENCODE_GO_MODEL?.trim() || 'NOT_CONFIGURED')
          : (resolveFreeAgentModel(key) ?? 'NOT_FREE_CONFIGURED'),
    })),
  };
}

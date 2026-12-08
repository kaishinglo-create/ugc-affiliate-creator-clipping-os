import { AIConfigurationError, AIUpstreamError } from './errors.js';
import { assertFreeModel, isFreeModel } from './free-models.js';
import { assertStopClear } from '../stop-gate.js';

export type AITaskRole = 'system' | 'user' | 'assistant';

export interface AIMessage {
  role: AITaskRole;
  content: string;
}

export interface AIRequest {
  model: string;
  messages: AIMessage[];
  temperature?: number;
  responseFormat?: 'json' | 'text';
  timeoutMs?: number;
}

export interface AIUsage {
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
}

export interface AIResult {
  model: string;
  content: string;
  usage: AIUsage;
}

/** Provider-independent contract. A provider either answers or throws an AIGatewayError. */
export interface AIProvider {
  readonly name: string;
  readonly configured: boolean;
  chat(request: AIRequest): Promise<AIResult>;
}

export const OLLAMA_DEFAULT_BASE_URL = 'https://ollama.com';
const DEFAULT_TIMEOUT_MS = 30000;

export interface OllamaProviderOptions {
  apiKey?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  /** Default true: no generation until an explicitly enabled, allowlisted free mode exists. */
  freeOnly?: boolean;
}

/** Explicit operator opt-in for a technically enforced free operating mode. */
export function freeModeEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return String(env.OLLAMA_FREE_MODE_ENABLED ?? '').trim() === '1';
}

/** Ollama Cloud (`/api/chat`, non-streaming). Reads OLLAMA_API_KEY server-side only. */
export class OllamaCloudProvider implements AIProvider {
  readonly name = 'ollama-cloud';
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly freeOnly: boolean;

  constructor(options: OllamaProviderOptions = {}) {
    this.apiKey = String(options.apiKey ?? process.env.OLLAMA_API_KEY ?? '').trim();
    this.baseUrl = String(options.baseUrl ?? process.env.OLLAMA_BASE_URL ?? OLLAMA_DEFAULT_BASE_URL).replace(/\/+$/, '');
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.freeOnly = options.freeOnly !== false;
  }

  get configured(): boolean {
    // Without an explicit, operator-verified free mode the paid cloud endpoint
    // is never considered configured; the runtime degrades deterministically.
    return this.apiKey.length > 0 && (!this.freeOnly || freeModeEnabled());
  }

  async chat(request: AIRequest): Promise<AIResult> {
    if (!this.configured) throw new AIConfigurationError('AI_NOT_CONFIGURED', { provider: this.name });
    if (this.freeOnly) assertFreeModel(request.model);
    assertStopClear('provider_call');

    const timeoutMs = request.timeoutMs && request.timeoutMs > 0 ? Math.min(request.timeoutMs, 120000) : DEFAULT_TIMEOUT_MS;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      // Second STOP check immediately before the network side effect.
      assertStopClear('provider_request');
      const response = await this.fetchImpl(`${this.baseUrl}/api/chat`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: request.model,
          messages: request.messages.map((message) => ({ role: message.role, content: message.content })),
          stream: false,
          ...(request.responseFormat === 'json' ? { format: 'json' } : {}),
          ...(request.temperature !== undefined ? { options: { temperature: request.temperature } } : {}),
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        await response.text().catch(() => undefined);
        throw new AIUpstreamError(`AI_UPSTREAM_ERROR:${response.status}`, {
          httpStatus: response.status,
          retryable: response.status === 429 || response.status >= 500,
        });
      }

      let data: any;
      try {
        data = await response.json();
      } catch {
        throw new AIUpstreamError('AI_UPSTREAM_ERROR:INVALID_RESPONSE', { httpStatus: response.status, retryable: true });
      }

      const content = typeof data?.message?.content === 'string' ? data.message.content : '';
      if (!content.trim()) {
        throw new AIUpstreamError('AI_UPSTREAM_ERROR:EMPTY_RESPONSE', { httpStatus: response.status, retryable: true });
      }

      const promptTokens = Number.isFinite(data?.prompt_eval_count) ? Number(data.prompt_eval_count) : null;
      const completionTokens = Number.isFinite(data?.eval_count) ? Number(data.eval_count) : null;
      // Free-only also covers what the upstream says it answered with: a
      // substituted or renamed model is rejected fail-closed instead of being
      // recorded and returned as if it were the requested allowlisted model.
      const reportedModel = typeof data?.model === 'string' && data.model ? data.model : request.model;
      if (this.freeOnly && !isFreeModel(reportedModel)) {
        throw new AIConfigurationError('AI_MODEL_NOT_FREE', { model: reportedModel, provider: this.name });
      }
      return {
        model: reportedModel,
        content,
        usage: {
          promptTokens,
          completionTokens,
          totalTokens: promptTokens !== null && completionTokens !== null ? promptTokens + completionTokens : null,
        },
      };
    } catch (error) {
      if (error instanceof AIConfigurationError || error instanceof AIUpstreamError) throw error;
      if ((error as Error)?.name === 'AbortError') {
        throw new AIUpstreamError('AI_TIMEOUT', { code: 'AI_TIMEOUT', retryable: true });
      }
      throw new AIUpstreamError('AI_UPSTREAM_ERROR', { retryable: true, details: (error as Error)?.message ?? null });
    } finally {
      clearTimeout(timer);
    }
  }
}

/** Zen inference accepts only the existing OpenCode free-model allowlist. */
export class OpenCodeZenProvider implements AIProvider {
  readonly name = 'opencode-zen';
  constructor(
    private readonly apiKey = String(process.env.OPENCODE_ZEN_API_KEY ?? '').trim(),
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}
  get configured(): boolean {
    return Boolean(this.apiKey) && process.env.OPENCODE_ZEN_FREE_MODE_ENABLED === '1';
  }
  async chat(request: AIRequest): Promise<AIResult> {
    if (!this.configured) throw new AIConfigurationError('AI_NOT_CONFIGURED', { provider: this.name });
    const model = assertFreeModel(request.model);
    if (!model.startsWith('opencode/')) throw new AIConfigurationError('AI_MODEL_NOT_FREE');
    const wireModel = model.slice('opencode/'.length);
    assertStopClear('provider_request');
    const signal = AbortSignal.timeout(Math.max(1, Math.min(120000, Math.floor(request.timeoutMs || 30000))));
    try {
      const response = await this.fetchImpl('https://opencode.ai/inference/openai/v1/chat/completions', {
        method: 'POST', redirect: 'error', signal,
        headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: wireModel, messages: request.messages, stream: false,
          max_tokens: 4096, ...(request.temperature !== undefined ? { temperature: request.temperature } : {}) }),
      });
      if (!response.ok) {
        await response.body?.cancel().catch(() => undefined);
        throw new AIUpstreamError(`AI_UPSTREAM_ERROR:${response.status}`, { httpStatus: response.status, retryable: false });
      }
      const data = await response.json();
      const reported = typeof data?.model === 'string' ? data.model : '';
      if (reported !== wireModel && reported !== model) throw new AIConfigurationError('AI_MODEL_NOT_FREE');
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content !== 'string' || !content.trim()) throw new AIUpstreamError('AI_UPSTREAM_ERROR:EMPTY_RESPONSE');
      const token = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
      return { model, content, usage: { promptTokens: token(data?.usage?.prompt_tokens),
        completionTokens: token(data?.usage?.completion_tokens), totalTokens: token(data?.usage?.total_tokens) } };
    } catch (error) {
      if (error instanceof AIConfigurationError || error instanceof AIUpstreamError) throw error;
      throw new AIUpstreamError(signal.aborted ? 'AI_TIMEOUT' : 'AI_UPSTREAM_ERROR', { code: signal.aborted ? 'AI_TIMEOUT' : 'AI_UPSTREAM_ERROR', retryable: false });
    }
  }
}


/** Local OpenCode server transport. Requires an isolated, tool-restricted runtime. */
let runtimeCleanupFailed = false;

export class OpenCodeRuntimeProvider implements AIProvider {
  readonly name = 'opencode-runtime';
  constructor(private readonly fetchImpl: typeof fetch = fetch) {}
  get configured(): boolean {
    return !runtimeCleanupFailed
      && process.env.OPENCODE_RUNTIME_ENABLED === '1'
      && process.env.OPENCODE_RUNTIME_ISOLATION_VERIFIED === '1'
      && Boolean(process.env.OPENCODE_SERVER_PASSWORD?.trim())
      && /^\d{1,5}$/.test(process.env.OPENCODE_PORT ?? '4096')
      && Number(process.env.OPENCODE_PORT ?? '4096') > 0
      && Number(process.env.OPENCODE_PORT ?? '4096') <= 65535;
  }
  async chat(request: AIRequest): Promise<AIResult> {
    if (!this.configured) throw new AIConfigurationError('AI_NOT_CONFIGURED', { provider: this.name });
    const model = assertFreeModel(request.model);
    if (!model.startsWith('opencode/')) throw new AIConfigurationError('AI_MODEL_NOT_FREE');
    const base = 'http://127.0.0.1:' + (process.env.OPENCODE_PORT ?? '4096');
    const headers = { authorization: 'Basic ' + Buffer.from('opencode:' + process.env.OPENCODE_SERVER_PASSWORD).toString('base64'), 'content-type': 'application/json' };
    const signal = AbortSignal.timeout(Math.max(1, Math.min(120000, Math.floor(request.timeoutMs || 30000))));
    let session: string | undefined;
    const call = async (path: string, method: string, body?: unknown, cleanup = false) => {
      if (!cleanup) assertStopClear('provider_request');
      const response = await this.fetchImpl(base + path, { method, headers, redirect: 'error', signal: cleanup ? AbortSignal.timeout(5000) : signal, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      if (!response.ok) { await response.body?.cancel().catch(() => undefined); throw new AIUpstreamError('AI_UPSTREAM_ERROR:' + response.status); }
      if (cleanup || response.status === 204) { await response.body?.cancel().catch(() => undefined); return null; }
      return response.json();
    };
    try {
      const created = await call('/api/session', 'POST', { title: 'UGC isolated request', permissions: [{ action: '*', resource: '*', effect: 'deny' }] });
      if (typeof created?.id !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(created.id)) throw new AIUpstreamError('AI_UPSTREAM_ERROR:INVALID_SESSION');
      session = created.id;
      const result = await call('/api/session/' + session + '/message', 'POST', {
        model: { providerID: 'opencode', modelID: model.slice(9) },
        tools: { '*': false },
        parts: [{ type: 'text', text: JSON.stringify(request.messages) }],
      });
      if (result?.info?.role !== undefined && result.info.role !== 'assistant') throw new AIUpstreamError('AI_UPSTREAM_ERROR:INVALID_RESPONSE_ROLE');
      if (result?.info?.error) throw new AIUpstreamError('AI_UPSTREAM_ERROR:AGENT_FAILED');
      if (result?.info?.providerID !== 'opencode' || result?.info?.modelID !== model.slice(9)) throw new AIConfigurationError('AI_MODEL_NOT_FREE');
      if (Array.isArray(result?.parts) && result.parts.some((part: {type?: string}) => part.type === 'tool' || part.type === 'tool-call')) {
        runtimeCleanupFailed = true;
        throw new AIConfigurationError('AI_RUNTIME_UNEXPECTED_TOOL_EXECUTION');
      }
      const content = Array.isArray(result?.parts) ? result.parts.filter((part: {type?: string; text?: string}) => part.type === 'text' && typeof part.text === 'string').map((part: {text: string}) => part.text).join('\n') : '';
      if (!content.trim()) throw new AIUpstreamError('AI_UPSTREAM_ERROR:EMPTY_RESPONSE');
      if (content.length > 128_000) throw new AIUpstreamError('AI_UPSTREAM_ERROR:RESPONSE_TOO_LARGE');
      const tokens = result?.info?.tokens;
      const count = (value: unknown): number | null => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
      const promptTokens = count(tokens?.input);
      const completionTokens = count(tokens?.output);
      const totalTokens = count(tokens?.total);
      return { model, content, usage: { promptTokens, completionTokens, totalTokens } };
    } catch (error) {
      if (error instanceof AIConfigurationError || error instanceof AIUpstreamError) throw error;
      throw new AIUpstreamError(signal.aborted ? 'AI_TIMEOUT' : 'AI_UPSTREAM_ERROR');
    } finally {
      if (session) {
        await call('/api/session/' + session + '/abort', 'POST', undefined, true).catch(() => undefined);
        await call('/api/session/' + session, 'DELETE', undefined, true).catch(() => {
          runtimeCleanupFailed = true;
          console.error('[opencode-runtime] session cleanup failed; runtime disabled in this process until restart and operator investigation');
        });
      }
    }
  }
}


/** Go subscription transport; deliberately disabled until explicitly approved. */
export class OpenCodeGoProvider implements AIProvider {
  readonly name = 'opencode-go';
  constructor(private readonly apiKey = String(process.env.OPENCODE_GO_API_KEY ?? '').trim(),
    private readonly fetchImpl: typeof fetch = fetch) {}
  get configured(): boolean {
    return Boolean(this.apiKey) && process.env.OPENCODE_GO_PAID_MODE_ENABLED === '1'
      && Boolean(process.env.OPENCODE_GO_MODEL?.trim());
  }
  async chat(request: AIRequest): Promise<AIResult> {
    if (!this.configured) throw new AIConfigurationError('AI_NOT_CONFIGURED', { provider: this.name });
    const model = String(process.env.OPENCODE_GO_MODEL).trim();
    if (!/^[a-zA-Z0-9._-]{1,100}$/.test(model) || request.model !== model)
      throw new AIConfigurationError('AI_MODEL_NOT_APPROVED');
    assertStopClear('provider_request');
    const signal = AbortSignal.timeout(Math.max(1, Math.min(120000, Math.floor(request.timeoutMs || 30000))));
    try {
      const response = await this.fetchImpl('https://opencode.ai/inference/go/openai/v1/chat/completions', {
        method: 'POST', redirect: 'error', signal,
        headers: { Authorization: 'Bearer ' + this.apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, messages: request.messages, stream: false, max_tokens: 1024 }),
      });
      if (!response.ok) {
        await response.body?.cancel().catch(() => undefined);
        throw new AIUpstreamError('AI_UPSTREAM_ERROR:' + response.status, { httpStatus: response.status, retryable: false });
      }
      const data = await response.json();
      if (data?.model !== model) throw new AIConfigurationError('AI_MODEL_NOT_APPROVED');
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content !== 'string' || !content.trim() || content.length > 128000)
        throw new AIUpstreamError('AI_UPSTREAM_ERROR:INVALID_RESPONSE');
      const token = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : null;
      return { model, content, usage: { promptTokens: token(data?.usage?.prompt_tokens),
        completionTokens: token(data?.usage?.completion_tokens), totalTokens: token(data?.usage?.total_tokens) } };
    } catch (error) {
      if (error instanceof AIConfigurationError || error instanceof AIUpstreamError) throw error;
      throw new AIUpstreamError(signal.aborted ? 'AI_TIMEOUT' : 'AI_UPSTREAM_ERROR', { code: signal.aborted ? 'AI_TIMEOUT' : 'AI_UPSTREAM_ERROR', retryable: false });
    }
  }
}


/** Direct paid transports; disabled unless the operator explicitly approves a model. */
export class DirectPaidProvider implements AIProvider {
  constructor(readonly name: 'openai' | 'anthropic', private readonly fetchImpl: typeof fetch = fetch) {}
  private get prefix(): string { return this.name === 'openai' ? 'OPENAI' : 'ANTHROPIC'; }
  get approvedModel(): string { return String(process.env[this.prefix + '_AGENT_MODEL'] ?? '').trim(); }
  get configured(): boolean {
    return process.env[this.prefix + '_AGENT_PAID_MODE_ENABLED'] === '1'
      && Boolean(process.env[this.prefix + '_API_KEY']?.trim())
      && /^[a-zA-Z0-9._-]{1,100}$/.test(this.approvedModel);
  }
  async chat(request: AIRequest): Promise<AIResult> {
    if (!this.configured) throw new AIConfigurationError('AI_NOT_CONFIGURED', { provider: this.name });
    const model = this.approvedModel;
    if (request.model !== model) throw new AIConfigurationError('AI_MODEL_NOT_APPROVED');
    const key = String(process.env[this.prefix + '_API_KEY']).trim();
    const openai = this.name === 'openai';
    const signal = AbortSignal.timeout(Math.max(1, Math.min(120000, Math.floor(request.timeoutMs || 30000))));
    assertStopClear('provider_request');
    try {
      const response = await this.fetchImpl(openai ? 'https://api.openai.com/v1/chat/completions' : 'https://api.anthropic.com/v1/messages', {
        method: 'POST', redirect: 'error', signal,
        headers: openai ? { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }
          : { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' },
        body: JSON.stringify(openai
          ? { model, messages: request.messages, max_completion_tokens: 1024, stream: false }
          : { model, max_tokens: 1024, system: request.messages.filter(m => m.role === 'system').map(m => m.content).join('\n'), messages: request.messages.filter(m => m.role !== 'system') }),
      });
      if (!response.ok) {
        await response.body?.cancel().catch(() => undefined);
        throw new AIUpstreamError('AI_UPSTREAM_ERROR:' + response.status, { httpStatus: response.status, retryable: false });
      }
      const data = await response.json();
      if (data?.model !== model) throw new AIConfigurationError('AI_MODEL_NOT_APPROVED');
      const content = openai ? data?.choices?.[0]?.message?.content
        : Array.isArray(data?.content) ? data.content.filter((part: any) => part?.type === 'text').map((part: any) => part.text).join('\n') : null;
      if (typeof content !== 'string' || !content.trim() || content.length > 128000)
        throw new AIUpstreamError('AI_UPSTREAM_ERROR:INVALID_RESPONSE');
      const token = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : null;
      const promptTokens = token(openai ? data?.usage?.prompt_tokens : data?.usage?.input_tokens);
      const completionTokens = token(openai ? data?.usage?.completion_tokens : data?.usage?.output_tokens);
      return { model, content, usage: { promptTokens, completionTokens,
        totalTokens: promptTokens !== null && completionTokens !== null ? token(promptTokens + completionTokens) : null } };
    } catch (error) {
      if (error instanceof AIConfigurationError || error instanceof AIUpstreamError) throw error;
      throw new AIUpstreamError(signal.aborted ? 'AI_TIMEOUT' : 'AI_UPSTREAM_ERROR', { retryable: false });
    }
  }
}

import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { agentMode, dailyRequestLimit } from '../src/ai/gateway.js';
import { AIUpstreamError } from '../src/ai/errors.js';
import { runAgentTask } from '../src/ai/agent-runtime.js';
import { OpenCodeZenProvider, OpenCodeRuntimeProvider, DirectPaidProvider, type AIProvider } from '../src/ai/provider.js';

const root = resolve(import.meta.dirname, '..');
const workspaceIds: string[] = [];

afterEach(() => {
  vi.unstubAllEnvs();
});

afterAll(async () => {
  if (workspaceIds.length) await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  await prisma.$disconnect();
});

function sourceFiles(dir = join(root, 'src')): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'generated' || entry.name === 'node_modules') continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(path));
    else if (entry.isFile() && entry.name.endsWith('.ts')) out.push(path);
  }
  return out;
}

function fakeProvider(overrides: Partial<AIProvider> = {}): AIProvider {
  return {
    name: 'fake-free-provider',
    configured: true,
    chat: vi.fn(async () => ({
      model: 'fake-free-model',
      content: JSON.stringify({ ok: true }),
      usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 },
    })),
    ...overrides,
  } as AIProvider;
}

const deterministic = () => ({ plan: 'deterministic' });

describe('K.7 free-only operation', () => {
  it('requires explicit runtime activation, password and valid loopback port', async () => {
    const transport = vi.fn<typeof fetch>();
    const provider = new OpenCodeRuntimeProvider(transport);
    vi.stubEnv('OPENCODE_RUNTIME_ENABLED', '0');
    vi.stubEnv('OPENCODE_SERVER_PASSWORD', 'test-only');
    vi.stubEnv('OPENCODE_PORT', '4096');
    expect(provider.configured).toBe(false);
    vi.stubEnv('OPENCODE_RUNTIME_ENABLED', '1');
    vi.stubEnv('OPENCODE_RUNTIME_ISOLATION_VERIFIED', '1');
    expect(provider.configured).toBe(true);
    vi.stubEnv('OPENCODE_RUNTIME_ISOLATION_VERIFIED', '0');
    expect(provider.configured).toBe(false);
    vi.stubEnv('OPENCODE_RUNTIME_ISOLATION_VERIFIED', '1');
    await expect(provider.chat({ model: 'paid-model', messages: [] })).rejects.toMatchObject({ message: 'AI_MODEL_NOT_FREE' });
    vi.stubEnv('OPENCODE_PORT', '65536');
    expect(provider.configured).toBe(false);
    vi.stubEnv('OPENCODE_PORT', '4096');
    vi.stubEnv('OPENCODE_SERVER_PASSWORD', '');
    expect(provider.configured).toBe(false);
    expect(transport).not.toHaveBeenCalled();
  });

  it('creates a fresh runtime session and cleans it up after generation', async () => {
    vi.stubEnv('OPENCODE_RUNTIME_ENABLED', '1');
    vi.stubEnv('OPENCODE_RUNTIME_ISOLATION_VERIFIED', '1');
    vi.stubEnv('OPENCODE_SERVER_PASSWORD', 'test-only');
    vi.stubEnv('OPENCODE_PORT', '4096');
    const transport = vi.fn<typeof fetch>()
      .mockImplementationOnce(async () => Response.json({ id: 'session-test' }))
      .mockImplementationOnce(async () => Response.json({ info: { providerID: 'opencode', modelID: 'big-pickle', tokens: { input: 12, output: 5, total: 17 } }, parts: [{ type: 'text', text: '{}' }] }))
      .mockImplementation(async () => new Response(null, { status: 204 }));
    const provider = new OpenCodeRuntimeProvider(transport);
    const result = await provider.chat({ model: 'opencode/big-pickle', messages: [{ role: 'user', content: 'test' }] });
    expect(result.content).toBe('{}');
    expect(result.usage).toEqual({ promptTokens: 12, completionTokens: 5, totalTokens: 17 });
    expect(transport.mock.calls.map(([url, init]) => [url, init?.method])).toEqual([
      ['http://127.0.0.1:4096/api/session', 'POST'],
      ['http://127.0.0.1:4096/api/session/session-test/message', 'POST'],
      ['http://127.0.0.1:4096/api/session/session-test/abort', 'POST'],
      ['http://127.0.0.1:4096/api/session/session-test', 'DELETE'],
    ]);
    expect(JSON.parse(String(transport.mock.calls[1][1]?.body)).tools).toEqual({ '*': false });
  });

  it('rejects failed runtime messages and still cleans up the session', async () => {
    vi.stubEnv('OPENCODE_RUNTIME_ENABLED', '1');
    vi.stubEnv('OPENCODE_RUNTIME_ISOLATION_VERIFIED', '1');
    vi.stubEnv('OPENCODE_SERVER_PASSWORD', 'test-only');
    vi.stubEnv('OPENCODE_PORT', '4096');
    for (const info of [{ role: 'user' }, { role: 'assistant', error: { name: 'failure' } }]) {
      const transport = vi.fn<typeof fetch>()
        .mockImplementationOnce(async () => Response.json({ id: 'session-test' }))
        .mockImplementationOnce(async () => Response.json({ info: { providerID: 'opencode', modelID: 'big-pickle', ...info }, parts: [{ type: 'text', text: '{}' }] }))
        .mockImplementation(async () => new Response(null, { status: 204 }));
      const provider = new OpenCodeRuntimeProvider(transport);
      await expect(provider.chat({ model: 'opencode/big-pickle', messages: [{ role: 'user', content: 'test' }] })).rejects.toThrow(/AI_UPSTREAM_ERROR/);
      expect(transport.mock.calls.map(([,init]) => init?.method)).toEqual(['POST','POST','POST','DELETE']);
      expect(JSON.parse(String(transport.mock.calls[0][1]?.body)).permissions).toEqual([{ action: '*', resource: '*', effect: 'deny' }]);
    }
  });

  it('requires explicit Zen activation and rejects unlisted models before network access', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubEnv('OPENCODE_ZEN_FREE_MODE_ENABLED', '0');
    const provider = new OpenCodeZenProvider('test-key', fetchMock);
    const request = { model: 'opencode/big-pickle', messages: [] };
    expect(provider.configured).toBe(false);
    await expect(provider.chat(request)).rejects.toMatchObject({ code: 'AI_NOT_CONFIGURED' });
    vi.stubEnv('OPENCODE_ZEN_FREE_MODE_ENABLED', '1');
    await expect(provider.chat({ ...request, model: 'paid-model' })).rejects.toMatchObject({ message: 'AI_MODEL_NOT_FREE' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('maps Zen model IDs and records usage without accepting model substitution', async () => {
    vi.stubEnv('OPENCODE_ZEN_FREE_MODE_ENABLED', '1');
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => new Response(JSON.stringify({
      model: 'big-pickle', choices: [{ message: { content: '{}' } }],
      usage: { prompt_tokens: 3, completion_tokens: 2, total_tokens: 5 },
    })));
    const provider = new OpenCodeZenProvider('test-key', fetchMock);
    const request = { model: 'opencode/big-pickle', messages: [] };
    const result = await provider.chat(request);
    expect(result.model).toBe(request.model);
    expect(result.usage.totalTokens).toBe(5);
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body)).model).toBe('big-pickle');
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ model: 'paid-model' })));
    await expect(provider.chat(request)).rejects.toMatchObject({ message: 'AI_MODEL_NOT_FREE' });
  });

  it('restricts paid endpoints to manual chat and explicitly gated providers', () => {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    const paidSdk = /^(openai|@anthropic-ai\/sdk|@google\/generative-ai|cohere-ai|groq-sdk|replicate|mistralai|@mistralai\/mistralai)$/;
    expect(Object.keys(deps).filter((name) => paidSdk.test(name))).toEqual([]);

    const endpoints = /api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com|api\.mistral\.ai|api\.cohere\.ai|api\.groq\.com/;
    const files = sourceFiles();
    const manualChat = join(root, 'src', 'chat-providers.ts');
    expect(files.filter((file) => endpoints.test(readFileSync(file, 'utf8'))).sort()).toEqual([manualChat, join(root, 'src', 'ai', 'provider.ts')].sort());
    const manualChatCallers = files.filter((file) =>
      file !== manualChat && /\bsendProviderChat\s*\(/.test(readFileSync(file, 'utf8')),
    ).sort();
    expect(manualChatCallers).toEqual([
      join(root, 'src', 'api-integration-center', 'adapters.ts'),
      join(root, 'src', 'index.ts'),
    ].sort());
    expect(files.filter((file) => /implements\s+AIProvider/.test(readFileSync(file, 'utf8'))))
      .toEqual([join(root, 'src', 'ai', 'provider.ts')]);

    const envExample = readFileSync(join(root, '.env.example'), 'utf8');
    expect(envExample).toContain('OLLAMA_API_KEY=');
    expect(envExample).not.toMatch(/OPENAI_API_KEY|ANTHROPIC_API_KEY|GOOGLE_API_KEY|MISTRAL_API_KEY/);
  });

  it('blocks direct paid providers without explicit opt-in and exact approved model', async () => {
    for (const name of ['openai', 'anthropic'] as const) {
      const prefix = name === 'openai' ? 'OPENAI' : 'ANTHROPIC';
      const transport = vi.fn<typeof fetch>();
      const provider = new DirectPaidProvider(name, transport);
      vi.stubEnv(prefix + '_API_KEY', 'test-only');
      vi.stubEnv(prefix + '_AGENT_MODEL', 'approved-test-model');
      vi.stubEnv(prefix + '_AGENT_PAID_MODE_ENABLED', '0');
      expect(provider.configured).toBe(false);
      await expect(provider.chat({ model: 'approved-test-model', messages: [] })).rejects.toMatchObject({ code: 'AI_NOT_CONFIGURED' });
      vi.stubEnv(prefix + '_AGENT_PAID_MODE_ENABLED', '1');
      expect(provider.configured).toBe(true);
      await expect(provider.chat({ model: 'unapproved-model', messages: [] })).rejects.toMatchObject({ message: 'AI_MODEL_NOT_APPROVED' });
      expect(transport).not.toHaveBeenCalled();
    }
  });

  it('enforces the daily request cap and AI mode configuration', () => {
    expect(dailyRequestLimit({} as NodeJS.ProcessEnv)).toBe(100);
    expect(dailyRequestLimit({ AI_MAX_DAILY_REQUESTS_PER_WORKSPACE: '250' } as any)).toBe(250);
    expect(dailyRequestLimit({ OLLAMA_MAX_DAILY_REQUESTS_PER_WORKSPACE: '7' } as any)).toBe(7);
    expect(dailyRequestLimit({ AI_MAX_DAILY_REQUESTS_PER_WORKSPACE: '9', OLLAMA_MAX_DAILY_REQUESTS_PER_WORKSPACE: '7' } as any)).toBe(9);
    for (const disabled of ['0', '-1', 'abc', '1.5', '']) {
      expect(dailyRequestLimit({ AI_MAX_DAILY_REQUESTS_PER_WORKSPACE: disabled } as any)).toBe(disabled === '' ? 100 : 0);
    }

    expect(agentMode({} as NodeJS.ProcessEnv)).toBe('auto');
    expect(agentMode({ AGENT_AI_MODE: 'off' } as any)).toBe('off');
    expect(agentMode({ AGENT_AI_MODE: 'REQUIRED' } as any)).toBe('required');
    expect(agentMode({ AGENT_AI_MODE: 'invalid' } as any)).toBe('auto');
  });

  it('labels every deterministic fallback and never hides upstream failures', async () => {
    vi.stubEnv('AGENT_AI_MODE', 'off');
    vi.stubEnv('OLLAMA_API_KEY', 'test-key');
    const chat = vi.fn();
    const off = await runAgentTask({
      workspaceId: 'unused', departmentKey: 'research', action: 'plan', goal: 'goal',
      deterministic, provider: fakeProvider({ chat }),
    });
    expect(chat).not.toHaveBeenCalled();
    expect(off._meta).toMatchObject({
      source: 'deterministic_planner', provider: 'none', model: null, usage: null, fallbackReason: 'mode_off',
    });

    vi.stubEnv('AGENT_AI_MODE', 'auto');
    vi.stubEnv('OLLAMA_API_KEY', '');
    const unconfigured = await runAgentTask({
      workspaceId: 'unused', departmentKey: 'research', action: 'plan', goal: 'goal', deterministic,
    });
    expect(unconfigured._meta).toMatchObject({ source: 'deterministic_planner', fallbackReason: 'ai_unconfigured' });

    vi.stubEnv('AGENT_AI_MODE', 'required');
    await expect(runAgentTask({
      workspaceId: 'unused', departmentKey: 'research', action: 'plan', goal: 'goal', deterministic,
    })).rejects.toMatchObject({ code: 'AI_NOT_CONFIGURED' });

    vi.stubEnv('AGENT_AI_MODE', 'auto');
    vi.stubEnv('OLLAMA_API_KEY', 'test-key');
    vi.stubEnv('AI_MAX_DAILY_REQUESTS_PER_WORKSPACE', '100');
    const workspaceId = `k7-${randomUUID()}`;
    workspaceIds.push(workspaceId);
    await prisma.workspace.create({ data: { id: workspaceId, name: 'K7', slug: workspaceId } });
    const upstream = fakeProvider({
      chat: vi.fn(async () => { throw new AIUpstreamError('AI_UPSTREAM_ERROR', { httpStatus: 500, retryable: true }); }),
    });
    await expect(runAgentTask({
      workspaceId, departmentKey: 'research', action: 'plan', goal: 'goal', deterministic, provider: upstream,
    })).rejects.toBeInstanceOf(AIUpstreamError);
  });

  it('degrades explicitly on budget exhaustion without calling the provider', async () => {
    const workspaceId = `k7-${randomUUID()}`;
    workspaceIds.push(workspaceId);
    await prisma.workspace.create({ data: { id: workspaceId, name: 'K7 budget', slug: workspaceId } });
    await withWorkspaceTransaction(workspaceId, (tx: any) => tx.auditEvent.create({
      data: { workspaceId, type: 'ai_request', data: { outcome: 'reserved' } },
    }));
    vi.stubEnv('AGENT_AI_MODE', 'auto');
    vi.stubEnv('AI_MAX_DAILY_REQUESTS_PER_WORKSPACE', '1');
    const chat = vi.fn();
    const output = await runAgentTask({
      workspaceId, departmentKey: 'research', action: 'plan', goal: 'goal',
      deterministic, provider: fakeProvider({ chat }),
    });
    expect(chat).not.toHaveBeenCalled();
    expect(output._meta).toMatchObject({ source: 'deterministic_planner', fallbackReason: 'budget_exhausted' });
  });

  it('records a dated free-model allowlist without live-verification overclaims', () => {
    const evidence = JSON.parse(readFileSync(join(root, 'scripts', 'free-models.json'), 'utf8'));
    expect(evidence.provider).toBe('opencode');
    expect(evidence.evidence).toContain('input=0');
    expect(Number.isNaN(Date.parse(evidence.verifiedAt))).toBe(false);
    expect(evidence.models.length).toBeGreaterThanOrEqual(10);
    expect(new Set(evidence.models).size).toBe(evidence.models.length);
    expect(evidence.models.every((id: string) => id.startsWith('opencode/'))).toBe(true);
    expect(evidence.liveVerified).not.toBe(true);
  });
});

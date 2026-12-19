import { afterEach, describe, expect, it, vi } from 'vitest';

describe('ai status fail-closed', () => {
  const prev = { ...process.env };
  afterEach(() => {
    process.env = { ...prev };
    vi.resetModules();
  });

  it('returns disabled status (no throw) when provider config is invalid', async () => {
    process.env.AGENT_AI_PROVIDER = 'invalid-provider';
    process.env.AGENT_AI_MODE = 'auto';
    process.env.AI_MAX_DAILY_REQUESTS_PER_WORKSPACE = '0';
    const { getAIStatus } = await import('../src/ai/gateway.js');
    const status = await getAIStatus('workspace-test');
    expect(status.configured).toBe(false);
    expect(status.mode).toBe('auto');
    expect(status.provider).toBe('invalid-provider');
    expect(status.error).toBeTruthy();
    expect(status.budget.limit).toBe(0);
  });

  it('reports mode off as not configured', async () => {
    process.env.AGENT_AI_PROVIDER = 'ollama-cloud';
    process.env.AGENT_AI_MODE = 'off';
    process.env.AI_MAX_DAILY_REQUESTS_PER_WORKSPACE = '10';
    const { getAIStatus } = await import('../src/ai/gateway.js');
    const status = await getAIStatus('workspace-test');
    expect(status.configured).toBe(false);
    expect(status.mode).toBe('off');
  });
});

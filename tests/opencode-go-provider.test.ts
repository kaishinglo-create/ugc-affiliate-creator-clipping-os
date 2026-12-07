import { afterEach, describe, expect, it, vi } from 'vitest';
import { OpenCodeGoProvider } from '../src/ai/provider.js';
import { defaultProvider } from '../src/ai/gateway.js';

const request = { model: 'fixture-model', messages: [{ role: 'user' as const, content: 'Test' }] };
afterEach(() => vi.unstubAllEnvs());

describe('OpenCode Go provider', () => {
  it('requires explicit opt-in and rejects unapproved models before network access', async () => {
    vi.stubEnv('OPENCODE_GO_PAID_MODE_ENABLED', '0');
    vi.stubEnv('OPENCODE_GO_MODEL', request.model);
    const fetchImpl = vi.fn<typeof fetch>();
    const provider = new OpenCodeGoProvider('fixture-key', fetchImpl);
    expect(provider.configured).toBe(false);
    await expect(provider.chat(request)).rejects.toThrow('AI_NOT_CONFIGURED');
    vi.stubEnv('OPENCODE_GO_PAID_MODE_ENABLED', '1');
    await expect(provider.chat({ ...request, model: 'other-model' })).rejects.toThrow('AI_MODEL_NOT_APPROVED');
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it('selects Go only when explicitly configured', () => {
    vi.stubEnv('AGENT_AI_PROVIDER', 'opencode-go');
    vi.stubEnv('OPENCODE_GO_API_KEY', 'fixture-key');
    vi.stubEnv('OPENCODE_GO_MODEL', request.model);
    vi.stubEnv('OPENCODE_GO_PAID_MODE_ENABLED', '0');
    expect(defaultProvider().configured).toBe(false);
    vi.stubEnv('OPENCODE_GO_PAID_MODE_ENABLED', '1');
    expect(defaultProvider().name).toBe('opencode-go');
    expect(defaultProvider().configured).toBe(true);
  });
});

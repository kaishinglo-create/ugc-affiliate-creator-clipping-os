import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { AIConfigurationError } from '../src/ai/errors.js';
import { assertFreeModel, isFreeModel, FREE_MODEL_IDS } from '../src/ai/free-models.js';
import { defaultProvider, reserveRequest } from '../src/ai/gateway.js';
import { OllamaCloudProvider, freeModeEnabled } from '../src/ai/provider.js';
import { AGENT_KEYS, DEPARTMENT_KEYS, HIERARCHY_AGENT_KEYS, seededAgentDefinitions } from '../src/agent-registry.js';

describe('free-only runtime enforcement', () => {
  it('does not treat the paid cloud endpoint as configured without explicit free mode', () => {
    vi.stubEnv('AGENT_AI_PROVIDER', 'ollama-cloud');
    vi.stubEnv('OLLAMA_API_KEY', 'test-key');
    vi.stubEnv('OLLAMA_FREE_MODE_ENABLED', '0');
    expect(freeModeEnabled()).toBe(false);
    expect(defaultProvider().configured).toBe(false);
    vi.stubEnv('OLLAMA_FREE_MODE_ENABLED', '1');
    expect(defaultProvider().configured).toBe(true);
    vi.unstubAllEnvs();
  });

  it('rejects every non-allowlisted model before a network call', async () => {
    expect(FREE_MODEL_IDS.length).toBeGreaterThan(0);
    expect(isFreeModel(FREE_MODEL_IDS[0])).toBe(true);
    expect(isFreeModel('gpt-4')).toBe(false);
    expect(() => assertFreeModel('gpt-4')).toThrow(AIConfigurationError);
    vi.stubEnv('OLLAMA_API_KEY', 'test-key');
    vi.stubEnv('OLLAMA_FREE_MODE_ENABLED', '1');
    const fetchImpl = vi.fn(async () => { throw new Error('NETWORK_MUST_NOT_BE_CALLED'); });
    const provider = new OllamaCloudProvider({ apiKey: 'test-key', fetchImpl: fetchImpl as any });
    await expect(provider.chat({
      model: 'gpt-4',
      messages: [{ role: 'user', content: 'x' }],
    })).rejects.toBeInstanceOf(AIConfigurationError);
    expect(fetchImpl).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });

  it('keeps one authoritative budget under parallel reservations', async () => {
    const workspaceId = `free-budget-${randomUUID()}`;
    await prisma.workspace.create({ data: { id: workspaceId, name: 'Free', slug: workspaceId } });
    vi.stubEnv('AI_MAX_DAILY_REQUESTS_PER_WORKSPACE', '2');
    const context = { workspaceId, agentKey: 'research', departmentKey: 'research', action: 'budget_test', goalLength: 1 };
    const results = await Promise.allSettled([
      reserveRequest(workspaceId, context, 'free-only-gateway', FREE_MODEL_IDS[0]),
      reserveRequest(workspaceId, context, 'free-only-gateway', FREE_MODEL_IDS[0]),
      reserveRequest(workspaceId, context, 'free-only-gateway', FREE_MODEL_IDS[0]),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(2);
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
    const count = await withWorkspaceTransaction(workspaceId, (tx: any) => tx.auditEvent.count({ where: { workspaceId, type: 'ai_request' } }));
    expect(count).toBe(2);
    await prisma.workspace.delete({ where: { id: workspaceId } });
    vi.unstubAllEnvs();
    await prisma.$disconnect();
  });

  it('uses one agent registry with stable projections', () => {
    expect(AGENT_KEYS).toHaveLength(10);
    expect(DEPARTMENT_KEYS).toHaveLength(9);
    expect(HIERARCHY_AGENT_KEYS).toHaveLength(11);
    expect(seededAgentDefinitions().map((entry) => entry.name)).toContain('COO Operations');
    expect(seededAgentDefinitions().map((entry) => entry.name)).toEqual(expect.arrayContaining(['Financial Agent', 'Affiliate Monitoring Agent']));
    expect(new Set(seededAgentDefinitions().map((entry) => entry.name)).size).toBe(13);
  });
});

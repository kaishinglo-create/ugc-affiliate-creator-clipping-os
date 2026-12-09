import 'dotenv/config';
import { writeFileSync, rmSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBrowserGateway, type BrowserRuntimeAdapter } from '../src/browser-gateway.js';

class MockRuntime implements BrowserRuntimeAdapter {
  readonly id = 'mock';
  async status() { return { available: true, mode: 'mock' as const, endpoint: null, message: 'mock' } as any; }
  async createSession() { return { runtimeSessionId: 'rt-' + randomUUID() }; }
  async navigate(input: any) { return { url: input.url, title: 'mock' }; }
  async back() { return { url: 'https://example.com', title: 'mock' }; }
  async forward() { return { url: 'https://example.com', title: 'mock' }; }
  async reload() { return { url: 'https://example.com', title: 'mock' }; }
  async tabs() { return { tabs: [{ id: 'tab-1', url: 'https://example.com', title: 'mock' }] }; }
  async newTab() { return { tab: { id: 'tab-2', url: 'https://example.com', title: 'mock' } }; }
  async closeTab() { return { ok: true as const }; }
  async read() { return { title: 'mock', url: 'https://example.com', text: 'mock' }; }
  async click() { return { ok: true as const }; }
  async type() { return { ok: true as const }; }
  async screenshot() { return { mimeType: 'image/png', base64: '' }; }
  async wait() { return { ok: true as const }; }
  async download() { return { fileName: 'x', size: 1, approved: false as const }; }
  async closeSession() { return { ok: true as const }; }
}

describe('browser gateway STOP interlock', () => {
  const stopFiles: string[] = [];
  afterEach(() => {
    vi.unstubAllEnvs();
    for (const file of stopFiles.splice(0)) rmSync(file, { force: true });
  });

  it('blocks agent browser actions while STOP is active and allows them after clear', async () => {
    const gateway = createBrowserGateway(new MockRuntime());
    const session = await gateway.createSession('ws-stop', 'user-1', 'https://example.com');
    const stopFile = `/tmp/opencode/browser-stop-${process.pid}-${randomUUID()}`;
    stopFiles.push(stopFile);

    writeFileSync(stopFile, '');
    vi.stubEnv('UGC_STOP_FILE', stopFile);
    // The session owner has HUMAN_CONTROL by default. STOP must block even a
    // human-driven controller action so no agent path can bypass the gate.
    await expect(gateway.click('ws-stop', session.id, 'human', 'user-1', '#submit')).rejects.toThrow('STOP_ACTIVE');
    await expect(gateway.navigate('ws-stop', session.id, 'human', 'user-1', 'https://example.com')).rejects.toThrow('STOP_ACTIVE');

    rmSync(stopFile, { force: true });
    const result = await gateway.click('ws-stop', session.id, 'human', 'user-1', '#submit');
    expect(result).toEqual({ ok: true });
  });
});

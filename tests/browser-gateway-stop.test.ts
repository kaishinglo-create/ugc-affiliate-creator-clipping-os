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


  it('blocks all side-effect browser actions under STOP and dispatches none to runtime', async () => {
    const runtime = new MockRuntime();
    const spies = {
      createSession: vi.spyOn(runtime, 'createSession'),
      navigate: vi.spyOn(runtime, 'navigate'),
      back: vi.spyOn(runtime, 'back'),
      forward: vi.spyOn(runtime, 'forward'),
      reload: vi.spyOn(runtime, 'reload'),
      tabs: vi.spyOn(runtime, 'tabs'),
      newTab: vi.spyOn(runtime, 'newTab'),
      closeTab: vi.spyOn(runtime, 'closeTab'),
      read: vi.spyOn(runtime, 'read'),
      click: vi.spyOn(runtime, 'click'),
      type: vi.spyOn(runtime, 'type'),
      screenshot: vi.spyOn(runtime, 'screenshot'),
      wait: vi.spyOn(runtime, 'wait'),
      download: vi.spyOn(runtime, 'download'),
      closeSession: vi.spyOn(runtime, 'closeSession'),
    };
    const gateway = createBrowserGateway(runtime);
    const session = await gateway.createSession('ws-stop', 'user-1', 'https://example.com');
    // reset counts from setup
    for (const spy of Object.values(spies)) spy.mockClear();

    const stopFile = `/tmp/opencode/browser-stop-matrix-${process.pid}-${randomUUID()}`;
    stopFiles.push(stopFile);
    writeFileSync(stopFile, '');
    vi.stubEnv('UGC_STOP_FILE', stopFile);

    const cases: Array<Promise<unknown>> = [
      gateway.createSession('ws-stop', 'user-1', 'https://example.com'),
      gateway.navigate('ws-stop', session.id, 'human', 'user-1', 'https://example.com/next'),
      gateway.back('ws-stop', session.id, 'human', 'user-1'),
      gateway.forward('ws-stop', session.id, 'human', 'user-1'),
      gateway.reload('ws-stop', session.id, 'human', 'user-1'),
      gateway.tabs('ws-stop', session.id),
      gateway.newTab('ws-stop', session.id, 'human', 'user-1', 'https://example.com/new'),
      gateway.closeTab('ws-stop', session.id, 'human', 'user-1', session.activeTabId),
      gateway.read('ws-stop', session.id),
      gateway.click('ws-stop', session.id, 'human', 'user-1', '#ok'),
      gateway.type('ws-stop', session.id, 'human', 'user-1', '#q', 'hello'),
      gateway.screenshot('ws-stop', session.id),
      gateway.wait('ws-stop', session.id, 'human', 'user-1', '#ok', 10),
      gateway.download('ws-stop', session.id, 'human', 'user-1', 'https://example.com/file.bin'),
      gateway.activateTab('ws-stop', session.id, session.activeTabId),
    ].map((p) => Promise.resolve(p).catch((e) => e));

    for (let i=0;i<cases.length;i++) {
      const err = await cases[i];
      expect(err, 'case index '+i).toBeInstanceOf(Error);
      expect((err as Error).message).toContain('STOP_ACTIVE');
    }

    for (const [name, spy] of Object.entries(spies)) {
      expect(spy, `runtime.${name} must not be dispatched while STOP active`).not.toHaveBeenCalled();
    }
  });

  it('blocks control handoff actions under STOP (no dispatch/ownership change side effects) but allows safety containment', async () => {
    const runtime = new MockRuntime();
    const gateway = createBrowserGateway(runtime);
    const session = await gateway.createSession('ws-stop', 'user-1', 'https://example.com');

    // Make a fake agent validator; no DB needed.
    (gateway as any).validateAgent = async (_ws: string, agentId: string) => agentId === 'agent-1' ? { role: 'frontend-auditor', name: 'a' } : null;

    const stopFile = `/tmp/opencode/browser-stop-control-${process.pid}-${randomUUID()}`;
    stopFiles.push(stopFile);
    writeFileSync(stopFile, '');
    vi.stubEnv('UGC_STOP_FILE', stopFile);

    await expect(gateway.requestControl('ws-stop', session.id, 'agent-1')).rejects.toThrow('STOP_ACTIVE');
    await expect(gateway.approveControl('ws-stop', session.id, 'user-1', 'agent-1', 1000)).rejects.toThrow('STOP_ACTIVE');

    // State unchanged
    const s = gateway.getSession('ws-stop', session.id);
    expect(s?.controllerState).toBe('HUMAN_CONTROL');
    expect(s?.pendingControlAgentId).toBeNull();
  });

  it('allows containment actions (release/takeover/close) during STOP but still enforces workspace isolation', async () => {
    const runtime = new MockRuntime();
    const closeSpy = vi.spyOn(runtime, 'closeSession');
    const gateway = createBrowserGateway(runtime);
    const session = await gateway.createSession('ws-stop', 'user-1', 'https://example.com');

    const stopFile = `/tmp/opencode/browser-stop-contain-${process.pid}-${randomUUID()}`;
    stopFiles.push(stopFile);
    writeFileSync(stopFile, '');
    vi.stubEnv('UGC_STOP_FILE', stopFile);

    // containment actions remain available
    await expect(gateway.releaseControl('ws-stop', session.id, 'user-1')).resolves.toMatchObject({ controllerState: 'HUMAN_CONTROL' });
    await expect(gateway.takeover('ws-stop', session.id, 'user-1')).resolves.toMatchObject({ controllerState: 'HUMAN_CONTROL' });
    await expect(gateway.closeSession('ws-stop', session.id, 'user-1')).resolves.toBe(true);
    expect(closeSpy).toHaveBeenCalledTimes(1);

    // workspace isolation still enforced
    await expect(gateway.closeSession('ws-other', session.id, 'user-1')).resolves.toBe(false);
  });

  it('fails closed when STOP status cannot be determined (EACCES)', async () => {
    const runtime = new MockRuntime();
    const clickSpy = vi.spyOn(runtime, 'click');
    const gateway = createBrowserGateway(runtime);
    const session = await gateway.createSession('ws-stop', 'user-1', 'https://example.com');
    clickSpy.mockClear();

    // A directory used as STOP file path causes stat/read ambiguity in some cases; use an unreadable parent.
    const dir = `/tmp/opencode/browser-stop-noperm-${process.pid}-${randomUUID()}`;
    const stopFile = `${dir}/STOP`;
    const { mkdirSync, chmodSync } = await import('node:fs');
    mkdirSync(dir, { recursive: true });
    writeFileSync(stopFile, '');
    chmodSync(dir, 0o000);
    stopFiles.push(stopFile);
    vi.stubEnv('UGC_STOP_FILE', stopFile);
    try {
      await expect(gateway.click('ws-stop', session.id, 'human', 'user-1', '#submit')).rejects.toThrow('STOP_ACTIVE');
      expect(clickSpy).not.toHaveBeenCalled();
    } finally {
      chmodSync(dir, 0o755);
      rmSync(stopFile, { force: true });
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it('blocks agent browser actions while STOP is active and allows them after clear', async () => {
    const runtime = new MockRuntime();
    const clickSpy = vi.spyOn(runtime, 'click');
    const navSpy = vi.spyOn(runtime, 'navigate');
    const typeSpy = vi.spyOn(runtime, 'type');
    const screenshotSpy = vi.spyOn(runtime, 'screenshot');
    const createSpy = vi.spyOn(runtime, 'createSession');
    const gateway = createBrowserGateway(runtime);
    const session = await gateway.createSession('ws-stop', 'user-1', 'https://example.com');
    navSpy.mockClear();
    const stopFile = `/tmp/opencode/browser-stop-${process.pid}-${randomUUID()}`;
    stopFiles.push(stopFile);

    writeFileSync(stopFile, '');
    vi.stubEnv('UGC_STOP_FILE', stopFile);
    // The session owner has HUMAN_CONTROL by default. STOP must block even a
    // human-driven controller action so no agent path can bypass the gate.
    await expect(gateway.click('ws-stop', session.id, 'human', 'user-1', '#submit')).rejects.toThrow('STOP_ACTIVE');
    await expect(gateway.navigate('ws-stop', session.id, 'human', 'user-1', 'https://example.com')).rejects.toThrow('STOP_ACTIVE');
    await expect(gateway.type('ws-stop', session.id, 'human', 'user-1', '#q', 'x')).rejects.toThrow('STOP_ACTIVE');
    await expect(gateway.screenshot('ws-stop', session.id)).rejects.toThrow('STOP_ACTIVE');
    await expect(gateway.createSession('ws-stop', 'user-1', 'https://example.com')).rejects.toThrow('STOP_ACTIVE');
    expect(clickSpy).not.toHaveBeenCalled();
    expect(navSpy).not.toHaveBeenCalled();
    expect(typeSpy).not.toHaveBeenCalled();
    expect(screenshotSpy).not.toHaveBeenCalled();
    expect(createSpy).toHaveBeenCalledTimes(1);

    rmSync(stopFile, { force: true });
    const result = await gateway.click('ws-stop', session.id, 'human', 'user-1', '#submit');
    expect(result).toEqual({ ok: true });
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });
});

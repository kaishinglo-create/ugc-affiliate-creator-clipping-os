/**
 * Repair cell S04-01 — browser gateway security remediation (B-06/B-07/B-08/B-15/B-16/B-22/B-24).
 *
 * DB-free and network-free unit tests:
 * - `writeAuditEvent` is stubbed (the only DB access the gateway performs on
 *   these paths), so no PostgreSQL is needed.
 * - No hostname in this file is ever resolved: blocked targets are rejected by
 *   literal/pattern checks before any DNS lookup, and accepted targets are
 *   literal public IPs (`validateBrowserUrl` skips DNS for IP literals) or
 *   post-action checks that are explicitly DNS-free.
 * - STOP is exercised through a temporary `UGC_STOP_FILE` override; the
 *   repository STOP flag is never touched.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/audit.js', () => ({
  writeAuditEvent: vi.fn(async () => ({ id: 'audit-stub' })),
  writeSystemAuditEvent: vi.fn(async () => ({ id: 'audit-stub' })),
}));
// lib/db.ts imports the generated Prisma client; the exercised gateway paths
// never open a transaction, so the module is stubbed (no generated client, no
// DATABASE_URL, no DB connection needed).
vi.mock('../lib/db.js', () => ({
  prisma: {},
  withWorkspaceTransaction: vi.fn(async () => { throw new Error('DB_NOT_AVAILABLE_IN_UNIT_TEST'); }),
}));

import {
  assertSafeRuntimeUrl,
  BrowserGateway,
  resolveBrowserActorFromBody,
  validateBrowserUrl,
  type BrowserRuntimeAdapter,
  type RuntimeStatus,
} from '../src/browser-gateway.js';

const dirs: string[] = [];

afterEach(() => {
  vi.unstubAllEnvs();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function stopPath(): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'sprint04-stop-'));
  dirs.push(dir);
  return path.join(dir, 'STOP');
}

function hangUntilAbort(signal: AbortSignal | undefined): Promise<never> {
  return new Promise<never>((_resolve, reject) => {
    if (!signal) return; // never settles without a signal: proves the gateway passes one
    if (signal.aborted) {
      reject(signal.reason ?? new Error('ABORTED'));
      return;
    }
    signal.addEventListener('abort', () => reject(signal.reason ?? new Error('ABORTED')), { once: true });
  });
}

class FakeRuntime implements BrowserRuntimeAdapter {
  readonly id = 'fake';
  navigateCalls = 0;
  tabsCalls = 0;
  createdSessions = 0;
  closedSessions = 0;
  navigateUrl = 'https://93.184.216.34/path';
  backUrl = 'https://93.184.216.34/prev';
  hangMethods = new Set<string>();
  lastSignal: AbortSignal | null = null;

  async status(): Promise<RuntimeStatus> {
    return { available: true, mode: 'external', endpoint: null, message: 'fake runtime' };
  }
  async createSession(): Promise<{ runtimeSessionId: string }> {
    this.createdSessions += 1;
    return { runtimeSessionId: 'rt-1' };
  }
  async navigate(input: { signal?: AbortSignal }): Promise<{ url: string; title: string }> {
    this.navigateCalls += 1;
    this.lastSignal = input.signal ?? null;
    if (this.hangMethods.has('navigate')) return hangUntilAbort(input.signal);
    return { url: this.navigateUrl, title: 'Target' };
  }
  async back(input: { signal?: AbortSignal } = {}): Promise<{ url: string; title: string }> {
    this.lastSignal = input.signal ?? null;
    if (this.hangMethods.has('back')) return hangUntilAbort(input.signal);
    return { url: this.backUrl, title: 'Back' };
  }
  async forward(): Promise<{ url: string; title: string }> {
    return { url: this.navigateUrl, title: 'Forward' };
  }
  async reload(): Promise<{ url: string; title: string }> {
    return { url: this.navigateUrl, title: 'Reload' };
  }
  async tabs(input: { signal?: AbortSignal } = {}): Promise<{ tabs: { id: string; url: string; title: string }[] }> {
    this.tabsCalls += 1;
    this.lastSignal = input.signal ?? null;
    if (this.hangMethods.has('tabs')) return hangUntilAbort(input.signal);
    return { tabs: [{ id: 'tab-1', url: 'about:blank', title: 'Blank' }] };
  }
  async newTab(): Promise<{ tab: { id: string; url: string; title: string } }> {
    return { tab: { id: 'tab-2', url: 'about:blank', title: 'Blank' } };
  }
  async closeTab(): Promise<{ ok: true }> {
    return { ok: true };
  }
  async read(): Promise<{ title: string; url: string; text: string }> {
    return { title: 'Blank', url: 'about:blank', text: '' };
  }
  async click(): Promise<{ ok: true }> {
    return { ok: true };
  }
  async type(): Promise<{ ok: true }> {
    return { ok: true };
  }
  async screenshot(): Promise<{ mimeType: string; base64: string }> {
    return { mimeType: 'image/png', base64: '' };
  }
  async wait(): Promise<{ ok: true }> {
    return { ok: true };
  }
  async download(): Promise<{ fileName: string; size: number; approved: false }> {
    return { fileName: 'file', size: 0, approved: false };
  }
  async closeSession(): Promise<{ ok: true }> {
    this.closedSessions += 1;
    return { ok: true };
  }
}

describe('S04-01 B-15/B-16 browser actor resolution', () => {
  const gateway = new BrowserGateway(new FakeRuntime());
  const host = {
    validateAgent: vi.fn(async (_workspaceId: string, agentId: string) =>
      agentId === 'agent-ok' || agentId === 'agent-readonly' ? { role: agentId === 'agent-ok' ? 'repair-agent' : 'security-auditor', name: agentId } : null),
    checkPermission: (role: string | null, action: string) => gateway.checkPermission(role, action),
  };

  it('binds human actors to the authenticated user and ignores a body actorId', async () => {
    const actor = await resolveBrowserActorFromBody(host, {
      workspaceId: 'ws-1', userId: 'user-1', body: { actorType: 'human', actorId: 'owner-spoof' }, action: 'navigate',
    });
    expect(actor).toEqual({ type: 'human', id: 'user-1' });
  });

  it('treats any non-agent actorType (or missing body) as the authenticated human', async () => {
    for (const body of [undefined, {}, { actorType: 'robot', actorId: 'x' }, { actorId: 'x' }]) {
      await expect(resolveBrowserActorFromBody(host, { workspaceId: 'ws-1', userId: 'user-1', body, action: 'click' }))
        .resolves.toEqual({ type: 'human', id: 'user-1' });
    }
  });

  it('rejects an agent claim without a valid workspace agent', async () => {
    await expect(resolveBrowserActorFromBody(host, {
      workspaceId: 'ws-1', userId: 'user-1', body: { actorType: 'agent', agentId: 'agent-missing' }, action: 'navigate',
    })).rejects.toThrow('AGENT_NOT_ALLOWED');
    await expect(resolveBrowserActorFromBody(host, {
      workspaceId: 'ws-1', userId: 'user-1', body: { actorType: 'agent' }, action: 'navigate',
    })).rejects.toThrow('AGENT_NOT_ALLOWED');
  });

  it('rejects a valid agent that lacks the permission for the specific action', async () => {
    // security-auditor has no click/navigate permission in BROWSER_PERMISSIONS.
    await expect(resolveBrowserActorFromBody(host, {
      workspaceId: 'ws-1', userId: 'user-1', body: { actorType: 'agent', agentId: 'agent-readonly' }, action: 'click',
    })).rejects.toThrow('PERMISSION_DENIED');
  });

  it('accepts a valid agent that holds the action permission', async () => {
    await expect(resolveBrowserActorFromBody(host, {
      workspaceId: 'ws-1', userId: 'user-1', body: { actorType: 'agent', agentId: 'agent-ok' }, action: 'navigate',
    })).resolves.toEqual({ type: 'agent', id: 'agent-ok' });
    expect(host.validateAgent).toHaveBeenCalledWith('ws-1', 'agent-ok');
  });
});

describe('S04-01 B-06/B-07/B-08 gateway URL validator hardening', () => {
  it('blocks trailing-dot localhost, single-label and .localdomain hosts without DNS', async () => {
    for (const url of [
      'http://localhost./secret',
      'http://LOCALHOST./secret',
      'http://metadata/latest/meta-data',
      'http://router/',
      'http://printer.localdomain/',
      'http://svc.internal./',
    ]) {
      await expect(validateBrowserUrl(url), url).rejects.toThrow('URL_HOST_NOT_ALLOWED');
    }
  });

  it('blocks embedded-IPv4 IPv6 forms (6to4, Teredo, NAT64, IPv4-compatible, IPv4-mapped)', async () => {
    for (const url of [
      'http://[2002:7f00:1::1]/',        // 6to4 -> 127.0.0.1
      'http://[2002:a9fe:a9fe::1]/',      // 6to4 -> 169.254.169.254
      'http://[2001:0:4136:e378:8000:63bf:3fff:fdd2]/', // Teredo 2001::/32
      'http://[64:ff9b::7f00:1]/',        // NAT64 well-known -> 127.0.0.1
      'http://[64:ff9b:1::a9fe:a9fe]/',   // local-use NAT64 -> 169.254.169.254
      'http://[::7f00:1]/',               // deprecated IPv4-compatible -> 127.0.0.1
      'http://[::ffff:127.0.0.1]/',       // IPv4-mapped
      'http://[::ffff:169.254.169.254]/',
    ]) {
      await expect(validateBrowserUrl(url), url).rejects.toThrow('URL_HOST_NOT_ALLOWED');
    }
  });

  it('rejects embedded credentials before any host check', async () => {
    await expect(validateBrowserUrl('http://user:pass@93.184.216.34/')).rejects.toThrow('URL_CREDENTIALS_NOT_ALLOWED');
  });

  it('still accepts public literal IPs (IPv4 and IPv6) without DNS', async () => {
    await expect(validateBrowserUrl('https://93.184.216.34/path?q=1')).resolves.toBe('https://93.184.216.34/path?q=1');
    await expect(validateBrowserUrl('https://93.184.216.34:8443/')).resolves.toBe('https://93.184.216.34:8443/');
    await expect(validateBrowserUrl('https://[2606:2800:220:1:248:1893:25c8:1946]/')).resolves.toBe('https://[2606:2800:220:1:248:1893:25c8:1946]/');
    // 6to4 wrapping a PUBLIC IPv4 (93.184.216.34) is not blocked.
    await expect(validateBrowserUrl('http://[2002:5db8:d822::1]/')).resolves.toBe('http://[2002:5db8:d822::1]/');
  });
});

describe('S04-01 B-07 post-action runtime URL check', () => {
  it('assertSafeRuntimeUrl allows public literals and internal schemes without DNS', () => {
    for (const url of ['https://example.com/', 'https://93.184.216.34/', 'about:blank', '', 'data:text/html,ok']) {
      expect(() => assertSafeRuntimeUrl(url), url).not.toThrow();
    }
  });

  it('assertSafeRuntimeUrl rejects blocked literals, credentials and non-web schemes', () => {
    expect(() => assertSafeRuntimeUrl('http://169.254.169.254/latest/meta-data')).toThrow('RUNTIME_URL_BLOCKED');
    expect(() => assertSafeRuntimeUrl('http://127.0.0.1:5432/')).toThrow('RUNTIME_URL_BLOCKED');
    expect(() => assertSafeRuntimeUrl('http://localhost./x')).toThrow('RUNTIME_URL_BLOCKED');
    expect(() => assertSafeRuntimeUrl('file:///etc/passwd')).toThrow('RUNTIME_URL_NOT_ALLOWED');
    expect(() => assertSafeRuntimeUrl('http://user:pass@93.184.216.34/')).toThrow('RUNTIME_URL_NOT_ALLOWED');
  });

  it('does not persist a runtime-reported blocked URL after navigate/back', async () => {
    const runtime = new FakeRuntime();
    const gateway = new BrowserGateway(runtime);
    const session = await gateway.createSession('ws-1', 'user-1');
    expect(session.url).toBe('about:blank');

    runtime.navigateUrl = 'http://127.0.0.1:5432/secret';
    await expect(gateway.navigate('ws-1', session.id, 'human', 'user-1', 'https://93.184.216.34/'))
      .rejects.toThrow('RUNTIME_URL_BLOCKED');
    expect(gateway.getSession('ws-1', session.id)?.url).toBe('about:blank');

    runtime.backUrl = 'http://169.254.169.254/latest/meta-data';
    await expect(gateway.back('ws-1', session.id, 'human', 'user-1')).rejects.toThrow('RUNTIME_URL_BLOCKED');
    expect(gateway.getSession('ws-1', session.id)?.url).toBe('about:blank');
  });

  it('accepts and persists a runtime-reported public URL (fake runtime compatibility)', async () => {
    const runtime = new FakeRuntime();
    const gateway = new BrowserGateway(runtime);
    const session = await gateway.createSession('ws-1', 'user-1');
    const result = await gateway.navigate('ws-1', session.id, 'human', 'user-1', 'https://93.184.216.34/');
    expect(result.result.url).toBe('https://93.184.216.34/path');
    expect(gateway.getSession('ws-1', session.id)?.url).toBe('https://93.184.216.34/path');
  });
});

describe('S04-01 B-22/B-24 STOP mid-flight abort', () => {
  it('does not dispatch a side effect when STOP is already active', async () => {
    const file = stopPath();
    writeFileSync(file, '');
    vi.stubEnv('UGC_STOP_FILE', file);
    const runtime = new FakeRuntime();
    const gateway = new BrowserGateway(runtime);
    // Session creation itself is side-effecting and must be blocked before dispatch.
    await expect(gateway.createSession('ws-1', 'user-1')).rejects.toThrow('STOP_ACTIVE:browser.createSession');
    expect(runtime.createdSessions).toBe(0);
  });

  it('aborts an in-flight navigate when STOP is raised mid-flight and clears its poller', async () => {
    const file = stopPath();
    vi.stubEnv('UGC_STOP_FILE', file); // file does not exist yet: STOP clear
    const runtime = new FakeRuntime();
    const gateway = new BrowserGateway(runtime);
    const session = await gateway.createSession('ws-1', 'user-1');
    runtime.hangMethods.add('navigate');

    const pending = gateway.navigate('ws-1', session.id, 'human', 'user-1', 'https://93.184.216.34/');
    setTimeout(() => writeFileSync(file, ''), 50);
    await expect(pending).rejects.toThrow('STOP_ACTIVE:browser.navigate');
    expect(runtime.navigateCalls).toBe(1);
    expect(runtime.lastSignal?.aborted).toBe(true);
    // The aborted navigate must not be reported as a completed navigation.
    expect(gateway.getSession('ws-1', session.id)?.url).toBe('about:blank');
  });

  it('aborts an in-flight back() when STOP is raised mid-flight', async () => {
    const file = stopPath();
    vi.stubEnv('UGC_STOP_FILE', file);
    const runtime = new FakeRuntime();
    const gateway = new BrowserGateway(runtime);
    const session = await gateway.createSession('ws-1', 'user-1');
    runtime.hangMethods.add('back');

    const pending = gateway.back('ws-1', session.id, 'human', 'user-1');
    setTimeout(() => writeFileSync(file, ''), 50);
    await expect(pending).rejects.toThrow('STOP_ACTIVE:browser.back');
  });

  it('closes the fresh runtime session when STOP aborts the follow-up tab listing (B-24)', async () => {
    const file = stopPath();
    vi.stubEnv('UGC_STOP_FILE', file);
    const runtime = new FakeRuntime();
    runtime.hangMethods.add('tabs');
    const gateway = new BrowserGateway(runtime);

    const pending = gateway.createSession('ws-1', 'user-1');
    setTimeout(() => writeFileSync(file, ''), 50);
    await expect(pending).rejects.toThrow('STOP_ACTIVE:browser.tabs');
    expect(runtime.tabsCalls).toBe(1);
    expect(runtime.closedSessions).toBe(1);
  });

  it('keeps containment actions (takeover/release/close) available during STOP', async () => {
    const file = stopPath();
    vi.stubEnv('UGC_STOP_FILE', file);
    const runtime = new FakeRuntime();
    const gateway = new BrowserGateway(runtime);
    const session = await gateway.createSession('ws-1', 'user-1');
    writeFileSync(file, '');

    const taken = await gateway.takeover('ws-1', session.id, 'user-1');
    expect(taken.controllerState).toBe('HUMAN_CONTROL');
    const released = await gateway.releaseControl('ws-1', session.id, 'user-1');
    expect(released.controllerActorType).toBe('human');
    await expect(gateway.closeSession('ws-1', session.id, 'user-1')).resolves.toBe(true);
    expect(runtime.closedSessions).toBeGreaterThanOrEqual(1);
  });
});

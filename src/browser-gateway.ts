import { writeAuditEvent } from '../lib/audit.js';
import { withWorkspaceTransaction } from '../lib/db.js';
import { lookup } from 'node:dns';
import { isIP } from 'node:net';
import { StopGateError, stopGateActive } from './stop-gate.js';
import { assertStopClear } from './stop-gate.js';

export type BrowserControllerState =
  | 'HUMAN_CONTROL'
  | 'AGENT_REQUESTED'
  | 'AGENT_CONTROL'
  | 'HUMAN_TAKEOVER'
  | 'SESSION_LOCKED'
  | 'SESSION_DISCONNECTED';

export interface BrowserTab {
  id: string;
  url: string;
  title: string;
  createdAt: string;
}

export interface BrowserSession {
  id: string;
  workspaceId: string;
  ownerUserId: string;
  activeTabId: string;
  tabs: BrowserTab[];
  url: string;
  controllerState: BrowserControllerState;
  controllerActorType: 'human' | 'agent' | 'none';
  controllerActorId: string | null;
  controllerExpiresAt: string | null;
  pendingControlRequestId: string | null;
  pendingControlAgentId: string | null;
  createdAt: string;
  updatedAt: string;
  runtimeSessionId: string | null;
  disconnected: boolean;
}

export interface RuntimeStatus {
  available: boolean;
  mode: 'external' | 'unavailable';
  endpoint: string | null;
  message: string;
}

export interface RuntimeSessionResult {
  runtimeSessionId: string;
}

/**
 * Optional `signal` on every side-effecting runtime call: the gateway aborts it
 * when STOP is raised while the action is in flight (B-22). Optional so fake
 * runtimes in existing tests stay structurally compatible.
 */
export interface BrowserRuntimeAdapter {
  readonly id: string;
  status(): Promise<RuntimeStatus>;
  createSession(input: { sessionId: string; workspaceId: string; url?: string; signal?: AbortSignal }): Promise<RuntimeSessionResult>;
  navigate(input: { runtimeSessionId: string; tabId: string; url: string; signal?: AbortSignal }): Promise<{ url: string; title: string }>;
  back(input: { runtimeSessionId: string; tabId: string; signal?: AbortSignal }): Promise<{ url: string; title: string }>;
  forward(input: { runtimeSessionId: string; tabId: string; signal?: AbortSignal }): Promise<{ url: string; title: string }>;
  reload(input: { runtimeSessionId: string; tabId: string; signal?: AbortSignal }): Promise<{ url: string; title: string }>;
  tabs(input: { runtimeSessionId: string; signal?: AbortSignal }): Promise<{ tabs: { id: string; url: string; title: string }[] }>;
  newTab(input: { runtimeSessionId: string; url?: string; signal?: AbortSignal }): Promise<{ tab: { id: string; url: string; title: string } }>;
  closeTab(input: { runtimeSessionId: string; tabId: string }): Promise<{ ok: true }>;
  read(input: { runtimeSessionId: string; tabId: string }): Promise<{ title: string; url: string; text: string }>;
  click(input: { runtimeSessionId: string; tabId: string; selector: string; signal?: AbortSignal }): Promise<{ ok: true }>;
  type(input: { runtimeSessionId: string; tabId: string; selector: string; text: string; signal?: AbortSignal }): Promise<{ ok: true }>;
  screenshot(input: { runtimeSessionId: string; tabId: string }): Promise<{ mimeType: string; base64: string }>;
  wait(input: { runtimeSessionId: string; tabId: string; selector?: string; ms?: number; signal?: AbortSignal }): Promise<{ ok: true }>;
  download(input: { runtimeSessionId: string; tabId: string; url: string; signal?: AbortSignal }): Promise<{ fileName: string; size: number; approved: false }>;
  closeSession(input: { runtimeSessionId: string }): Promise<{ ok: true }>;
}

// Kept in sync with browser-runtime-host/server.mjs and cdp-server.mjs.
const PRIVATE_HOST_PATTERNS = [
  /^(.*\.)?localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2[0-9]|3[0-1])\./,
  /^169\.254\./,
  /^0\./,
  /^(.*\.)?(local|internal|home\.arpa|localdomain)$/i,
];

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    value = (value << 8) | octet;
  }
  return value >>> 0;
}

function isBlockedIpv4(ip: string): boolean {
  const value = ipv4ToInt(ip);
  if (value === null) return false;
  const inRange = (base: string, bits: number): boolean => {
    const baseValue = ipv4ToInt(base);
    if (baseValue === null) return false;
    const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
    return ((value & mask) >>> 0) === ((baseValue & mask) >>> 0);
  };
  return [
    ['0.0.0.0', 8],       // "this" network, including 0.x
    ['10.0.0.0', 8],
    ['100.64.0.0', 10],   // carrier-grade NAT
    ['127.0.0.0', 8],
    ['169.254.0.0', 16],
    ['172.16.0.0', 12],
    ['192.0.0.0', 24],
    ['192.0.2.0', 24],    // documentation
    ['192.168.0.0', 16],
    ['198.18.0.0', 15],   // benchmarking
    ['198.51.100.0', 24], // documentation
    ['203.0.113.0', 24],  // documentation
    ['224.0.0.0', 4],     // multicast
    ['240.0.0.0', 4],     // reserved
  ].some(([base, bits]) => inRange(base as string, bits as number));
}

/** Expands any valid IPv6 literal (incl. `::` compression and dotted-quad tail) to 8 hextets. */
function ipv6Hextets(raw: string): number[] | null {
  let value = raw.toLowerCase();
  if (!value.includes(':')) return null;
  const lastColon = value.lastIndexOf(':');
  const tail = value.slice(lastColon + 1);
  if (tail.includes('.')) {
    const octets = tail.split('.').map((part) => Number(part));
    if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
    const high = ((octets[0] << 8) | octets[1]).toString(16);
    const low = ((octets[2] << 8) | octets[3]).toString(16);
    value = `${value.slice(0, lastColon + 1)}${high}:${low}`;
  }
  const halves = value.split('::');
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(':') : [];
  const tailParts = halves.length === 2 ? (halves[1] ? halves[1].split(':') : []) : [];
  if (halves.length === 1 && head.length !== 8) return null;
  const missing = 8 - head.length - tailParts.length;
  if (missing < 0 || (halves.length === 2 && missing < 1)) return null;
  const parts = [...head, ...new Array(halves.length === 2 ? missing : 0).fill('0'), ...tailParts];
  if (parts.length !== 8 || parts.some((part) => !/^[0-9a-f]{1,4}$/.test(part))) return null;
  return parts.map((part) => Number.parseInt(part, 16));
}

function ipv4FromHextets(high: number, low: number): string {
  return `${high >> 8}.${high & 0xff}.${low >> 8}.${low & 0xff}`;
}

function isBlockedIpv6(raw: string): boolean {
  const ip = raw.toLowerCase();
  if (ip === '::' || ip === '::1') return true;
  const hextets = ipv6Hextets(ip);
  if (hextets) {
    const [h0, h1, h2, h3, h4, h5, h6, h7] = hextets;
    if (h0 === 0 && h1 === 0 && h2 === 0 && h3 === 0 && h4 === 0) {
      // IPv4-mapped ::ffff:0:0/96 and deprecated IPv4-compatible ::/96 embed the
      // IPv4 address in the last two hextets; block when that address is private.
      if (h5 === 0xffff || h5 === 0) return isBlockedIpv4(ipv4FromHextets(h6, h7));
    }
    if (h0 === 0x2002) return isBlockedIpv4(ipv4FromHextets(h1, h2)); // 6to4 2002::/16 embeds IPv4 in hextets 2-3
    if (h0 === 0x2001 && h1 === 0) return true;                       // Teredo 2001::/32
    if (h0 === 0x2001 && h1 === 0x0db8) return true;                  // documentation 2001:db8::/32
    if (h0 === 0x0064 && h1 === 0xff9b) return true;                  // NAT64 64:ff9b::/96 and local-use 64:ff9b:1::/48
    if ((h0 & 0xfe00) === 0xfc00) return true;                        // unique local fc00::/7
    if ((h0 & 0xffc0) === 0xfe80) return true;                        // link-local fe80::/10
    if ((h0 & 0xff00) === 0xff00) return true;                        // multicast ff00::/8
    return false;
  }
  return (
    /^64:ff9b::/.test(ip) ||   // NAT64 (fallback for unparseable forms)
    /^2001:db8:/.test(ip) ||   // documentation
    /^f[cd][0-9a-f]*:/.test(ip) || // unique local fc00::/7
    /^fe[89ab][0-9a-f]*:/.test(ip) || // link-local fe80::/10
    /^ff/.test(ip)             // multicast
  );
}

function isBlockedAddress(address: string): boolean {
  const ip = address.replace(/^\[|\]$/g, '');
  const family = isIP(ip);
  if (family === 4) return isBlockedIpv4(ip);
  if (family === 6) return isBlockedIpv6(ip);
  return false;
}

function isBlockedHost(host: string): boolean {
  // Normalise trailing dots ("localhost." is the same target as "localhost")
  // before pattern matching so the literal blocklists cannot be sidestepped.
  const normalized = host.replace(/\.+$/, '').toLowerCase();
  if (!normalized) return true;
  if (PRIVATE_HOST_PATTERNS.some((pattern) => pattern.test(normalized))) return true;
  if (isBlockedAddress(normalized)) return true;
  // Bare single-label names ("metadata", "router", "intranet") are internal by
  // convention and must never be resolved by the browser.
  if (isIP(normalized) === 0 && !normalized.includes('.')) return true;
  return false;
}

function resolveHostAddresses(host: string): Promise<string[]> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error('URL_HOST_RESOLUTION_FAILED'));
    }, 3000);
    lookup(host, { all: true }, (error, addresses) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error || addresses.length === 0) {
        reject(new Error('URL_HOST_RESOLUTION_FAILED'));
        return;
      }
      resolve(addresses.map((entry) => entry.address));
    });
  });
}

const BROWSER_PERMISSIONS: Record<string, Set<string>> = {
  orchestrator: new Set(['session:create', 'session:close', 'session:list', 'session:status', 'tabs:list', 'screenshot', 'read', 'control:request', 'control:release', 'control:takeover']),
  'frontend-auditor': new Set(['navigate', 'back', 'forward', 'reload', 'tabs:list', 'tabs:new', 'tabs:close', 'read', 'click', 'type', 'screenshot', 'wait', 'session:status', 'control:request', 'control:release']),
  'api-auditor': new Set(['navigate', 'tabs:list', 'read', 'screenshot', 'session:status', 'control:request']),
  'security-auditor': new Set(['tabs:list', 'read', 'screenshot', 'session:status']),
  'repair-agent': new Set(['navigate', 'back', 'forward', 'reload', 'tabs:list', 'tabs:new', 'tabs:close', 'read', 'click', 'type', 'screenshot', 'wait', 'download', 'session:status', 'control:request', 'control:release']),
  'regression-agent': new Set(['navigate', 'back', 'forward', 'reload', 'tabs:list', 'tabs:new', 'tabs:close', 'read', 'click', 'type', 'screenshot', 'wait', 'download', 'session:status', 'control:request', 'control:release']),
  'synthesis-agent': new Set(['tabs:list', 'read', 'screenshot', 'session:status']),
};

function nowIso(): string { return new Date().toISOString(); }

export class UnavailableRuntimeAdapter implements BrowserRuntimeAdapter {
  readonly id = 'unavailable';

  async status(): Promise<RuntimeStatus> {
    return {
      available: false,
      mode: 'unavailable',
      endpoint: null,
      message: 'BROWSER_RUNTIME_URL is not configured. No real browser runtime is available.',
    };
  }

  private unavailable(): never {
    throw new Error('BROWSER_RUNTIME_UNAVAILABLE');
  }

  async createSession(): Promise<RuntimeSessionResult> { this.unavailable(); }
  async navigate(): Promise<{ url: string; title: string }> { this.unavailable(); }
  async back(): Promise<{ url: string; title: string }> { this.unavailable(); }
  async forward(): Promise<{ url: string; title: string }> { this.unavailable(); }
  async reload(): Promise<{ url: string; title: string }> { this.unavailable(); }
  async tabs(): Promise<{ tabs: { id: string; url: string; title: string }[] }> { this.unavailable(); }
  async newTab(): Promise<{ tab: { id: string; url: string; title: string } }> { this.unavailable(); }
  async closeTab(): Promise<{ ok: true }> { this.unavailable(); }
  async read(): Promise<{ title: string; url: string; text: string }> { this.unavailable(); }
  async click(): Promise<{ ok: true }> { this.unavailable(); }
  async type(): Promise<{ ok: true }> { this.unavailable(); }
  async screenshot(): Promise<{ mimeType: string; base64: string }> { this.unavailable(); }
  async wait(): Promise<{ ok: true }> { this.unavailable(); }
  async download(): Promise<{ fileName: string; size: number; approved: false }> { this.unavailable(); }
  async closeSession(): Promise<{ ok: true }> { this.unavailable(); }
}

export class HttpBrowserRuntimeAdapter implements BrowserRuntimeAdapter {
  readonly id = 'external-http';
  private readonly baseUrl: string;
  private readonly token: string | null;

  constructor(baseUrl: string, token: string | null = null) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.token = token;
  }

  private async request<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    // Combine the caller's signal (STOP mid-flight, B-22) with the 15s transport
    // timeout so an in-flight runtime call is cancelled on either condition.
    const combined = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal;
    try {
      const res = await fetch(`${this.baseUrl}${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          'content-type': 'application/json',
          ...(this.token ? { authorization: `Bearer ${this.token}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: combined,
      });
      if (!res.ok) {
        throw new Error(`BROWSER_RUNTIME_HTTP_${res.status}`);
      }
      return (await res.json()) as T;
    } finally {
      clearTimeout(timeout);
    }
  }

  async status(): Promise<RuntimeStatus> {
    try {
      const result = await this.request<RuntimeStatus>('/status');
      return { ...result, mode: 'external', endpoint: this.baseUrl };
    } catch (err) {
      return {
        available: false,
        mode: 'external',
        endpoint: this.baseUrl,
        message: err instanceof Error ? err.message : 'BROWSER_RUNTIME_UNREACHABLE',
      };
    }
  }

  private async post<T>(path: string, input: { signal?: AbortSignal } & Record<string, unknown>): Promise<T> {
    const { signal, ...body } = input;
    return this.request<T>(path, body, signal);
  }

  async createSession(input: { sessionId: string; workspaceId: string; url?: string; signal?: AbortSignal }): Promise<RuntimeSessionResult> {
    return this.post<RuntimeSessionResult>('/sessions', input);
  }

  async navigate(input: { runtimeSessionId: string; tabId: string; url: string; signal?: AbortSignal }): Promise<{ url: string; title: string }> {
    return this.post<{ url: string; title: string }>(`/sessions/${encodeURIComponent(input.runtimeSessionId)}/navigate`, input);
  }

  async back(input: { runtimeSessionId: string; tabId: string; signal?: AbortSignal }): Promise<{ url: string; title: string }> {
    return this.post<{ url: string; title: string }>(`/sessions/${encodeURIComponent(input.runtimeSessionId)}/back`, input);
  }

  async forward(input: { runtimeSessionId: string; tabId: string; signal?: AbortSignal }): Promise<{ url: string; title: string }> {
    return this.post<{ url: string; title: string }>(`/sessions/${encodeURIComponent(input.runtimeSessionId)}/forward`, input);
  }

  async reload(input: { runtimeSessionId: string; tabId: string; signal?: AbortSignal }): Promise<{ url: string; title: string }> {
    return this.post<{ url: string; title: string }>(`/sessions/${encodeURIComponent(input.runtimeSessionId)}/reload`, input);
  }

  async tabs(input: { runtimeSessionId: string; signal?: AbortSignal }): Promise<{ tabs: { id: string; url: string; title: string }[] }> {
    return this.post<{ tabs: { id: string; url: string; title: string }[] }>(`/sessions/${encodeURIComponent(input.runtimeSessionId)}/tabs`, input);
  }

  async newTab(input: { runtimeSessionId: string; url?: string; signal?: AbortSignal }): Promise<{ tab: { id: string; url: string; title: string } }> {
    return this.post<{ tab: { id: string; url: string; title: string } }>(`/sessions/${encodeURIComponent(input.runtimeSessionId)}/tabs/new`, input);
  }

  async closeTab(input: { runtimeSessionId: string; tabId: string }): Promise<{ ok: true }> {
    return this.post<{ ok: true }>(`/sessions/${encodeURIComponent(input.runtimeSessionId)}/tabs/close`, input);
  }

  async read(input: { runtimeSessionId: string; tabId: string }): Promise<{ title: string; url: string; text: string }> {
    return this.post<{ title: string; url: string; text: string }>(`/sessions/${encodeURIComponent(input.runtimeSessionId)}/read`, input);
  }

  async click(input: { runtimeSessionId: string; tabId: string; selector: string; signal?: AbortSignal }): Promise<{ ok: true }> {
    return this.post<{ ok: true }>(`/sessions/${encodeURIComponent(input.runtimeSessionId)}/click`, input);
  }

  async type(input: { runtimeSessionId: string; tabId: string; selector: string; text: string; signal?: AbortSignal }): Promise<{ ok: true }> {
    return this.post<{ ok: true }>(`/sessions/${encodeURIComponent(input.runtimeSessionId)}/type`, input);
  }

  async screenshot(input: { runtimeSessionId: string; tabId: string }): Promise<{ mimeType: string; base64: string }> {
    return this.post<{ mimeType: string; base64: string }>(`/sessions/${encodeURIComponent(input.runtimeSessionId)}/screenshot`, input);
  }

  async wait(input: { runtimeSessionId: string; tabId: string; selector?: string; ms?: number; signal?: AbortSignal }): Promise<{ ok: true }> {
    return this.post<{ ok: true }>(`/sessions/${encodeURIComponent(input.runtimeSessionId)}/wait`, input);
  }

  async download(input: { runtimeSessionId: string; tabId: string; url: string; signal?: AbortSignal }): Promise<{ fileName: string; size: number; approved: false }> {
    return this.post<{ fileName: string; size: number; approved: false }>(`/sessions/${encodeURIComponent(input.runtimeSessionId)}/download`, input);
  }

  async closeSession(input: { runtimeSessionId: string }): Promise<{ ok: true }> {
    return this.post<{ ok: true }>(`/sessions/${encodeURIComponent(input.runtimeSessionId)}/close`, input);
  }
}

export function createBrowserRuntimeFromEnv(): BrowserRuntimeAdapter {
  const configured = (process.env.BROWSER_RUNTIME_URL || '').trim();
  if (!configured) return new UnavailableRuntimeAdapter();
  try {
    const parsed = new URL(configured);
    if (!['http:', 'https:'].includes(parsed.protocol)) return new UnavailableRuntimeAdapter();
    return new HttpBrowserRuntimeAdapter(configured, (process.env.BROWSER_RUNTIME_TOKEN || '').trim() || null);
  } catch {
    return new UnavailableRuntimeAdapter();
  }
}

/**
 * Validates a browser navigation target. Literal private/loopback/metadata IPs
 * are rejected, and hostnames are resolved so DNS names pointing at private
 * addresses cannot bypass the literal check.
 */
export async function validateBrowserUrl(raw: string): Promise<string> {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('INVALID_URL');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('URL_PROTOCOL_NOT_ALLOWED');
  if (parsed.username || parsed.password) throw new Error('URL_CREDENTIALS_NOT_ALLOWED');
  const host = parsed.hostname.replace(/^\[|\]$/g, '');
  if (!host) throw new Error('URL_HOST_NOT_ALLOWED');
  if (isBlockedHost(host)) throw new Error('URL_HOST_NOT_ALLOWED');
  if (isIP(host) === 0) {
    const addresses = await resolveHostAddresses(host);
    if (addresses.some((address) => isBlockedAddress(address))) throw new Error('URL_HOST_NOT_ALLOWED');
  }
  return parsed.toString();
}

const RUNTIME_URL_PROTOCOLS = ['http:', 'https:', 'about:', 'data:', 'blob:'];

/**
 * Post-action URL check (B-07, lite). The browser can end up on a URL the
 * caller never supplied (redirect, meta/JS navigation, history entry, click
 * target, popup). Before the gateway persists or returns a runtime-reported
 * URL it must at least pass the protocol allowlist and the literal/pattern
 * host blocklist. Deliberately NO DNS lookup here: hostnames that resolve to
 * private addresses are enforced at request time inside the runtime hosts
 * (Playwright `context.route` / CDP `Fetch`), and keeping this synchronous
 * keeps offline/fake runtimes working.
 */
export function assertSafeRuntimeUrl(raw: string): void {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) return;
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error('RUNTIME_URL_INVALID');
  }
  if (!RUNTIME_URL_PROTOCOLS.includes(parsed.protocol)) throw new Error('RUNTIME_URL_NOT_ALLOWED');
  if (parsed.username || parsed.password) throw new Error('RUNTIME_URL_NOT_ALLOWED');
  if (parsed.protocol === 'blob:' || parsed.protocol === 'data:') return; // opaque, no host
  const host = parsed.hostname.replace(/^\[|\]$/g, '');
  if (!host) {
    if (parsed.protocol === 'about:') return; // about:blank
    throw new Error('RUNTIME_URL_BLOCKED');
  }
  if (isBlockedHost(host)) throw new Error('RUNTIME_URL_BLOCKED');
}

export type BrowserActor = { type: 'human' | 'agent'; id: string };

export type BrowserActorValidationHost = {
  validateAgent(workspaceId: string, agentId: string): Promise<{ role: string; name: string } | null>;
  checkPermission(actorRole: string | null, action: string): boolean;
};

/**
 * Resolves the acting identity for browser REST actions (B-15).
 *
 * - Humans are ALWAYS bound to the authenticated caller (`userId`); a
 *   body-supplied actorId/agentId is ignored, so a member cannot act as the
 *   recorded controller or as another user.
 * - An `actorType: 'agent'` claim is only honoured when it names a
 *   workspace-local, enabled agent (`validateAgent`) whose role holds the
 *   specific browser permission (`checkPermission`). Otherwise it throws
 *   `AGENT_NOT_ALLOWED` / `PERMISSION_DENIED` (routes map this to HTTP 403).
 */
export async function resolveBrowserActorFromBody(
  host: BrowserActorValidationHost,
  input: { workspaceId: string; userId: string; body: unknown; action: string },
): Promise<BrowserActor> {
  const body = (input.body && typeof input.body === 'object' ? input.body : {}) as Record<string, unknown>;
  if (body.actorType !== 'agent') return { type: 'human', id: input.userId };
  const agentId = String(body.agentId ?? body.actorId ?? '').trim();
  if (!agentId) throw new Error('AGENT_NOT_ALLOWED');
  const agent = await host.validateAgent(input.workspaceId, agentId);
  // validateAgent returns null for unknown/disabled/cross-workspace agents.
  if (!agent) throw new Error('AGENT_NOT_ALLOWED');
  if (!input.action || !host.checkPermission(agent.role, input.action)) throw new Error('PERMISSION_DENIED');
  return { type: 'agent', id: agentId };
}

export function browserPermissionsForRole(role: string): Set<string> {
  return BROWSER_PERMISSIONS[role] ?? new Set(['session:status']);
}

const STOP_ABORT_POLL_MS = 200;

export class BrowserGateway {
  private readonly sessions = new Map<string, BrowserSession>();
  private readonly runtime: BrowserRuntimeAdapter;

  constructor(runtime: BrowserRuntimeAdapter = createBrowserRuntimeFromEnv()) {
    this.runtime = runtime;
  }

  getRuntime(): BrowserRuntimeAdapter { return this.runtime; }

  async runtimeStatus(): Promise<RuntimeStatus> { return this.runtime.status(); }

  /**
   * Dispatches a side-effecting runtime call with STOP cancellation (B-22/B-24):
   * - the authoritative gate is re-checked immediately before dispatch (call
   *   time, fail-closed) so a raised STOP never reaches the runtime,
   * - while the call is in flight the gate is polled every 200ms; when STOP
   *   flips, the per-action AbortController aborts and the adapter forwards the
   *   signal to the runtime request (Http: AbortSignal.any with the 15s timeout),
   * - the poll interval is always cleared, and
   * - a `STOP_ACTIVE:<scope>` error is thrown. Side effects that already
   *   completed before the abort are NOT reported as undone.
   * Containment actions (closeSession/releaseControl/takeover/closeTab) never
   * go through this wrapper and stay available during STOP.
   */
  private async dispatch<T>(scope: string, run: (signal: AbortSignal) => Promise<T>): Promise<T> {
    if (stopGateActive()) throw new StopGateError(scope);
    const controller = new AbortController();
    const timer = setInterval(() => {
      try {
        if (stopGateActive()) controller.abort(new StopGateError(scope));
      } catch {
        controller.abort(new StopGateError(scope));
      }
    }, STOP_ABORT_POLL_MS);
    const handle = timer as unknown as { unref?: () => void };
    if (typeof handle.unref === 'function') handle.unref();
    try {
      return await run(controller.signal);
    } catch (error) {
      if (controller.signal.aborted) {
        const reason = controller.signal.reason;
        throw reason instanceof Error ? reason : new StopGateError(scope);
      }
      throw error;
    } finally {
      clearInterval(timer);
    }
  }

  async createSession(workspaceId: string, ownerUserId: string, initialUrl?: string): Promise<BrowserSession> {
    assertStopClear('browser.createSession');
    const now = nowIso();
    const session: BrowserSession = {
      id: crypto.randomUUID(),
      workspaceId,
      ownerUserId,
      activeTabId: '',
      tabs: [],
      url: '',
      controllerState: 'HUMAN_CONTROL',
      controllerActorType: 'human',
      controllerActorId: ownerUserId,
      controllerExpiresAt: null,
      pendingControlRequestId: null,
      pendingControlAgentId: null,
      createdAt: now,
      updatedAt: now,
      runtimeSessionId: null,
      disconnected: false,
    };
    const url = initialUrl ? await validateBrowserUrl(initialUrl) : undefined;
    assertStopClear('browser.createSession');
    const status = await this.runtime.status();
    if (status.available) {
      try {
        const res = await this.dispatch('browser.createSession', (signal) => this.runtime.createSession({ sessionId: session.id, workspaceId, url, signal }));
        session.runtimeSessionId = res.runtimeSessionId;
        if (url) {
          const runtimeSessionId = session.runtimeSessionId;
          const nav = await this.dispatch('browser.navigate', (signal) => this.runtime.navigate({ runtimeSessionId, tabId: session.activeTabId || 'tab-1', url, signal }));
          assertSafeRuntimeUrl(nav.url);
          if (!session.activeTabId) session.activeTabId = 'tab-1';
          session.tabs = [{ id: session.activeTabId, url: nav.url, title: nav.title, createdAt: now }];
          session.url = nav.url;
        } else {
          const runtimeSessionId = session.runtimeSessionId;
          // B-24: the follow-up tab listing is dispatched too, so it gets its own
          // pre-dispatch STOP check and mid-flight abort.
          const tabs = await this.dispatch('browser.tabs', (signal) => this.runtime.tabs({ runtimeSessionId, signal }));
          for (const tab of tabs.tabs) assertSafeRuntimeUrl(tab.url);
          session.tabs = tabs.tabs.map((tab) => ({ id: tab.id, url: tab.url, title: tab.title, createdAt: now }));
          session.activeTabId = session.tabs[0]?.id ?? '';
          session.url = session.tabs[0]?.url ?? '';
        }
      } catch (error) {
        // The runtime session was already created; do not leak it when the
        // follow-up dispatch aborts or its URL is rejected. Containment only.
        if (session.runtimeSessionId) {
          try { await this.runtime.closeSession({ runtimeSessionId: session.runtimeSessionId }); } catch { /* best effort */ }
        }
        throw error;
      assertStopClear('browser.createSession');
      const res = await this.runtime.createSession({ sessionId: session.id, workspaceId, url });
      session.runtimeSessionId = res.runtimeSessionId;
      if (url) {
        assertStopClear('browser.createSession');
        const nav = await this.runtime.navigate({ runtimeSessionId: session.runtimeSessionId, tabId: session.activeTabId || 'tab-1', url });
        if (!session.activeTabId) session.activeTabId = 'tab-1';
        session.tabs = [{ id: session.activeTabId, url: nav.url, title: nav.title, createdAt: now }];
        session.url = nav.url;
      } else {
        const tabs = await this.runtime.tabs({ runtimeSessionId: session.runtimeSessionId });
        session.tabs = tabs.tabs.map((tab) => ({ id: tab.id, url: tab.url, title: tab.title, createdAt: now }));
        session.activeTabId = session.tabs[0]?.id ?? '';
        session.url = session.tabs[0]?.url ?? '';
      }
    } else {
      session.disconnected = true;
      session.controllerState = 'SESSION_DISCONNECTED';
    }
    this.sessions.set(session.id, session);
    await writeAuditEvent({ workspaceId, userId: ownerUserId, runId: null, type: 'browser_session_created', actor: ownerUserId, data: { sessionId: session.id, runtimeAvailable: status.available } });
    return { ...session, tabs: session.tabs.map((tab) => ({ ...tab })) };
  }

  listSessions(workspaceId: string): BrowserSession[] {
    return Array.from(this.sessions.values())
      .filter((session) => session.workspaceId === workspaceId)
      .map((session) => this.refreshController(session));
  }

  getSession(workspaceId: string, sessionId: string): BrowserSession | null {
    const session = this.sessions.get(sessionId);
    if (!session || session.workspaceId !== workspaceId) return null;
    return this.refreshController(session);
  }

  async closeSession(workspaceId: string, sessionId: string, actorId: string): Promise<boolean> {
    // Close is containment/cleanup; allowed during STOP.
    const session = this.getSession(workspaceId, sessionId);
    if (!session) return false;
    if (session.runtimeSessionId) {
      try { await this.runtime.closeSession({ runtimeSessionId: session.runtimeSessionId }); } catch { /* best effort */ }
    }
    this.sessions.delete(sessionId);
    await writeAuditEvent({ workspaceId, userId: session.ownerUserId, runId: null, type: 'browser_session_closed', actor: actorId, data: { sessionId } });
    return true;
  }

  private refreshController(session: BrowserSession): BrowserSession {
    if (session.controllerState === 'AGENT_CONTROL' && session.controllerExpiresAt && new Date(session.controllerExpiresAt).getTime() <= Date.now()) {
      session.controllerState = 'HUMAN_CONTROL';
      session.controllerActorType = 'human';
      session.controllerActorId = session.ownerUserId;
      session.controllerExpiresAt = null;
      session.updatedAt = nowIso();
    }
    return session;
  }

  private assertController(session: BrowserSession, actorType: 'human' | 'agent', actorId: string): void {
    const refreshed = this.refreshController(session);
    if (refreshed.controllerState === 'SESSION_LOCKED') throw new Error('SESSION_LOCKED');
    if (refreshed.controllerState === 'SESSION_DISCONNECTED') throw new Error('SESSION_DISCONNECTED');
    if (actorType === 'human') {
      if (refreshed.controllerActorType !== 'human' || refreshed.controllerActorId !== actorId) {
        // humans may always take over, but direct action requires control or takeover
        throw new Error('HUMAN_CONTROL_REQUIRED');
      }
      return;
    }
    if (refreshed.controllerState !== 'AGENT_CONTROL' || refreshed.controllerActorType !== 'agent' || refreshed.controllerActorId !== actorId) {
      throw new Error('AGENT_CONTROL_REQUIRED');
    }
  }

  private async withRuntime(session: BrowserSession): Promise<string> {
    if (!session.runtimeSessionId) throw new Error('BROWSER_RUNTIME_UNAVAILABLE');
    return session.runtimeSessionId;
  }

  async requestControl(workspaceId: string, sessionId: string, agentId: string): Promise<BrowserSession> {
    assertStopClear('browser.control.request');
    const session = this.getSession(workspaceId, sessionId);
    if (!session) throw new Error('SESSION_NOT_FOUND');
    const agent: any = await withWorkspaceTransaction(workspaceId, (tx: any) => tx.agentDefinition.findUnique({ where: { id: agentId } }));
    if (!agent || !agent.enabled || agent.workspaceId !== workspaceId) throw new Error('AGENT_NOT_ALLOWED');
    this.refreshController(session);
    session.controllerState = 'AGENT_REQUESTED';
    session.pendingControlRequestId = crypto.randomUUID();
    session.pendingControlAgentId = agentId;
    session.updatedAt = nowIso();
    await writeAuditEvent({ workspaceId, userId: session.ownerUserId, runId: null, type: 'browser_control_requested', actor: agentId, data: { sessionId, requestId: session.pendingControlRequestId } });
    return { ...session };
  }

  async approveControl(workspaceId: string, sessionId: string, humanUserId: string, agentId: string, durationMs = 30000): Promise<BrowserSession> {
    assertStopClear('browser.control.approve');
    const session = this.getSession(workspaceId, sessionId);
    if (!session) throw new Error('SESSION_NOT_FOUND');
    if (session.pendingControlAgentId !== agentId || session.controllerState !== 'AGENT_REQUESTED') throw new Error('NO_PENDING_CONTROL_REQUEST');
    session.controllerState = 'AGENT_CONTROL';
    session.controllerActorType = 'agent';
    session.controllerActorId = agentId;
    session.controllerExpiresAt = new Date(Date.now() + Math.max(1000, Math.min(durationMs, 300000))).toISOString();
    session.pendingControlRequestId = null;
    session.pendingControlAgentId = null;
    session.updatedAt = nowIso();
    await writeAuditEvent({ workspaceId, userId: humanUserId, runId: null, type: 'browser_control_granted', actor: humanUserId, data: { sessionId, agentId, expiresAt: session.controllerExpiresAt } });
    return { ...session };
  }

  async releaseControl(workspaceId: string, sessionId: string, actorId: string): Promise<BrowserSession> {
    // Release is a containment action; allowed during STOP to return control to human.
    const session = this.getSession(workspaceId, sessionId);
    if (!session) throw new Error('SESSION_NOT_FOUND');
    session.controllerState = 'HUMAN_CONTROL';
    session.controllerActorType = 'human';
    session.controllerActorId = session.ownerUserId;
    session.controllerExpiresAt = null;
    session.pendingControlRequestId = null;
    session.pendingControlAgentId = null;
    session.updatedAt = nowIso();
    await writeAuditEvent({ workspaceId, userId: session.ownerUserId, runId: null, type: 'browser_control_released', actor: actorId, data: { sessionId } });
    return { ...session };
  }

  async takeover(workspaceId: string, sessionId: string, humanUserId: string): Promise<BrowserSession> {
    // Human takeover is a safety action; allowed during STOP.
    const session = this.getSession(workspaceId, sessionId);
    if (!session) throw new Error('SESSION_NOT_FOUND');
    const previousActor = session.controllerActorId;
    session.controllerState = 'HUMAN_TAKEOVER';
    session.controllerActorType = 'human';
    session.controllerActorId = humanUserId;
    session.controllerExpiresAt = null;
    session.pendingControlRequestId = null;
    session.pendingControlAgentId = null;
    session.updatedAt = nowIso();
    await writeAuditEvent({ workspaceId, userId: humanUserId, runId: null, type: 'browser_human_takeover', actor: humanUserId, data: { sessionId, previousActor } });
    session.controllerState = 'HUMAN_CONTROL';
    session.updatedAt = nowIso();
    return { ...session };
  }

  async navigate(workspaceId: string, sessionId: string, actorType: 'human' | 'agent', actorId: string, url: string): Promise<BrowserSession & { result: { url: string; title: string } }> {
    assertStopClear('browser.navigate');
    const session = this.getSession(workspaceId, sessionId);
    if (!session) throw new Error('SESSION_NOT_FOUND');
    const normalized = await validateBrowserUrl(url);
    this.assertController(session, actorType, actorId);
    if (session.disconnected || !session.runtimeSessionId) throw new Error('SESSION_DISCONNECTED');
    const runtimeSessionId = session.runtimeSessionId;
    const result = await this.dispatch('browser.navigate', (signal) => this.runtime.navigate({ runtimeSessionId, tabId: session.activeTabId, url: normalized, signal }));
    // Post-redirect/JS-navigation URL from the browser must not point at a
    // private/metadata literal target (B-07 lite check).
    assertSafeRuntimeUrl(result.url);
    assertStopClear('browser.navigate');
    const result = await this.runtime.navigate({ runtimeSessionId: session.runtimeSessionId, tabId: session.activeTabId, url: normalized });
    session.url = result.url;
    session.tabs = session.tabs.map((tab) => tab.id === session.activeTabId ? { ...tab, url: result.url, title: result.title } : tab);
    session.updatedAt = nowIso();
    await writeAuditEvent({ workspaceId, userId: session.ownerUserId, runId: null, type: 'browser_navigate', actor: actorId, data: { sessionId, url: normalized, finalUrl: result.url } });
    return { ...session, result };
  }

  async back(workspaceId: string, sessionId: string, actorType: 'human' | 'agent', actorId: string) {
    assertStopClear('browser.back');
    const session = this.getRequired(workspaceId, sessionId);
    this.assertController(session, actorType, actorId);
    const runtimeSessionId = await this.withRuntime(session);
    const result = await this.dispatch('browser.back', (signal) => this.runtime.back({ runtimeSessionId, tabId: session.activeTabId, signal }));
    this.updateTab(session, result); await this.audit(workspaceId, session, actorId, 'browser_back', { url: result.url });
    assertStopClear('browser.back');
    const result = await this.runtime.back({ runtimeSessionId, tabId: session.activeTabId });
    this.updateTab(session, result); await this.audit(workspaceId, session, actorId, 'browser_back', {});
    return { ...session, result };
  }

  async forward(workspaceId: string, sessionId: string, actorType: 'human' | 'agent', actorId: string) {
    assertStopClear('browser.forward');
    const session = this.getRequired(workspaceId, sessionId);
    this.assertController(session, actorType, actorId);
    const runtimeSessionId = await this.withRuntime(session);
    const result = await this.dispatch('browser.forward', (signal) => this.runtime.forward({ runtimeSessionId, tabId: session.activeTabId, signal }));
    this.updateTab(session, result); await this.audit(workspaceId, session, actorId, 'browser_forward', { url: result.url });
    assertStopClear('browser.forward');
    const result = await this.runtime.forward({ runtimeSessionId, tabId: session.activeTabId });
    this.updateTab(session, result); await this.audit(workspaceId, session, actorId, 'browser_forward', {});
    return { ...session, result };
  }

  async reload(workspaceId: string, sessionId: string, actorType: 'human' | 'agent', actorId: string) {
    assertStopClear('browser.reload');
    const session = this.getRequired(workspaceId, sessionId);
    this.assertController(session, actorType, actorId);
    const runtimeSessionId = await this.withRuntime(session);
    const result = await this.dispatch('browser.reload', (signal) => this.runtime.reload({ runtimeSessionId, tabId: session.activeTabId, signal }));
    this.updateTab(session, result); await this.audit(workspaceId, session, actorId, 'browser_reload', { url: result.url });
    assertStopClear('browser.reload');
    const result = await this.runtime.reload({ runtimeSessionId, tabId: session.activeTabId });
    this.updateTab(session, result); await this.audit(workspaceId, session, actorId, 'browser_reload', {});
    return { ...session, result };
  }

  async tabs(workspaceId: string, sessionId: string) {
    assertStopClear('browser.tabs');
    const session = this.getRequired(workspaceId, sessionId);
    const runtimeSessionId = session.runtimeSessionId;
    if (runtimeSessionId) {
      assertStopClear('browser.tabs');
      const result = await this.runtime.tabs({ runtimeSessionId });
      for (const tab of result.tabs) assertSafeRuntimeUrl(tab.url);
      session.tabs = result.tabs.map((tab) => ({ id: tab.id, url: tab.url, title: tab.title, createdAt: nowIso() }));
      if (!session.tabs.some((tab) => tab.id === session.activeTabId)) session.activeTabId = session.tabs[0]?.id ?? session.activeTabId;
      session.url = session.tabs.find((tab) => tab.id === session.activeTabId)?.url ?? session.url;
    }
    session.updatedAt = nowIso();
    return { ...session };
  }

  async activateTab(workspaceId: string, sessionId: string, tabId: string): Promise<BrowserSession> {
    assertStopClear('browser.activateTab');
    const session = this.getRequired(workspaceId, sessionId);
    if (!session.tabs.some((tab) => tab.id === tabId)) throw new Error('TAB_NOT_FOUND');
    session.activeTabId = tabId;
    session.url = session.tabs.find((tab) => tab.id === tabId)?.url ?? session.url;
    session.updatedAt = nowIso();
    await this.audit(workspaceId, session, 'human', 'browser_activate_tab', { tabId });
    return { ...session };
  }

  async newTab(workspaceId: string, sessionId: string, actorType: 'human' | 'agent', actorId: string, url?: string) {
    assertStopClear('browser.newTab');
    const session = this.getRequired(workspaceId, sessionId);
    this.assertController(session, actorType, actorId);
    const runtimeSessionId = await this.withRuntime(session);
    const normalized = url ? await validateBrowserUrl(url) : undefined;
    const result = await this.dispatch('browser.newTab', (signal) => this.runtime.newTab({ runtimeSessionId, url: normalized, signal }));
    assertSafeRuntimeUrl(result.tab.url);
    assertStopClear('browser.newTab');
    const result = await this.runtime.newTab({ runtimeSessionId, url: normalized });
    const tab = { id: result.tab.id, url: result.tab.url, title: result.tab.title, createdAt: nowIso() };
    session.tabs.push(tab);
    session.activeTabId = tab.id;
    session.url = tab.url;
    session.updatedAt = nowIso();
    await this.audit(workspaceId, session, actorId, 'browser_new_tab', { tabId: tab.id, url: tab.url });
    return { ...session, tab };
  }

  async closeTab(workspaceId: string, sessionId: string, actorType: 'human' | 'agent', actorId: string, tabId: string) {
    assertStopClear('browser.closeTab');
    const session = this.getRequired(workspaceId, sessionId);
    this.assertController(session, actorType, actorId);
    const runtimeSessionId = await this.withRuntime(session);
    assertStopClear('browser.closeTab');
    await this.runtime.closeTab({ runtimeSessionId, tabId });
    session.tabs = session.tabs.filter((tab) => tab.id !== tabId);
    if (session.activeTabId === tabId) session.activeTabId = session.tabs[0]?.id ?? '';
    session.url = session.tabs.find((tab) => tab.id === session.activeTabId)?.url ?? '';
    session.updatedAt = nowIso();
    await this.audit(workspaceId, session, actorId, 'browser_close_tab', { tabId });
    return { ...session };
  }

  async read(workspaceId: string, sessionId: string) {
    assertStopClear('browser.read');
    const session = this.getRequired(workspaceId, sessionId);
    const runtimeSessionId = await this.withRuntime(session);
    const result = await this.runtime.read({ runtimeSessionId, tabId: session.activeTabId });
    assertSafeRuntimeUrl(result?.url ?? '');
    return result;
    assertStopClear('browser.read');
    return this.runtime.read({ runtimeSessionId, tabId: session.activeTabId });
  }

  async click(workspaceId: string, sessionId: string, actorType: 'human' | 'agent', actorId: string, selector: string) {
    assertStopClear('browser.click');
    const session = this.getRequired(workspaceId, sessionId);
    this.assertController(session, actorType, actorId);
    const runtimeSessionId = await this.withRuntime(session);
    const result = await this.dispatch('browser.click', (signal) => this.runtime.click({ runtimeSessionId, tabId: session.activeTabId, selector, signal }));
    assertStopClear('browser.click');
    const result = await this.runtime.click({ runtimeSessionId, tabId: session.activeTabId, selector });
    await this.audit(workspaceId, session, actorId, 'browser_click', { selector });
    return result;
  }

  async type(workspaceId: string, sessionId: string, actorType: 'human' | 'agent', actorId: string, selector: string, text: string) {
    assertStopClear('browser.type');
    const session = this.getRequired(workspaceId, sessionId);
    this.assertController(session, actorType, actorId);
    const runtimeSessionId = await this.withRuntime(session);
    const result = await this.dispatch('browser.type', (signal) => this.runtime.type({ runtimeSessionId, tabId: session.activeTabId, selector, text, signal }));
    assertStopClear('browser.type');
    const result = await this.runtime.type({ runtimeSessionId, tabId: session.activeTabId, selector, text });
    await this.audit(workspaceId, session, actorId, 'browser_type', { selector, length: text.length });
    return result;
  }

  async screenshot(workspaceId: string, sessionId: string) {
    assertStopClear('browser.screenshot');
    const session = this.getRequired(workspaceId, sessionId);
    const runtimeSessionId = await this.withRuntime(session);
    assertStopClear('browser.screenshot');
    return this.runtime.screenshot({ runtimeSessionId, tabId: session.activeTabId });
  }

  async wait(workspaceId: string, sessionId: string, actorType: 'human' | 'agent', actorId: string, selector?: string, ms?: number) {
    assertStopClear('browser.wait');
    const session = this.getRequired(workspaceId, sessionId);
    this.assertController(session, actorType, actorId);
    const runtimeSessionId = await this.withRuntime(session);
    return this.dispatch('browser.wait', (signal) => this.runtime.wait({ runtimeSessionId, tabId: session.activeTabId, selector, ms, signal }));
    assertStopClear('browser.wait');
    return this.runtime.wait({ runtimeSessionId, tabId: session.activeTabId, selector, ms });
  }

  async download(workspaceId: string, sessionId: string, actorType: 'human' | 'agent', actorId: string, url: string) {
    assertStopClear('browser.download');
    const session = this.getRequired(workspaceId, sessionId);
    this.assertController(session, actorType, actorId);
    const runtimeSessionId = await this.withRuntime(session);
    const normalized = await validateBrowserUrl(url);
    const result = await this.dispatch('browser.download', (signal) => this.runtime.download({ runtimeSessionId, tabId: session.activeTabId, url: normalized, signal }));
    assertStopClear('browser.download');
    const result = await this.runtime.download({ runtimeSessionId, tabId: session.activeTabId, url: normalized });
    await this.audit(workspaceId, session, actorId, 'browser_download', { url: normalized });
    return result;
  }

  checkPermission(actorRole: string | null, action: string): boolean {
    if (!actorRole) return false;
    return browserPermissionsForRole(actorRole).has(action);
  }

  async validateAgent(workspaceId: string, agentId: string): Promise<{ role: string; name: string } | null> {
    try {
      return await withWorkspaceTransaction(workspaceId, async (tx: any) => {
        const row: any = await tx.agentDefinition.findUnique({ where: { id: agentId } });
        if (!row || row.workspaceId !== workspaceId || !row.enabled) return null;
        return { role: String(row.role), name: String(row.name) };
      });
    } catch {
      return null;
    }
  }

  private getRequired(workspaceId: string, sessionId: string): BrowserSession {
    const session = this.getSession(workspaceId, sessionId);
    if (!session) throw new Error('SESSION_NOT_FOUND');
    return session;
  }

  private updateTab(session: BrowserSession, result: { url: string; title: string }): void {
    // History navigation can land on a URL that was never validated (B-07).
    assertSafeRuntimeUrl(result.url);
    session.tabs = session.tabs.map((tab) => tab.id === session.activeTabId ? { ...tab, url: result.url, title: result.title } : tab);
    session.url = result.url;
    session.updatedAt = nowIso();
  }

  private async audit(workspaceId: string, session: BrowserSession, actor: string, type: string, data: Record<string, unknown>): Promise<void> {
    try {
      await writeAuditEvent({ workspaceId, userId: session.ownerUserId, runId: null, type, actor, data: { sessionId: session.id, ...data } });
    } catch {
      // audit must not mask browser operation results
    }
  }
}

let defaultGateway: BrowserGateway | null = null;

export function getBrowserGateway(): BrowserGateway {
  if (!defaultGateway) defaultGateway = new BrowserGateway(createBrowserRuntimeFromEnv());
  return defaultGateway;
}

export function createBrowserGateway(runtime?: BrowserRuntimeAdapter): BrowserGateway {
  return new BrowserGateway(runtime);
}

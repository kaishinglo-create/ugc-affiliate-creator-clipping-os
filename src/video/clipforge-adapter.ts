import { assertStopClear } from '../stop-gate.js';
import { redactText } from '../../lib/redaction.js';

export const CLIPFORGE_DEFAULT_BASE_URL = 'http://127.0.0.1:3000';
export const CLIPFORGE_MAX_BODY_BYTES = 256 * 1024;

export type ClipforgeStudioStatus = 'not_configured' | 'configured' | 'unreachable' | 'error';

export type ClipforgeConfig = {
  enabled: boolean;
  baseUrl: string | null;
  timeoutMs: number;
};

export function readClipforgeConfig(env: NodeJS.ProcessEnv = process.env): ClipforgeConfig {
  const enabled = env.CLIPFORGE_ENABLED === 'true';
  const raw = String(env.CLIPFORGE_BASE_URL ?? '').trim();
  const baseUrl = raw ? normalizeBaseUrl(raw) : null;
  const timeoutMs = Math.max(1000, Number(env.CLIPFORGE_TIMEOUT_MS ?? 15000) || 15000);
  return { enabled, baseUrl, timeoutMs };
}

export function normalizeBaseUrl(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    if (url.username || url.password) return null;
    url.search = '';
    url.hash = '';
    return url.origin + url.pathname.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function clipforgeStatus(env: NodeJS.ProcessEnv = process.env) {
  const cfg = readClipforgeConfig(env);
  return {
    provider: 'clipforge' as const,
    enabled: cfg.enabled,
    configured: cfg.enabled && Boolean(cfg.baseUrl),
    baseUrlConfigured: Boolean(cfg.baseUrl),
    freeOnly: true,
    productionEnabled: false,
    liveVerified: false,
    integrationMode: 'http_adapter_separate_service',
    license: 'upstream-agpl-3.0-only-separate-service',
  };
}

async function readJsonLimited(res: Response): Promise<unknown> {
  const text = await res.text();
  if (text.length > CLIPFORGE_MAX_BODY_BYTES) {
    throw Object.assign(new Error('CLIPFORGE_RESPONSE_TOO_LARGE'), { code: 'CLIPFORGE_RESPONSE_TOO_LARGE' });
  }
  try { return text ? JSON.parse(text) : null; } catch { return { raw: text.slice(0, 4000) }; }
}

export class ClipforgeAdapter {
  private readonly cfg: ClipforgeConfig;
  private readonly fetchImpl: typeof fetch;

  constructor(cfg: ClipforgeConfig, fetchImpl: typeof fetch = fetch) {
    this.cfg = cfg;
    this.fetchImpl = fetchImpl;
  }

  isConfigured() {
    return this.cfg.enabled && Boolean(this.cfg.baseUrl);
  }

  private requireConfigured() {
    if (!this.cfg.enabled) throw Object.assign(new Error('CLIPFORGE_DISABLED'), { code: 'CLIPFORGE_DISABLED' });
    if (!this.cfg.baseUrl) throw Object.assign(new Error('CLIPFORGE_NOT_CONFIGURED'), { code: 'CLIPFORGE_NOT_CONFIGURED' });
  }

  private async request(path: string, init?: RequestInit): Promise<Response> {
    this.requireConfigured();
    const base = this.cfg.baseUrl as string;
    const safePath = path.startsWith('/') ? path : `/${path}`;
    const url = `${base}${safePath}`;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), this.cfg.timeoutMs);
    try {
      return await this.fetchImpl(url, { ...init, redirect: 'error', signal: ctrl.signal });
    } finally {
      clearTimeout(t);
    }
  }

  async health(): Promise<{ status: ClipforgeStudioStatus; configured: boolean; baseUrlConfigured: boolean; detail?: string; upstream?: unknown }> {
    const cfg = this.cfg;
    if (!cfg.enabled || !cfg.baseUrl) {
      return { status: 'not_configured', configured: this.isConfigured(), baseUrlConfigured: Boolean(cfg.baseUrl) };
    }
    try {
      const res = await this.request('/api/health');
      const body = await readJsonLimited(res).catch(() => null);
      if (!res.ok) return { status: 'error', configured: true, baseUrlConfigured: true, detail: `HTTP_${res.status}`, upstream: body };
      return { status: 'configured', configured: true, baseUrlConfigured: true, upstream: body };
    } catch (err) {
      return { status: 'unreachable', configured: true, baseUrlConfigured: true, detail: err instanceof Error ? err.message : 'UNREACHABLE' };
    }
  }

  async listProjects(): Promise<unknown> {
    assertStopClear('clipforge.list_projects');
    const res = await this.request('/api/project');
    return readJsonLimited(res);
  }

  async getProject(id: string): Promise<unknown> {
    assertStopClear('clipforge.get_project');
    const safeId = encodeURIComponent(String(id || '').trim());
    if (!safeId) throw Object.assign(new Error('INVALID_PROJECT_ID'), { code: 'INVALID_PROJECT_ID' });
    const res = await this.request(`/api/project/${safeId}`);
    return readJsonLimited(res);
  }

  async createProject(body: Record<string, unknown>): Promise<unknown> {
    assertStopClear('clipforge.create_project');
    const res = await this.request('/api/project', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) });
    return readJsonLimited(res);
  }

  async listVoices(): Promise<unknown> {
    assertStopClear('clipforge.list_voices');
    const res = await this.request('/api/tts/free');
    return readJsonLimited(res);
  }

  async listOverlayPresets(): Promise<unknown> {
    // Local metadata mirror of ClipForge's 5 deterministic presets (no upstream call).
    return {
      presets: [
        { id: 'price-drop', name: 'Price Drop / Anchor Slash' },
        { id: 'spec-bullets', name: 'Spec Bullets / Selling-Point Stack' },
        { id: 'before-after', name: 'Before / After Comparison Split' },
        { id: 'countdown-bar', name: 'Countdown / Window Progress Bar' },
        { id: 'cta-pill', name: 'Bottom-Safe CTA Pill' },
      ],
      source: 'local_mirror',
      upstreamTool: 'clipforge_list_ecommerce_overlay_presets',
    };
  }

  async previewVariantMatrix(projectId: string, body: Record<string, unknown>): Promise<unknown> {
    assertStopClear('clipforge.variant_matrix.preview');
    const safeId = encodeURIComponent(String(projectId || '').trim());
    if (!safeId) throw Object.assign(new Error('INVALID_PROJECT_ID'), { code: 'INVALID_PROJECT_ID' });
    const payload = { ...(body ?? {}), dryRun: true };
    const res = await this.request(`/api/project/${safeId}/variant-matrix`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
    });
    return readJsonLimited(res);
  }

  async proxyGet(path: string): Promise<{ status: number; body: unknown }> {
    assertStopClear('clipforge.proxy_get');
    const res = await this.request(path, { method: 'GET' });
    return { status: res.status, body: await readJsonLimited(res) };
  }

  async proxyPost(path: string, body: unknown): Promise<{ status: number; body: unknown }> {
    assertStopClear('clipforge.proxy_post');
    const res = await this.request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) });
    return { status: res.status, body: await readJsonLimited(res) };
  }

  static redactError(err: unknown): string {
    const msg = err instanceof Error ? err.message : String(err);
    return redactText(msg).slice(0, 500);
  }
}

export function createClipforgeAdapterFromEnv(env: NodeJS.ProcessEnv = process.env) {
  return new ClipforgeAdapter(readClipforgeConfig(env));
}

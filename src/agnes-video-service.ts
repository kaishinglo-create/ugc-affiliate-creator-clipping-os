import { z } from 'zod';

export type AgnesStudioStatus = 'not_configured' | 'configured' | 'unreachable' | 'error';

export type AgnesTaskSummary = {
  id: string;
  status: string;
  type?: string;
  createdAt?: string;
  updatedAt?: string;
  raw?: unknown;
};

export const AgnesCreateTaskSchema = z.object({
  kind: z.enum(['simple', 'creative', 'manuscript', 'poetry', 'anchor']),
  prompt: z.string().trim().min(1).max(8000).optional(),
  title: z.string().trim().min(1).max(200).optional(),
  imageUrl: z.string().url().optional(),
  options: z.record(z.string(), z.unknown()).optional(),
});

export type AgnesCreateTaskInput = z.infer<typeof AgnesCreateTaskSchema>;

export type AgnesVideoServiceConfig = {
  baseUrl: string | null;
  timeoutMs: number;
  fetchImpl?: typeof fetch;
};

export class AgnesVideoService {
  private readonly baseUrl: string | null;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(cfg: AgnesVideoServiceConfig) {
    const raw = (cfg.baseUrl ?? '').trim();
    this.baseUrl = raw ? raw.replace(/\/+$/, '') : null;
    this.timeoutMs = cfg.timeoutMs;
    this.fetchImpl = cfg.fetchImpl ?? fetch;
  }

  isConfigured() {
    return Boolean(this.baseUrl);
  }

  async health(): Promise<{ status: AgnesStudioStatus; configured: boolean; baseUrlConfigured: boolean; detail?: string }> {
    if (!this.baseUrl) return { status: 'not_configured', configured: false, baseUrlConfigured: false };
    try {
      const res = await this.request('/api/config');
      if (!res.ok) return { status: 'error', configured: true, baseUrlConfigured: true, detail: `HTTP_${res.status}` };
      return { status: 'configured', configured: true, baseUrlConfigured: true };
    } catch (err) {
      return { status: 'unreachable', configured: true, baseUrlConfigured: true, detail: err instanceof Error ? err.message : 'UNREACHABLE' };
    }
  }

  async listTasks(): Promise<AgnesTaskSummary[]> {
    this.requireConfigured();
    const res = await this.request('/api/tasks');
    const data = await this.json(res);
    const items = Array.isArray(data) ? data : Array.isArray((data as any)?.tasks) ? (data as any).tasks : Array.isArray((data as any)?.items) ? (data as any).items : [];
    return items.map((t: any) => this.mapTask(t));
  }

  async getTask(taskId: string): Promise<AgnesTaskSummary> {
    this.requireConfigured();
    const id = encodeURIComponent(String(taskId || '').trim());
    if (!id) throw new Error('INVALID_TASK_ID');
    const res = await this.request(`/api/tasks/${id}`);
    return this.mapTask(await this.json(res));
  }

  async createTask(input: AgnesCreateTaskInput): Promise<AgnesTaskSummary> {
    this.requireConfigured();
    const parsed = AgnesCreateTaskSchema.parse(input);
    const path = `/api/tasks/${parsed.kind}`;
    const body = { ...parsed.options, prompt: parsed.prompt, title: parsed.title, image_url: parsed.imageUrl };
    const res = await this.request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return this.mapTask(await this.json(res));
  }

  private requireConfigured() {
    if (!this.baseUrl) throw Object.assign(new Error('AGNES_NOT_CONFIGURED'), { code: 'AGNES_NOT_CONFIGURED' });
  }

  private async request(path: string, init?: RequestInit) {
    this.requireConfigured();
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), this.timeoutMs);
    try {
      return await this.fetchImpl(`${this.baseUrl}${path}`, { ...init, signal: ctrl.signal });
    } finally {
      clearTimeout(t);
    }
  }

  private async json(res: Response): Promise<unknown> {
    const text = await res.text();
    let data: unknown = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
    if (!res.ok) {
      const msg = typeof (data as any)?.detail === 'string' ? (data as any).detail : typeof (data as any)?.error === 'string' ? (data as any).error : `HTTP_${res.status}`;
      throw Object.assign(new Error(msg), { status: res.status, data });
    }
    return data;
  }

  private mapTask(raw: any): AgnesTaskSummary {
    return {
      id: String(raw?.id ?? raw?.task_id ?? raw?.taskId ?? ''),
      status: String(raw?.status ?? raw?.state ?? 'unknown'),
      type: raw?.type ?? raw?.kind ?? raw?.task_type,
      createdAt: raw?.created_at ?? raw?.createdAt,
      updatedAt: raw?.updated_at ?? raw?.updatedAt,
      raw,
    };
  }
}

export function createAgnesVideoServiceFromEnv(env: NodeJS.ProcessEnv = process.env) {
  return new AgnesVideoService({
    baseUrl: (env.AGNES_BASE_URL ?? '').trim() || null,
    timeoutMs: Number(env.AGNES_TIMEOUT_MS ?? 15000) || 15000,
  });
}

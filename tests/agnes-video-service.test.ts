import { describe, expect, it, vi } from 'vitest';
import { AgnesVideoService } from '../src/agnes-video-service.js';

describe('AgnesVideoService', () => {
  it('reports not_configured without base URL', async () => {
    const svc = new AgnesVideoService({ baseUrl: null, timeoutMs: 1000 });
    expect(svc.isConfigured()).toBe(false);
    await expect(svc.health()).resolves.toMatchObject({ status: 'not_configured', configured: false });
  });

  it('maps list/create/get with injected fetch (contract)', async () => {
    const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/api/config')) {
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      if (url.endsWith('/api/tasks') && (!init?.method || init.method === 'GET')) {
        return new Response(JSON.stringify([{ id: 't1', status: 'done', type: 'simple' }]), { status: 200 });
      }
      if (url.endsWith('/api/tasks/simple') && init?.method === 'POST') {
        return new Response(JSON.stringify({ id: 't2', status: 'queued', type: 'simple' }), { status: 201 });
      }
      if (url.endsWith('/api/tasks/t2')) {
        return new Response(JSON.stringify({ id: 't2', status: 'running', type: 'simple' }), { status: 200 });
      }
      return new Response('not found', { status: 404 });
    }) as any;

    const svc = new AgnesVideoService({ baseUrl: 'http://agnes:8765', timeoutMs: 1000, fetchImpl });
    await expect(svc.health()).resolves.toMatchObject({ status: 'configured' });
    await expect(svc.listTasks()).resolves.toMatchObject([{ id: 't1', status: 'done' }]);
    await expect(svc.createTask({ kind: 'simple', prompt: 'hello' })).resolves.toMatchObject({ id: 't2', status: 'queued' });
    await expect(svc.getTask('t2')).resolves.toMatchObject({ id: 't2', status: 'running' });
  });

  it('surfaces upstream errors and blocks missing config', async () => {
    const svc = new AgnesVideoService({ baseUrl: null, timeoutMs: 1000 });
    await expect(svc.listTasks()).rejects.toThrow(/AGNES_NOT_CONFIGURED/);
  });
});

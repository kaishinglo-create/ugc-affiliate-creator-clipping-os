import { describe, it, expect, vi } from 'vitest';
import { ClipforgeAdapter, clipforgeStatus, normalizeBaseUrl } from '../src/video/clipforge-adapter.js';

describe('clipforge-adapter', () => {
  it('normalizes base url and rejects credentials', () => {
    expect(normalizeBaseUrl('http://localhost:3000/')).toBe('http://localhost:3000');
    expect(normalizeBaseUrl('https://clipforge.example.com/base/')).toBe('https://clipforge.example.com/base');
    expect(normalizeBaseUrl('http://user:pass@localhost:3000')).toBeNull();
    expect(normalizeBaseUrl('ftp://localhost:3000')).toBeNull();
  });

  it('reports not configured when disabled/missing base url', () => {
    const status = clipforgeStatus({} as NodeJS.ProcessEnv);
    expect(status.enabled).toBe(false);
    expect(status.configured).toBe(false);
    expect(status.provider).toBe('clipforge');
  });

  it('health returns not_configured without upstream call', async () => {
    const fetchImpl = vi.fn();
    const adapter = new ClipforgeAdapter({ enabled: false, baseUrl: null, timeoutMs: 1000 }, fetchImpl as any);
    const res = await adapter.health();
    expect(res.status).toBe('not_configured');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('lists projects via configured service', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(JSON.stringify([{ id: 'p1', name: 'Demo' }]), { status: 200, headers: { 'content-type': 'application/json' } }));
    const adapter = new ClipforgeAdapter({ enabled: true, baseUrl: 'http://clipforge:3000', timeoutMs: 1000 }, fetchImpl as any);
    const res = await adapter.listProjects();
    expect(res).toEqual([{ id: 'p1', name: 'Demo' }]);
    expect(fetchImpl.mock.calls[0][0]).toBe('http://clipforge:3000/api/project');
  });

  it('forces dryRun for variant matrix preview', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true, dryRun: true }), { status: 200, headers: { 'content-type': 'application/json' } }));
    const adapter = new ClipforgeAdapter({ enabled: true, baseUrl: 'http://clipforge:3000', timeoutMs: 1000 }, fetchImpl as any);
    const res = await adapter.previewVariantMatrix('proj 1', { hooks: ['a'], dryRun: false });
    expect((res as any).dryRun).toBe(true);
    const body = JSON.parse(String(fetchImpl.mock.calls[0][1].body));
    expect(body.dryRun).toBe(true);
    expect(fetchImpl.mock.calls[0][0]).toContain('/api/project/proj%201/variant-matrix');
  });

  it('returns local overlay presets without upstream call', async () => {
    const fetchImpl = vi.fn();
    const adapter = new ClipforgeAdapter({ enabled: false, baseUrl: null, timeoutMs: 1000 }, fetchImpl as any);
    const res = await adapter.listOverlayPresets() as any;
    expect(res.presets).toHaveLength(5);
    expect(res.presets.map((p: any) => p.id)).toContain('price-drop');
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

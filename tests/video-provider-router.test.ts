import { describe, it, expect } from 'vitest';
import { listVideoProviders, selectVideoProvider } from '../src/video/provider-router.js';

describe('video provider router', () => {
  it('lists agnes and clipforge providers', () => {
    const providers = listVideoProviders({} as NodeJS.ProcessEnv);
    expect(providers.map((p) => p.id)).toEqual(['agnes', 'clipforge']);
  });

  it('auto-selects clipforge for product/storyboard/editing/qc/variant workflows', () => {
    const res = selectVideoProvider({ kind: 'product_video', hasProductAssets: true, needsStoryboard: true, needsEditing: true, needsQc: true, needsVariants: true, preferred: 'auto' }, {} as NodeJS.ProcessEnv);
    expect(res.provider).toBe('clipforge');
    expect(res.reason).toContain('clipforge_capabilities');
  });

  it('auto-selects agnes for simple scene clip when agnes configured', () => {
    const res = selectVideoProvider({ kind: 'scene_clip', preferred: 'auto' }, { AGNES_ENABLED: 'true', AGNES_WORKER_URL: 'http://agnes:8765' } as NodeJS.ProcessEnv);
    expect(res.provider).toBe('agnes');
    expect(res.reason).toContain('agnes_configured');
  });

  it('respects explicit selection but reports configuration', () => {
    const res = selectVideoProvider({ kind: 'scene_clip', preferred: 'clipforge' }, {} as NodeJS.ProcessEnv);
    expect(res.provider).toBe('clipforge');
    expect(res.reason).toContain('not_configured');
  });
});

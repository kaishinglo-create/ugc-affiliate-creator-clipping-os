import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('../src/stop-gate.js', () => ({ assertStopClear: vi.fn() }));
import { assertStopClear } from '../src/stop-gate.js';
import { clipforgeStatus, probeClipforge } from '../src/video/clipforge.js';

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetAllMocks(); });
describe('ClipForge health-only adapter', () => {
  it('defaults to disabled and never enables production', async () => {
    vi.stubEnv('CLIPFORGE_ENABLED', 'false');
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    expect(clipforgeStatus().productionEnabled).toBe(false);
    await expect(probeClipforge()).rejects.toThrow('CLIPFORGE_DISABLED');
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('checks STOP before network access', async () => {
    vi.stubEnv('CLIPFORGE_ENABLED', 'true');
    vi.mocked(assertStopClear).mockImplementationOnce(() => { throw new Error('STOP_ACTIVE'); });
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    await expect(probeClipforge()).rejects.toThrow('STOP_ACTIVE');
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('uses the fixed health endpoint without redirects', async () => {
    vi.stubEnv('CLIPFORGE_ENABLED', 'true');
    const fetcher = vi.fn().mockResolvedValue(new Response('OK'));
    vi.stubGlobal('fetch', fetcher);
    await expect(probeClipforge()).resolves.toEqual({ reachable: true });
    expect(fetcher).toHaveBeenCalledWith('https://ugc-clipforge.onrender.com/healthz', expect.objectContaining({ method: 'GET', redirect: 'error' }));
  });
});

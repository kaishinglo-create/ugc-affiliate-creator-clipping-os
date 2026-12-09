import { afterEach, describe, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({ asset: vi.fn(), upsert: vi.fn(), kill: vi.fn(), stop: vi.fn() }));
vi.mock('../lib/db.js', () => ({ withWorkspaceTransaction: async (_id: string, fn: (tx: unknown) => Promise<unknown>) => fn({ assetVersion: { findFirst: m.asset }, job: { upsert: m.upsert } }) }));
vi.mock('../lib/security.js', () => ({ isKillSwitchActive: m.kill }));
vi.mock('../src/stop-gate.js', () => ({ assertStopClear: m.stop }));
import { createClipforgeDraft } from '../src/video/clipforge-draft.js';
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); });
function setup() { vi.stubEnv('CLIPFORGE_ENABLED', 'true'); m.asset.mockResolvedValue({ id: 'a' }); m.kill.mockResolvedValue(false); }
describe('ClipForge inert draft', () => {
  it('creates only waiting drafts with stable workspace-scoped keys', async () => {
    setup();
    await createClipforgeDraft('w','a','script');
    await createClipforgeDraft('w','a','script');
    expect(m.upsert.mock.calls[0]).toEqual(m.upsert.mock.calls[1]);
    expect(m.upsert).toHaveBeenCalledWith(expect.objectContaining({ update: {}, create: expect.objectContaining({ workspaceId:'w', type:'CLIPFORGE_RENDER', status:'WAITING_FOR_APPROVAL', maxAttempts:1, payload: expect.objectContaining({ productionEnabled:false }) }) }));
    expect(m.asset).toHaveBeenCalledWith({ where: { id:'a', workspaceId:'w' } });
  });
  it('rejects missing asset', async () => {
    setup(); m.asset.mockResolvedValue(null);
    await expect(createClipforgeDraft('w','a','script')).rejects.toThrow('CLIPFORGE_ASSET_NOT_FOUND');
    expect(m.upsert).not.toHaveBeenCalled();
  });
  it('rejects kill switch', async () => {
    setup(); m.kill.mockResolvedValue(true);
    await expect(createClipforgeDraft('w','a','script')).rejects.toThrow('CLIPFORGE_KILL_SWITCH');
    expect(m.upsert).not.toHaveBeenCalled();
  });
  it('rejects empty scripts', async () => {
    setup();
    await expect(createClipforgeDraft('w','a',' ')).rejects.toThrow('CLIPFORGE_INVALID_DRAFT');
    expect(m.upsert).not.toHaveBeenCalled();
  });
});

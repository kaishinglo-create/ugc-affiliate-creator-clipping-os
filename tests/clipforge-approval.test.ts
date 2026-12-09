import { afterEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ job: vi.fn(), approval: vi.fn(), kill: vi.fn(), stop: vi.fn() }));
vi.mock('../lib/db.js', () => ({ withWorkspaceTransaction: async (_id: string, fn: (tx: unknown) => Promise<void>) => fn({ job: { findFirst: mocks.job }, approval: { findFirst: mocks.approval } }) }));
vi.mock('../lib/security.js', () => ({ isKillSwitchActive: mocks.kill }));
vi.mock('../src/stop-gate.js', () => ({ assertStopClear: mocks.stop }));
import { assertClipforgeJobApproval } from '../src/video/clipforge-approval.js';
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); });
function setup() {
  vi.stubEnv('CLIPFORGE_ENABLED', 'true');
  mocks.job.mockResolvedValue({ id: 'j' });
  mocks.approval.mockResolvedValue({ decidedBy: 'owner', decidedAt: new Date(), expiresAt: null });
  mocks.kill.mockResolvedValue(false);
}
describe('ClipForge approval preflight', () => {
  it('scopes both reads to workspace and exact job', async () => {
    setup();
    await expect(assertClipforgeJobApproval('w','j','a')).resolves.toBeUndefined();
    expect(mocks.job).toHaveBeenCalledWith({ where: { id:'j', workspaceId:'w', category:'clipforge' } });
    expect(mocks.approval).toHaveBeenCalledWith({ where: { id:'a', workspaceId:'w', entityType:'clipforge_job', entityId:'j', status:'approved', revokedAt:null } });
  });
  it('rejects missing job', async () => {
    setup(); mocks.job.mockResolvedValue(null);
    await expect(assertClipforgeJobApproval('w','j','a')).rejects.toThrow('CLIPFORGE_JOB_NOT_FOUND');
  });
  it('rejects missing or revoked approval', async () => {
    setup(); mocks.approval.mockResolvedValue(null);
    await expect(assertClipforgeJobApproval('w','j','a')).rejects.toThrow('CLIPFORGE_APPROVAL_REQUIRED');
  });
  it('rejects expired approval', async () => {
    setup(); mocks.approval.mockResolvedValue({ decidedBy:'owner', decidedAt:new Date(), expiresAt:new Date(0) });
    await expect(assertClipforgeJobApproval('w','j','a')).rejects.toThrow('CLIPFORGE_APPROVAL_REQUIRED');
  });
  it('rejects kill switch', async () => {
    setup(); mocks.kill.mockResolvedValue(true);
    await expect(assertClipforgeJobApproval('w','j','a')).rejects.toThrow('CLIPFORGE_KILL_SWITCH');
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('../src/stop-gate.js', () => ({ assertStopClear: vi.fn() }));
import { assertStopClear } from '../src/stop-gate.js';
import { assertClipforgePolicy, type ClipforgeEvidence } from '../src/video/clipforge-policy.js';
const valid: ClipforgeEvidence = { workspaceId: 'w1', projectWorkspaceId: 'w1',
  approvalWorkspaceId: 'w1', approved: true, freeEntitlementVerified: true,
  estimatedCostCents: 0, paidFallback: false, assetsRightsVerified: true };
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); });
describe('ClipForge production policy prerequisite', () => {
  it('accepts complete evidence', () => {
    vi.stubEnv('CLIPFORGE_ENABLED', 'true');
    expect(() => assertClipforgePolicy(valid)).not.toThrow();
  });
  it('blocks disabled provider', () => {
    vi.stubEnv('CLIPFORGE_ENABLED', 'false');
    expect(() => assertClipforgePolicy(valid)).toThrow('CLIPFORGE_DISABLED');
  });
  it('blocks STOP', () => {
    vi.stubEnv('CLIPFORGE_ENABLED', 'true');
    vi.mocked(assertStopClear).mockImplementationOnce(() => { throw new Error('STOP_ACTIVE'); });
    expect(() => assertClipforgePolicy(valid)).toThrow('STOP_ACTIVE');
  });
  const cases: Array<[Partial<ClipforgeEvidence>, string]> = [
    [{ projectWorkspaceId: 'w2' }, 'WORKSPACE_MISMATCH'],
    [{ approvalWorkspaceId: 'w2' }, 'WORKSPACE_MISMATCH'],
    [{ approved: false }, 'APPROVAL_REQUIRED'],
    [{ freeEntitlementVerified: false }, 'FREE_ONLY_REQUIRED'],
    [{ estimatedCostCents: 1 }, 'FREE_ONLY_REQUIRED'],
    [{ estimatedCostCents: NaN }, 'FREE_ONLY_REQUIRED'],
    [{ paidFallback: true }, 'FREE_ONLY_REQUIRED'],
    [{ assetsRightsVerified: false }, 'ASSET_RIGHTS_REQUIRED'],
  ];
  it.each(cases)('rejects invalid evidence %j', (patch, reason) => {
    vi.stubEnv('CLIPFORGE_ENABLED', 'true');
    expect(() => assertClipforgePolicy({ ...valid, ...patch })).toThrow('CLIPFORGE_' + reason);
  });
});

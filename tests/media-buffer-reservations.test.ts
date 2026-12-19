import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ kill: vi.fn(), stop: vi.fn(), query: vi.fn() }));
vi.mock('../lib/db.js', () => ({
  withWorkspaceTransaction: async (_id: string, fn: (tx: unknown) => Promise<unknown>) =>
    fn({ $queryRaw: mocks.query }),
}));
vi.mock('../lib/security.js', () => ({ isKillSwitchActive: mocks.kill }));
vi.mock('../src/stop-gate.js', () => ({ assertStopClear: mocks.stop }));

import { reserveMediaBuffer } from '../src/video/media-buffer-reservations.js';

afterEach(() => vi.resetAllMocks());
describe('cloud media reservation entry point', () => {
  it('reserves one scoped request after kill and STOP checks', async () => {
    mocks.kill.mockResolvedValue(false);
    mocks.query.mockResolvedValue([{ reservationId: 'res-1', reservedBytes: 100 }]);
    await expect(reserveMediaBuffer('workspace-1','job-1',100)).resolves.toEqual({
      reservationId:'res-1', reservedBytes:100,
    });
    expect(mocks.kill).toHaveBeenCalledWith('workspace-1', expect.anything());
    expect(mocks.stop).toHaveBeenCalledTimes(2);
    expect(mocks.query).toHaveBeenCalledOnce();
  });
  it('rejects invalid bytes before contacting database', async () => {
    await expect(reserveMediaBuffer('w','key',40_000_001)).rejects.toThrow('MEDIA_OBJECT_TOO_LARGE');
    expect(mocks.query).not.toHaveBeenCalled();
  });
  it('rejects malformed or oversized identity tokens', async () => {
    await expect(reserveMediaBuffer('bad ws','key',1)).rejects.toThrow('MEDIA_RESERVATION_INVALID');
    await expect(reserveMediaBuffer('w',' ',1)).rejects.toThrow('MEDIA_RESERVATION_INVALID');
    await expect(reserveMediaBuffer('w','x'.repeat(161),1)).rejects.toThrow('MEDIA_RESERVATION_INVALID');
    expect(mocks.query).not.toHaveBeenCalled();
  });
  it('fails closed under active kill switch', async () => {
    mocks.kill.mockResolvedValue(true);
    await expect(reserveMediaBuffer('w','key',1)).rejects.toThrow('MEDIA_KILL_SWITCH');
    expect(mocks.query).not.toHaveBeenCalled();
  });
  it('fails closed on absent database result', async () => {
    mocks.kill.mockResolvedValue(false);
    mocks.query.mockResolvedValue([]);
    await expect(reserveMediaBuffer('w','key',1)).rejects.toThrow('MEDIA_QUOTA_UNKNOWN');
  });
  it('fails closed when STOP is active', async () => {
    mocks.stop.mockImplementation(() => { throw new Error('STOP_ACTIVE'); });
    await expect(reserveMediaBuffer('w','key',1)).rejects.toThrow('STOP_ACTIVE');
    expect(mocks.query).not.toHaveBeenCalled();
  });
});

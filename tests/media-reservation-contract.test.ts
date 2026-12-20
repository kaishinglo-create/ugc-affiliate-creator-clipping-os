import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/db.js', () => ({
  withWorkspaceTransaction: vi.fn(async () => { throw new Error('DB_NOT_EXPECTED_IN_CONTRACT_TEST'); }),
}));
vi.mock('../lib/security.js', () => ({
  isKillSwitchActive: vi.fn(async () => false),
}));
vi.mock('../src/stop-gate.js', () => ({
  assertStopClear: vi.fn(() => undefined),
}));

let mod: typeof import('../src/video/media-buffer-reservations.js');

beforeAll(async () => {
  mod = await import('../src/video/media-buffer-reservations.js');
});

describe('media reservation contracts (no DB mutation)', () => {
  it('classifies fail-closed reservation errors', () => {
    expect(mod.classifyMediaReservationError(new Error('MEDIA_KILL_SWITCH')).code).toBe('MEDIA_KILL_SWITCH');
    expect(mod.classifyMediaReservationError(new Error('MEDIA_RESERVATION_INVALID')).code).toBe('MEDIA_RESERVATION_INVALID');
    expect(mod.classifyMediaReservationError(new Error('MEDIA_QUOTA_UNKNOWN')).code).toBe('MEDIA_QUOTA_UNKNOWN');
    expect(mod.classifyMediaReservationError(Object.assign(new Error('permission denied for function reserve_media_buffer'), { code: '42501' })).code)
      .toBe('MEDIA_RESERVATION_RUNTIME_UNAVAILABLE');
    expect(mod.classifyMediaReservationError(Object.assign(new Error('function public.release_media_buffer(text,text,text) does not exist'), { code: '42883' })).code)
      .toBe('MEDIA_RESERVATION_RUNTIME_UNAVAILABLE');
    expect(mod.classifyMediaReservationError(new Error('quota exceeded')).code).toBe('MEDIA_QUOTA_EXCEEDED');
    expect(mod.classifyMediaReservationError(new Error('something else')).code).toBe('MEDIA_RESERVATION_DENIED');
  });

  it('rejects invalid reserve inputs before DB/runtime side effects', async () => {
    await expect(mod.reserveMediaBuffer('', 'k', 1)).rejects.toThrow('MEDIA_RESERVATION_INVALID');
    await expect(mod.reserveMediaBuffer('ws', '', 1)).rejects.toThrow('MEDIA_RESERVATION_INVALID');
    await expect(mod.reserveMediaBuffer('ws', 'k', 0)).rejects.toThrow('MEDIA_QUOTA_UNKNOWN');
    await expect(mod.reserveMediaBuffer('ws', 'k', -1)).rejects.toThrow('MEDIA_QUOTA_UNKNOWN');
  });

  it('rejects invalid release inputs before DB/runtime side effects', async () => {
    await expect(mod.releaseMediaBuffer('', 'k')).rejects.toThrow('MEDIA_RESERVATION_INVALID');
    await expect(mod.releaseMediaBuffer('ws', '')).rejects.toThrow('MEDIA_RESERVATION_INVALID');
    await expect(mod.releaseMediaBuffer('ws', 'k', '')).rejects.toThrow('MEDIA_RESERVATION_INVALID');
    await expect(mod.releaseMediaBuffer('ws', 'k', 'x'.repeat(129))).rejects.toThrow('MEDIA_RESERVATION_INVALID');
  });

  it('rejects invalid runtime preflight input fail-closed', async () => {
    await expect(mod.assertMediaReservationRuntimeAvailable('')).rejects.toMatchObject({ code: 'MEDIA_RESERVATION_INVALID' });
  });

  it('wraps reserve failures as fail-closed reservation errors', async () => {
    await expect(mod.requireMediaReservationOrBlock('ws', 'k', 0)).rejects.toMatchObject({ code: 'MEDIA_QUOTA_UNKNOWN' });
  });
});

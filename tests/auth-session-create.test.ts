import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/db.js', () => ({
  prisma: {
    session: { create: vi.fn() },
  },
}));

import { createSession } from '../lib/auth.js';
import { prisma } from '../lib/db.js';

describe('createSession', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.SESSION_JWT_SECRET = 'test-secret-0123456789abcdef0123456789abcdef';
  });

  it('throws SESSION_STORE_UNAVAILABLE (503) on prisma ETIMEDOUT and does not issue cookie material', async () => {
    (prisma.session.create as any).mockRejectedValue(Object.assign(new Error('connect ETIMEDOUT'), { code: 'P1001' }));
    await expect(createSession('user-1')).rejects.toMatchObject({ message: 'SESSION_STORE_UNAVAILABLE', statusCode: 503 });
    expect(prisma.session.create).toHaveBeenCalledTimes(1);
  });

  it('does not mask unrelated DB errors as store unavailable', async () => {
    (prisma.session.create as any).mockRejectedValue(Object.assign(new Error('Unique constraint failed'), { code: 'P2002' }));
    await expect(createSession('user-1')).rejects.toMatchObject({ code: 'P2002' });
  });
});

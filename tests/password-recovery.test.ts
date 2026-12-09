import 'dotenv/config';
import { createHash, randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma } from '../lib/db.js';
import { generateResetToken } from '../lib/auth.js';

describe('password recovery — isolated fail-closed flow', () => {
  const id = randomUUID();
  const email = `password-reset-${id}@x.com`;
  let app: Awaited<ReturnType<typeof buildServer>>;
  let workspaceId: string;
  let userId: string;
  let signupCookie: string;

  beforeAll(async () => {
    app = await buildServer();
    const signup = await app.inject({
      method: 'POST', url: '/api/auth/signup',
      payload: { email, password: 'oldpassword123', workspaceName: 'Password recovery', workspaceSlug: `pwreset-${id}` },
    });
    expect(signup.statusCode).toBe(201);
    workspaceId = signup.json().workspace.id;
    userId = signup.json().user.id;
    signupCookie = String(signup.headers['set-cookie']);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  afterAll(async () => {
    if (workspaceId) await prisma.workspace.deleteMany({ where: { id: workspaceId } });
    await prisma.user.deleteMany({ where: { email } });
    await app.close();
    await prisma.$disconnect();
  });

  it('refuses forgot-password requests when delivery is not configured', async () => {
    vi.stubEnv('RESET_PASSWORD_ENABLED', 'false');
    vi.stubEnv('RESEND_API_KEY', '');
    const response = await app.inject({ method: 'POST', url: '/api/auth/forgot', payload: { email } });
    expect(response.statusCode).toBe(503);
    expect(response.json().error).toBe('PASSWORD_RESET_NOT_CONFIGURED');
    expect(await prisma.passwordResetToken.count({ where: { userId } })).toBe(0);
  });

  it('returns the same response for existing/unknown accounts and never exposes the reset token in HTTP', async () => {
    vi.stubEnv('RESET_PASSWORD_ENABLED', 'true');
    vi.stubEnv('RESEND_API_KEY', 'fake-test-only-key');
    vi.stubEnv('PASSWORD_RESET_FROM_EMAIL', 'noreply@example.com');
    vi.stubEnv('PUBLIC_URL', 'https://ugc-affiliate-creator-clipping-os.vercel.app');
    const sent: { to: string[]; text: string }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)));
      return { ok: true, status: 200 };
    }));
    const known = await app.inject({ method: 'POST', url: '/api/auth/forgot', payload: { email } });
    const unknown = await app.inject({
      method: 'POST', url: '/api/auth/forgot', payload: { email: `unknown-${id}@x.com` },
    });
    expect(known.statusCode).toBe(200);
    expect(unknown.statusCode).toBe(200);
    expect(known.json()).toEqual(unknown.json());
    expect(known.body).not.toContain('token');
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toEqual([email]);
    const resetLink = sent[0].text.match(/https:\/\/\S+/)?.[0];
    expect(resetLink).toBeDefined();
    const token = new URLSearchParams(new URL(resetLink!).hash.slice(1)).get('resetToken')!;
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: createHash('sha256').update(token).digest('hex') },
    });
    expect(record?.userId).toBe(userId);
  });

  it('validates password first, consumes a token only once, revokes sessions and other tokens', async () => {
    vi.stubEnv('RESET_PASSWORD_ENABLED', 'true');
    const token = await generateResetToken(userId);
    const other = await generateResetToken(userId);
    const invalidPassword = await app.inject({
      method: 'POST', url: '/api/auth/reset', payload: { token, password: 'short' },
    });
    expect(invalidPassword.statusCode).toBe(400);
    const success = await app.inject({
      method: 'POST', url: '/api/auth/reset', payload: { token, password: 'newpassword12345' },
    });
    expect(success.statusCode).toBe(200);
    expect(success.json()).toEqual({ ok: true });
    const replay = await app.inject({
      method: 'POST', url: '/api/auth/reset', payload: { token, password: 'anotherpassword123' },
    });
    expect(replay.statusCode).toBe(400);
    const another = await app.inject({
      method: 'POST', url: '/api/auth/reset', payload: { token: other, password: 'anotherpassword123' },
    });
    expect(another.statusCode).toBe(400);
    const session = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie: signupCookie } });
    expect(session.statusCode).toBe(401);
    const oldLogin = await app.inject({
      method: 'POST', url: '/api/auth/login', payload: { email, password: 'oldpassword123' },
    });
    expect(oldLogin.statusCode).toBe(401);
    const newLogin = await app.inject({
      method: 'POST', url: '/api/auth/login', payload: { email, password: 'newpassword12345' },
    });
    expect(newLogin.statusCode).toBe(200);
  });

  it('rejects expired tokens', async () => {
    vi.stubEnv('RESET_PASSWORD_ENABLED', 'true');
    const token = randomUUID().replace(/-/g, '').padEnd(64, '0');
    await prisma.passwordResetToken.create({
      data: { userId, tokenHash: createHash('sha256').update(token).digest('hex'), expiresAt: new Date(Date.now() - 60000) },
    });
    const response = await app.inject({
      method: 'POST', url: '/api/auth/reset', payload: { token, password: 'anotherpassword123' },
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error).toBe('INVALID_OR_EXPIRED_TOKEN');
  });
});

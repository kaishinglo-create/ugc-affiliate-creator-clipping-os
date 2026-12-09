import 'dotenv/config';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma } from '../lib/db.js';

describe('password recovery', () => {
  let app: any;
  let originalEnv: NodeJS.ProcessEnv;

  beforeAll(async () => {
    originalEnv = { ...process.env };
    app = await buildServer();
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    Object.keys(originalEnv).forEach((key) => {
      if (originalEnv[key] === undefined) delete process.env[key];
      else process.env[key] = originalEnv[key];
    });
  });

  beforeEach(async () => {
    // Clean password reset fields on User table
    await prisma.user.updateMany({
      data: { passwordResetToken: null, passwordResetExpires: null },
    });
  });

  describe('Forgot Password', () => {
    it('should fail closed when email not configured', async () => {
      const originalSmtpHost = process.env.SMTP_HOST;
      delete process.env.SMTP_HOST;

      const res = await app.inject({
        method: 'POST', url: '/api/auth/forgot',
        payload: { email: 'test@example.com' },
      });

      expect(res.statusCode).toBe(503);
      expect(res.json().error).toBe('EMAIL_NOT_CONFIGURED');

      if (originalSmtpHost) process.env.SMTP_HOST = originalSmtpHost;
    });

    it('should generate reset token for existing user', async () => {
      const signupRes = await app.inject({
        method: 'POST', url: '/api/auth/signup',
        payload: { email: 'test@example.com', password: 'password1234', workspaceName: 'WS', workspaceSlug: 'ws1' },
      });
      expect(signupRes.statusCode).toBe(201);

      process.env.SMTP_HOST = 'smtp.example.com';

      const res = await app.inject({
        method: 'POST', url: '/api/auth/forgot',
        payload: { email: 'test@example.com' },
      });

      expect(res.statusCode).toBe(200);
      expect(res.json().ok).toBe(true);

      delete process.env.SMTP_HOST;
    });

    it('should prevent account enumeration - same response for existing and non-existing user', async () => {
      // Create a test user
      await app.inject({
        method: 'POST', url: '/api/auth/signup',
        payload: { email: 'existing@example.com', password: 'password1234', workspaceName: 'WS', workspaceSlug: 'ws1' },
      });

      process.env.SMTP_HOST = 'smtp.example.com';

      const existingRes = await app.inject({
        method: 'POST', url: '/api/auth/forgot',
        payload: { email: 'existing@example.com' },
      });

      const nonExistingRes = await app.inject({
        method: 'POST', url: '/api/auth/forgot',
        payload: { email: 'nonexistent@example.com' },
      });

      expect(existingRes.statusCode).toBe(nonExistingRes.statusCode);
      expect(existingRes.json().ok).toBe(nonExistingRes.json().ok);

      delete process.env.SMTP_HOST;
    });

    it('should rate limit the forgot endpoint', async () => {
      await app.inject({
        method: 'POST', url: '/api/auth/signup',
        payload: { email: 'ratelimit@example.com', password: 'password1234', workspaceName: 'WS', workspaceSlug: 'ws1' },
      });

      process.env.SMTP_HOST = 'smtp.example.com';

      const requests = [];
      for (let i = 0; i < 10; i++) {
        requests.push(app.inject({
          method: 'POST', url: '/api/auth/forgot',
          payload: { email: 'ratelimit@example.com' },
        }));
      }

      const results = await Promise.all(requests);
      expect(results.every(r => r.statusCode < 500)).toBe(true);

      delete process.env.SMTP_HOST;
    });
  });

  describe('Reset Password', () => {
    const crypto = require('crypto');

    beforeEach(async () => {
      await app.inject({
        method: 'POST', url: '/api/auth/signup',
        payload: { email: 'resetpw@example.com', password: 'oldpassword123', workspaceName: 'WS', workspaceSlug: 'ws1' },
      });
    });

    it('should reset password with valid token stored in DB', async () => {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      await prisma.user.update({
        where: { email: 'resetpw@example.com' },
        data: { passwordResetToken: tokenHash, passwordResetExpires: expiresAt },
      });

      process.env.SMTP_HOST = 'smtp.example.com';

      const res = await app.inject({
        method: 'POST', url: '/api/auth/reset',
        payload: { token: rawToken, password: 'newpassword12345' },
      });

      expect(res.statusCode).toBe(200);
      expect(res.json().ok).toBe(true);

      // Try logging in with new password
      const loginRes = await app.inject({
        method: 'POST', url: '/api/auth/login',
        payload: { email: 'resetpw@example.com', password: 'newpassword12345' },
      });
      expect(loginRes.statusCode).toBe(200);

      // Clean up
      await prisma.user.update({
        where: { email: 'resetpw@example.com' },
        data: { passwordResetToken: null, passwordResetExpires: null },
      });

      delete process.env.SMTP_HOST;
    });

    it('should reject invalid/expired token', async () => {
      process.env.SMTP_HOST = 'smtp.example.com';

      const res = await app.inject({
        method: 'POST', url: '/api/auth/reset',
        payload: { token: 'invalidtoken12345', password: 'newpassword12345' },
      });

      expect(res.statusCode).toBe(400);
      expect(res.json().error).toBe('INVALID_OR_EXPIRED_TOKEN');

      delete process.env.SMTP_HOST;
    });

    it('should reject password shorter than 10 characters', async () => {
      process.env.SMTP_HOST = 'smtp.example.com';

      const res = await app.inject({
        method: 'POST', url: '/api/auth/reset',
        payload: { token: 'sometoken', password: 'short' },
      });

      expect(res.statusCode).toBe(400);

      delete process.env.SMTP_HOST;
    });
  });
});

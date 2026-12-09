import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma } from '../lib/db.js';
import { hashPassword } from '../lib/auth.js';

describe('STOP role authorization', () => {
  let app: Awaited<ReturnType<typeof buildServer>>;
  const id = randomUUID();
  const ownerEmail = `stop-owner-${id}@example.invalid`;
  const memberEmail = `stop-member-${id}@example.invalid`;
  let workspaceId: string;

  beforeAll(async () => { app = await buildServer(); });
  afterAll(async () => {
    if (workspaceId) await prisma.workspace.deleteMany({ where: { id: workspaceId } });
    await prisma.user.deleteMany({ where: { email: { in: [ownerEmail, memberEmail] } } });
    await app.close();
    await prisma.$disconnect();
  });

  it('denies MEMBER both actions and denies ADMIN deactivation', async () => {
    const signup = await app.inject({
      method: 'POST', url: '/api/auth/signup',
      payload: { email: ownerEmail, password: 'password1234', workspaceName: 'STOP RBAC', workspaceSlug: `stop-${id}` },
    });
    expect(signup.statusCode).toBe(201);
    workspaceId = signup.json().workspace.id;

    const member = await prisma.user.create({
      data: { email: memberEmail, passwordHash: await hashPassword('password1234') },
    });
    await prisma.membership.create({
      data: { userId: member.id, workspaceId, role: 'MEMBER' },
    });
    const login = await app.inject({
      method: 'POST', url: '/api/auth/login',
      payload: { email: memberEmail, password: 'password1234' },
    });
    expect(login.statusCode).toBe(200);
    const headers = { cookie: String(login.headers['set-cookie']), 'x-workspace-id': workspaceId };

    for (const action of ['activate', 'deactivate']) {
      const response = await app.inject({
        method: 'POST', url: `/api/security/kill-switch/${action}`, headers,
        payload: { reason: 'unauthorized-test' },
      });
      expect(response.statusCode).toBe(403);
      expect(response.json().error).toBe('INSUFFICIENT_ROLE');
    }

    await prisma.membership.update({
      where: { userId_workspaceId: { userId: member.id, workspaceId } },
      data: { role: 'ADMIN' },
    });
    const activation = await app.inject({
      method: 'POST', url: '/api/security/kill-switch/activate',
      headers, payload: { reason: 'test-activation' },
    });
    expect(activation.statusCode).toBe(200);
    const deactivation = await app.inject({
      method: 'POST', url: '/api/security/kill-switch/deactivate',
      headers, payload: {},
    });
    expect(deactivation.statusCode).toBe(403);
  });
});

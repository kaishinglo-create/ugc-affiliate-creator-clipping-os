import 'dotenv/config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma } from '../lib/db.js';

describe('auth session lifecycle integration', () => {
  let app: any;
  beforeAll(async () => { app = await buildServer(); });
  afterAll(async () => { await app.close(); await prisma.$disconnect(); });

  const unique = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  it('signup → login → authenticated workspace read → logout → revoked session', async () => {
    const id = unique();
    const email = `integration-${id}@example.com`;
    const workspaceSlug = `int-${id}`;

    const signup = await app.inject({
      method: 'POST',
      url: '/api/auth/signup',
      payload: { email, password: 'password1234', workspaceName: 'Integration WS', workspaceSlug },
    });
    expect(signup.statusCode).toBe(201);
    const workspaceId = signup.json().workspace.id as string;

    const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
    expect(login.statusCode).toBe(200);
    const cookie = login.headers['set-cookie'];

    const me = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie } });
    expect(me.statusCode).toBe(200);

    const items = await app.inject({ method: 'GET', url: '/api/items', headers: { cookie, 'x-workspace-id': workspaceId } });
    expect(items.statusCode).toBe(200);

    const logout = await app.inject({ method: 'POST', url: '/api/auth/logout', headers: { cookie } });
    expect(logout.statusCode).toBe(200);

    const afterLogout = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie } });
    expect(afterLogout.statusCode).toBe(401);
  });

  it('rejects a workspace header for a workspace the session is not a member of', async () => {
    const a = unique();
    const b = unique();
    const emailA = `inta-${a}@example.com`;
    const emailB = `intb-${b}@example.com`;
    const signupA = await app.inject({
      method: 'POST', url: '/api/auth/signup',
      payload: { email: emailA, password: 'password1234', workspaceName: 'A', workspaceSlug: `inta-${a}` },
    });
    await app.inject({
      method: 'POST', url: '/api/auth/signup',
      payload: { email: emailB, password: 'password1234', workspaceName: 'B', workspaceSlug: `intb-${b}` },
    });
    const workspaceA = signupA.json().workspace.id as string;
    const loginB = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email: emailB, password: 'password1234' } });
    const cookieB = loginB.headers['set-cookie'];
    const res = await app.inject({ method: 'GET', url: '/api/items', headers: { cookie: cookieB, 'x-workspace-id': workspaceA } });
    expect(res.statusCode).toBe(403);
  });
});

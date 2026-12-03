import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma } from '../lib/db.js';

const workspaceIds: string[] = [];
let app: any;
let ownerHeaders: Record<string, string>;
let memberHeaders: Record<string, string>;

const memoryPayload = (key: string) => ({
  key,
  content: { decision: 'member must not write this' },
  sourceType: 'stored_rows',
  sourceId: 'row-1',
  provenance: { source: 'test.role_gate', evidence: ['membership:MEMBER'] },
  visibility: 'workspace',
  allowedDepartments: [],
  sensitivity: 'internal',
});

const operatorRoutes = [
  { name: 'POST /api/memory', url: '/api/memory', payload: memoryPayload('member-note') },
  { name: 'POST /api/memory/:id/supersede', url: '/api/memory/missing-id/supersede', payload: memoryPayload('member-note-2') },
  { name: 'POST /api/memory/purge', url: '/api/memory/purge', payload: {} },
  { name: 'POST /api/approvals/:id/decide', url: '/api/approvals/missing-id/decide', payload: { status: 'approved' } },
  { name: 'POST /api/orchestrations/:id/tasks/:taskId/approve', url: '/api/orchestrations/missing-run/tasks/missing-task/approve', payload: { status: 'approved' } },
  { name: 'POST /api/browser/sessions/:id/control/approve', url: '/api/browser/sessions/missing-session/control/approve', payload: { agentId: 'agent-1' } },
];

beforeAll(async () => {
  app = await buildServer();
  const suffix = randomUUID();

  const ownerEmail = `owner-${suffix}@x.com`;
  const ownerSignup = await app.inject({
    method: 'POST', url: '/api/auth/signup',
    payload: { email: ownerEmail, password: 'password1234', workspaceName: 'Role gate', workspaceSlug: `role-gate-${suffix}` },
  });
  expect(ownerSignup.statusCode).toBe(201);
  const workspaceId = ownerSignup.json().workspace.id as string;
  workspaceIds.push(workspaceId);
  const ownerLogin = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email: ownerEmail, password: 'password1234' } });
  expect(ownerLogin.statusCode).toBe(200);
  ownerHeaders = { cookie: ownerLogin.headers['set-cookie'], 'x-workspace-id': workspaceId };

  // A second account that is only a MEMBER of the owner's workspace.
  const memberEmail = `member-${suffix}@x.com`;
  const memberSignup = await app.inject({
    method: 'POST', url: '/api/auth/signup',
    payload: { email: memberEmail, password: 'password1234', workspaceName: 'Member home', workspaceSlug: `member-home-${suffix}` },
  });
  expect(memberSignup.statusCode).toBe(201);
  workspaceIds.push(memberSignup.json().workspace.id as string);
  const memberUser = await prisma.user.findUnique({ where: { email: memberEmail } });
  await prisma.membership.create({ data: { userId: String(memberUser?.id), workspaceId, role: 'MEMBER' } });
  const memberLogin = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email: memberEmail, password: 'password1234' } });
  expect(memberLogin.statusCode).toBe(200);
  memberHeaders = { cookie: memberLogin.headers['set-cookie'], 'x-workspace-id': workspaceId };
});

afterAll(async () => {
  if (app) await app.close();
  await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  await prisma.$disconnect();
});

describe('operator-only routes reject a MEMBER before touching the payload', () => {
  for (const route of operatorRoutes) {
    it(`${route.name} returns 403 INSUFFICIENT_ROLE`, async () => {
      const denied = await app.inject({ method: 'POST', url: route.url, headers: memberHeaders, payload: route.payload });
      expect(denied.statusCode).toBe(403);
      expect(denied.json().error).toBe('INSUFFICIENT_ROLE');

      // The same call as an operator is not rejected by the role gate, so the
      // 403 above comes from the membership role and not from a missing route.
      const allowed = await app.inject({ method: 'POST', url: route.url, headers: ownerHeaders, payload: route.payload });
      expect(allowed.statusCode).not.toBe(403);
    });
  }
});

import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { writeAuditEvent } from '../lib/audit.js';
import { getCompanyAgentRecord } from '../src/company-agents.js';

const workspaceIds: string[] = [];
let app: any;

afterAll(async () => {
  if (app) await app.close();
  await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  await prisma.$disconnect();
});

async function workspace(label: string) {
  const suffix = randomUUID();
  const email = `${label}-${suffix}@x.com`;
  const signup = await app.inject({
    method: 'POST', url: '/api/auth/signup',
    payload: { email, password: 'password1234', workspaceName: label, workspaceSlug: `${label}-${suffix}` },
  });
  expect(signup.statusCode).toBe(201);
  const workspaceId = signup.json().workspace.id;
  workspaceIds.push(workspaceId);
  const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
  return { workspaceId, headers: { cookie: login.headers['set-cookie'], 'x-workspace-id': workspaceId } };
}

describe('K.2 negative cross-workspace tests for control-plane tables', () => {
  it('AuditEvent: foreign workspace cannot observe A audit data', async () => {
    app = await buildServer();
    const a = await workspace('audit-a');
    const b = await workspace('audit-b');
    const marker = `K2_AUDIT_MARKER_${randomUUID()}`;
    await withWorkspaceTransaction(a.workspaceId, (tx: any) => writeAuditEvent({
      tx, workspaceId: a.workspaceId, type: 'orchestration_task_failed', actor: 'test',
      data: { marker },
    }));
    const own = await app.inject({ method: 'GET', url: '/api/self-healing/proposals', headers: a.headers });
    const foreign = await app.inject({ method: 'GET', url: '/api/self-healing/proposals', headers: b.headers });
    expect(own.statusCode).toBe(200);
    expect(foreign.statusCode).toBe(200);
    expect(foreign.body).not.toContain(marker);
  });

  it('Membership: foreign workspace header is rejected by requireAuthWorkspace', async () => {
    const a = await workspace('member-a');
    const b = await workspace('member-b');
    const res = await app.inject({ method: 'GET', url: '/api/items', headers: { cookie: b.headers.cookie, 'x-workspace-id': a.workspaceId } });
    expect(res.statusCode).toBe(403);
    const own = await app.inject({ method: 'GET', url: '/api/auth/me', headers: a.headers });
    expect(own.statusCode).toBe(200);
  });

  it('AgentRun/Agent data: foreign workspace cannot resolve A run records', async () => {
    const a = await workspace('agent-a');
    const b = await workspace('agent-b');
    const runId = `run-${randomUUID()}`;
    const marker = `K2_AGENT_MARKER_${randomUUID()}`;
    await withWorkspaceTransaction(a.workspaceId, async (tx: any) => {
      await tx.delegationRecord.create({
        data: {
          workspaceId: a.workspaceId, runId, fromRole: 'COO',
          toDepartment: 'publishing', reason: marker, taskIds: [marker],
        },
      });
    });
    const foreign: any = await getCompanyAgentRecord(b.workspaceId, runId);
    expect(JSON.stringify(foreign)).not.toContain(marker);
    const own: any = await getCompanyAgentRecord(a.workspaceId, runId);
    expect(JSON.stringify(own)).toContain(marker);
  });

  it('Incident: foreign workspace cannot read or resolve A incidents', async () => {
    const a = await workspace('inc-a');
    const b = await workspace('inc-b');
    const title = `K2_INCIDENT_${randomUUID()}`;
    const created = await app.inject({
      method: 'POST', url: '/api/incidents', headers: a.headers,
      payload: { title, severity: 'error', signature: 'sig', details: 'x' },
    });
    expect(created.statusCode).toBe(201);
    const id = created.json().incident.id;
    const list = await app.inject({ method: 'GET', url: '/api/incidents', headers: b.headers });
    expect(list.json().incidents.some((row: any) => row.id === id)).toBe(false);
    const resolve = await app.inject({ method: 'POST', url: `/api/incidents/${id}/resolve`, headers: b.headers, payload: {} });
    expect(resolve.statusCode).toBe(404);
    const own: any = await withWorkspaceTransaction(a.workspaceId, (tx: any) => tx.incident.findUnique({ where: { id } }));
    expect(own.status).toBe('open');
  });
});

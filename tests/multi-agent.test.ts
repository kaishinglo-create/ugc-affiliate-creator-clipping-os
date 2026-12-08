import 'dotenv/config';
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma } from '../lib/db.js';

describe('multi-agent', () => {
  let app: any;
  beforeAll(async () => { app = await buildServer(); });
  afterAll(async () => { await app.close(); await prisma.$disconnect(); });

  it('registers agent and runs task', async () => {
    const email = `ma-${Date.now()}@x.com`;
    const slug = `ma-${Date.now()}`;
    const r = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: 'MA', workspaceSlug: slug } });
    const ws = r.json().workspace.id;
    const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
    const cookie = login.headers['set-cookie'];
    const a = await app.inject({ method: 'POST', url: '/api/agents', headers: { cookie, 'x-workspace-id': ws }, payload: { name: 'Research', role: 'research', capabilities: ['search'] } });
    expect(a.statusCode).toBe(201);
    const t = await app.inject({ method: 'POST', url: '/api/agent-tasks', headers: { cookie, 'x-workspace-id': ws }, payload: { name: 'task1', agentId: a.json().agent.id, input: { q: 'test' } } });
    expect(t.statusCode).toBe(201);
    const mode = process.env.AGENT_AI_MODE;
    vi.stubEnv('AGENT_AI_MODE', 'off');
    const run = await app.inject({ method: 'POST', url: `/api/agent-tasks/${t.json().task.id}/run-manual`, headers: { cookie, 'x-workspace-id': ws } });
    vi.stubEnv('AGENT_AI_MODE', mode);
    expect(run.statusCode).toBe(200);
    expect(run.json().task.output._meta.source).toBe('deterministic_planner');
    expect(run.json().task.error).toBeNull();
    const list = await app.inject({ method: 'GET', url: '/api/agent-tasks', headers: { cookie, 'x-workspace-id': ws } });
    const task = (list.json().tasks || []).find((x: any) => x.id === t.json().task.id);
    expect(task.status).toBe('succeeded');
    expect(task.output).toEqual(run.json().task.output);
  });

  it('queues an unassigned task through the existing orchestration API', async () => {
    const stamp = Date.now();
    const email = `ma-queue-${stamp}@x.com`;
    const signup = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: 'Queue test', workspaceSlug: `ma-queue-${stamp}` } });
    expect(signup.statusCode).toBe(201);
    const ws = signup.json().workspace.id;
    const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
    const headers = { cookie: login.headers['set-cookie'], 'x-workspace-id': ws };
    const t = await app.inject({ method: 'POST', url: '/api/agent-tasks', headers, payload: { name: 'Queued task' } });
    expect(t.statusCode).toBe(201);
    const run = await app.inject({ method: 'POST', url: `/api/agent-tasks/${t.json().task.id}/run`, headers });
    expect(run.statusCode).toBe(202);
    const orchestrationId = run.json().orchestration.id;
    expect(typeof orchestrationId).toBe('string');
    const execution = await app.inject({ method: 'GET', url: `/api/agent-tasks/${t.json().task.id}/execution`, headers });
    expect(execution.statusCode).toBe(200);
    expect(execution.json().orchestration.id).toBe(orchestrationId);
    // No fake output: the task stays queued until a real runtime executes it.
    const list = await app.inject({ method: 'GET', url: '/api/agent-tasks', headers });
    const task = (list.json().tasks || []).find((x: any) => x.id === t.json().task.id);
    expect(task.status).toBe('queued');
    expect(task.output).toBeNull();
    expect(task.orchestrationId).toBe(orchestrationId);
  });

  it('denies orchestration mutations to ordinary workspace members', async () => {
    const email = `ma-role-${Date.now()}@x.com`;
    const signup = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: 'Role test', workspaceSlug: `ma-role-${Date.now()}` } });
    expect(signup.statusCode).toBe(201);
    const ws = signup.json().workspace.id;
    const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
    const headers = { cookie: login.headers['set-cookie'], 'x-workspace-id': ws };
    await prisma.membership.updateMany({ where: { workspaceId: ws }, data: { role: 'MEMBER' } });
    for (const url of ['/api/orchestrations', '/api/orchestrations/nonexistent/cancel', '/api/departments/seed']) {
      const result = await app.inject({ method: 'POST', url, headers, payload: { goal: 'test' } });
      expect(result.statusCode).toBe(403);
      expect(result.json().error).toBe('INSUFFICIENT_ROLE');
    }
  });

  it('initializes company agents safely under concurrent requests', async () => {
    const stamp = Date.now();
    const email = `ma-seed-${stamp}@x.com`;
    const signup = await app.inject({ method:'POST', url:'/api/auth/signup', payload:{email,password:'password1234',workspaceName:'Seed test',workspaceSlug:`ma-seed-${stamp}`} });
    expect(signup.statusCode).toBe(201);
    const ws = signup.json().workspace.id;
    const login = await app.inject({method:'POST',url:'/api/auth/login',payload:{email,password:'password1234'}});
    const headers = {cookie:login.headers['set-cookie'],'x-workspace-id':ws};
    const seed = () => app.inject({method:'POST',url:'/api/departments/seed',headers,payload:{}});
    const results = await Promise.all([seed(),seed()]);
    for (const result of results) expect(result.statusCode).toBe(201);
    const read = () => app.inject({method:'GET',url:'/api/company/agents',headers});
    const first = await read();
    expect(first.statusCode).toBe(200);
    const agents = first.json().agents as {id:string;name:string}[];
    expect(agents.length).toBeGreaterThan(0);
    expect(new Set(agents.map(a=>a.name)).size).toBe(agents.length);
    expect((await seed()).statusCode).toBe(201);
    expect((await read()).json().agents.map((a:{id:string})=>a.id).sort()).toEqual(agents.map(a=>a.id).sort());
  });

  it('blocks agent task execution when kill switch is active', async () => {
    const email = `mab-${Date.now()}@x.com`;
    const slug = `mab-${Date.now()}`;
    const r = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: 'MAB', workspaceSlug: slug } });
    const ws = r.json().workspace.id;
    const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
    const cookie = login.headers['set-cookie'];
    const a = await app.inject({ method: 'POST', url: '/api/agents', headers: { cookie, 'x-workspace-id': ws }, payload: { name: 'Research2', role: 'research', capabilities: ['search'] } });
    const t = await app.inject({ method: 'POST', url: '/api/agent-tasks', headers: { cookie, 'x-workspace-id': ws }, payload: { name: 'task2', agentId: a.json().agent.id, input: { q: 'test2' } } });
    const act = await app.inject({ method: 'POST', url: '/api/security/kill-switch/activate', headers: { cookie, 'x-workspace-id': ws }, payload: { reason: 'test-kill-agent' } });
    expect(act.statusCode).toBe(200);
    const run = await app.inject({ method: 'POST', url: `/api/agent-tasks/${t.json().task.id}/run-manual`, headers: { cookie, 'x-workspace-id': ws } });
    expect(run.statusCode).toBe(409);
    expect(run.json().error).toBe('KILL_SWITCH_ACTIVE');
    const list = await app.inject({ method: 'GET', url: '/api/agent-tasks', headers: { cookie, 'x-workspace-id': ws } });
    const task = (list.json().tasks || []).find((x: any) => x.id === t.json().task.id);
    expect(task.status).toBe('queued');
    const de = await app.inject({ method: 'POST', url: '/api/security/kill-switch/deactivate', headers: { cookie, 'x-workspace-id': ws } });
    expect(de.statusCode).toBe(200);
  });
});

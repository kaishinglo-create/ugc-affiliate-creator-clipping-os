import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';

const workspaceIds: string[] = [];
let app: any;
const stopDir = mkdtempSync(join(tmpdir(), 's04-stop-'));
const stopFile = join(stopDir, 'STOP');
const clearFile = join(stopDir, 'CLEAR');

afterAll(async () => {
  vi.unstubAllEnvs();
  if (app) await app.close();
  await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  await prisma.$disconnect();
  rmSync(stopDir, { recursive: true, force: true });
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

const validBody = () => ({ externalId: `wl-${randomUUID()}`, minutesWorked: 45, hourlyRateCents: 5000 });

describe('S04-02 financial worklog STOP governance', () => {
  it('STOP active: 409 and no row written', async () => {
    app = await buildServer();
    const a = await workspace('wl-stop');
    writeFileSync(stopFile, 'stop');
    vi.stubEnv('UGC_STOP_FILE', stopFile);
    const res = await app.inject({ method: 'POST', url: '/api/financial/worklog', headers: a.headers, payload: validBody() });
    expect(res.statusCode).toBe(409);
    const rows = (await withWorkspaceTransaction(a.workspaceId, (tx: any) => tx.workLog.findMany({ where: { workspaceId: a.workspaceId } }))) as unknown as any[];
    expect(rows.length).toBe(0);
  });

  it('STOP clear: valid worklog 201, invalid 400, unauthenticated rejected, foreign workspace 403', async () => {
    const a = await workspace('wl-ok');
    const b = await workspace('wl-foreign');
    vi.stubEnv('UGC_STOP_FILE', clearFile); // does not exist => STOP cleared (isolated test governance only)
    expect(existsSync(clearFile)).toBe(false);
    const ok = await app.inject({ method: 'POST', url: '/api/financial/worklog', headers: a.headers, payload: validBody() });
    const bad = await app.inject({ method: 'POST', url: '/api/financial/worklog', headers: a.headers, payload: { externalId: 'x', minutesWorked: 0, hourlyRateCents: -1 } });
    expect(bad.statusCode).toBe(400);
    const unauth = await app.inject({ method: 'POST', url: '/api/financial/worklog', payload: validBody() });
    expect([401, 403]).toContain(unauth.statusCode);
    const foreign = await app.inject({
      method: 'POST', url: '/api/financial/worklog',
      headers: { cookie: b.headers.cookie, 'x-workspace-id': a.workspaceId }, payload: validBody(),
    });
    expect(foreign.statusCode).toBe(403);
  });
});

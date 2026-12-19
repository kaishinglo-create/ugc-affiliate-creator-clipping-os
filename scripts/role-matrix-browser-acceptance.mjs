// DASH-D02-ROLE-MATRIX: reproducible browser role/STOP/workspace-isolation matrix.
// Creates throwaway OWNER/ADMIN/MEMBER users in the local test database via the
// real API + Prisma fixture, then verifies UI controls and backend responses in
// a real Chromium browser. No production access, no secrets printed.
import 'dotenv/config';
import { chromium } from '../browser-runtime-host/node_modules/playwright/index.mjs';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '../src/generated/prisma/index.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';

const BASE = process.env.UGC_BASE || 'http://127.0.0.1:3000';
const OUT = process.env.ROLE_EVIDENCE_DIR || 'docs/testing/evidence/role-matrix-20261212';
await mkdir(OUT, { recursive: true });
const id = randomUUID().slice(0, 12);
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function signup(name) {
  const res = await fetch(`${BASE}/api/auth/signup`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: `role-${name}-${id}@example.test`, password: `Role-${id}-pw`, name, workspaceName: `${name} WS`, workspaceSlug: `role-${name}-${id}` }),
  });
  if (res.status !== 201) throw new Error(`signup ${name} failed: ${res.status}`);
  return { workspaceId: (await res.json()).workspace.id, cookie: res.headers.get('set-cookie')?.split(';')[0] };
}

async function login(email, password, workspaceId) {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (res.status !== 200) throw new Error(`login ${email} failed: ${res.status}`);
  const cookie = res.headers.get('set-cookie')?.split(';')[0];
  const me = await fetch(`${BASE}/api/auth/me`, { headers: { cookie } });
  return { cookie, workspaceId, role: (await me.json()).workspaces.find((w) => w.id === workspaceId)?.role };
}

const results = [];
const createdWorkspaceIds = [];
const createdEmails = [];
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
try {
  const owner = await signup('owner');
  createdWorkspaceIds.push(owner.workspaceId);
  const passwordHash = await bcrypt.hash(`Role-${id}-pw`, 12);
  const roles = {};
  for (const role of ['ADMIN', 'MEMBER']) {
    const email = `role-${role.toLowerCase()}-${id}@example.test`;
    createdEmails.push(email);
    const user = await prisma.user.create({ data: { email, passwordHash, name: role } });
    await prisma.membership.create({ data: { userId: user.id, workspaceId: owner.workspaceId, role } });
    roles[role] = await login(email, `Role-${id}-pw`, owner.workspaceId);
  }
  roles.OWNER = { ...owner, role: 'OWNER' };
  const other = await signup('other');
  createdWorkspaceIds.push(other.workspaceId);
  createdEmails.push(`role-other-${id}@example.test`, `role-owner-${id}@example.test`);

  for (const [role, ctxData] of Object.entries(roles)) {
    const record = { role, checks: {}, ok: false };
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const [name, value] = ctxData.cookie.split('=');
    await context.addCookies([{ name, value, url: BASE }]);
    await context.addInitScript((ws) => localStorage.setItem('ugc_workspaceId', ws), ctxData.workspaceId);
    const page = await context.newPage();
    const responses = [];
    page.on('response', (r) => { if (r.url().includes('/api/')) responses.push(`${r.status()} ${r.url().split('/api/')[1].slice(0, 60)}`); });
    try {
      await page.goto(BASE);
      await page.locator('.owner-kpis').first().waitFor({ state: 'visible', timeout: 25_000 });
      record.checks.dashboard = true;

      // Deactivate any leftover DB kill-switch as owner before probing controls.
      if (role === 'OWNER') {
        await page.request.post(`${BASE}/api/security/kill-switch/deactivate`, { headers: { cookie: ctxData.cookie, 'x-workspace-id': ctxData.workspaceId }, data: {} });
      }
      await page.reload();
      await page.locator('.owner-kpis').first().waitFor({ state: 'visible', timeout: 20_000 });
      await page.waitForFunction(() => /STOP: (AKTIV|NICHT AKTIV)/.test(document.getElementById('owner-stop')?.textContent || ''), undefined, { timeout: 20_000 });
      const activateVisible = await page.locator('#stop-activate').isVisible();
      const deactivateVisible = await page.locator('#stop-deactivate').isVisible();
      record.checks.controls = { activateVisible, deactivateVisible };
      record.checks.shell = await page.evaluate(() => ({
        stopText: document.getElementById('owner-stop')?.textContent,
        controlHidden: document.getElementById('owner-stop-control')?.hidden,
        workspace: document.getElementById('owner-workspace')?.textContent,
        ls: localStorage.getItem('ugc_workspaceId'),
      }));
      record.checks.responses = responses.slice(-25);
      record.checks.killSwitchApi = await page.evaluate(async () => {
        const r = await fetch('/api/security/kill-switch', { headers: { 'X-Workspace-Id': localStorage.getItem('ugc_workspaceId') } });
        return { status: r.status, body: (await r.text()).slice(0, 120) };
      });
      record.checks.controlsOk = role === 'OWNER'
        ? activateVisible && !deactivateVisible
        : role === 'ADMIN'
          ? activateVisible && !deactivateVisible
          : !activateVisible && !deactivateVisible;

      const headers = { cookie: ctxData.cookie, 'x-workspace-id': ctxData.workspaceId, 'content-type': 'application/json' };
      const activate = await page.request.post(`${BASE}/api/security/kill-switch/activate`, { headers, data: { reason: 'role-matrix' } });
      const deactivate = await page.request.post(`${BASE}/api/security/kill-switch/deactivate`, { headers, data: {} });
      record.checks.backend = { activate: activate.status(), deactivate: deactivate.status() };
      record.checks.backendOk = role === 'MEMBER'
        ? activate.status() === 403 && deactivate.status() === 403
        : role === 'ADMIN'
          ? activate.status() === 200 && deactivate.status() === 403
          : activate.status() === 200 && deactivate.status() === 200;

      // Negative tenant test: a session of workspace A cannot read workspace B.
      const cross = await page.request.get(`${BASE}/api/approvals`, { headers: { ...headers, 'x-workspace-id': other.workspaceId } });
      record.checks.crossWorkspace = cross.status();
      record.checks.crossWorkspaceBlocked = cross.status() === 403;
      await page.screenshot({ path: join(OUT, `role-${role.toLowerCase()}.png`), fullPage: true });
      record.ok = Object.values(record.checks).filter((v) => typeof v === 'boolean').every(Boolean);
    } catch (error) {
      record.error = String(error?.message || error).split('\n')[0];
    } finally {
      await context.close();
    }
    results.push(record);
    console.log(`ROLE result ${role}: ${record.ok ? 'PASS' : 'FAIL'} ${record.error || ''}`);
  }
} finally {
  await browser.close();
  if (createdWorkspaceIds.length) await prisma.workspace.deleteMany({ where: { id: { in: createdWorkspaceIds } } }).catch(() => undefined);
  if (createdEmails.length) await prisma.user.deleteMany({ where: { email: { in: createdEmails } } }).catch(() => undefined);
  await prisma.$disconnect();
}

const summary = { at: new Date().toISOString(), total: results.length, passed: results.filter((r) => r.ok).length, results };
await writeFile(join(OUT, 'results.json'), JSON.stringify(summary, null, 2));
console.log(`ROLE summary: ${summary.passed}/${summary.total} PASS`);
if (summary.passed !== summary.total) process.exitCode = 1;

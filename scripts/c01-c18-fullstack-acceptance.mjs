// Fullstack per-view acceptance for the canonical 18 dashboard views (C01–C18).
// Creates a throwaway workspace through the real UI, opens every view, exercises
// available refresh actions, verifies backend API responses and honest states,
// and stores per-view screenshots + machine-readable evidence.
import { chromium } from '../browser-runtime-host/node_modules/playwright/index.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';

const BASE = process.env.UGC_BASE || 'http://127.0.0.1:3000';
const OUT = process.env.C01_EVIDENCE_DIR || 'docs/testing/evidence/c01-c18-fullstack-20261212';
await mkdir(OUT, { recursive: true });

const VIEWS = [
  ['overview', 'Kommandozentrale'], ['decisions', 'Entscheidungen'], ['business', 'Geschäftsbereiche'],
  ['radar', 'Product Radar'], ['creators', 'Creators'], ['clipping', 'Clipping Studio'],
  ['kdp', 'KDP'], ['agents', 'Agent Control'], ['jobs', 'Aufgaben & Prozesse'],
  ['knowledge', 'Lernen & Wissen'], ['system', 'Systemkontrolle'], ['analytics', 'Analytics & Revenue'],
  ['strategy', 'Strategie & Ziele'], ['assets', 'Ressourcen'], ['api-integrations', 'API Integration Center'],
  ['setup', 'Einrichtung'], ['audit', 'Protokolle & Audit'], ['help', 'Hilfe & Dokumentation'],
];

const badText = /DEMO DATA|Demo mode|offline demo|● LIVE DATA|simulated success/i;
const results = [];
const id = randomUUID().slice(0, 12);
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const apiErrors = [];
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 300)));
  page.on('response', (r) => {
    if (!r.url().includes('/api/')) return;
    if (r.status() >= 400 && !r.url().includes('/api/auth/me')) apiErrors.push(`${r.status()} ${r.url().split('/api/')[1]}`);
  });

  await page.goto(BASE);
  await page.locator('#show-signup').click();
  for (const [name, value] of Object.entries({
    email: `c01-${id}@example.test`, password: `C01-${id}-pw`, name: 'C01 Owner',
    workspaceName: 'C01 Workspace', workspaceSlug: `c01-${id}`,
  })) await page.locator(`#signup-form input[name="${name}"]`).fill(value);
  await page.locator('#signup-form button[type="submit"]').click();
  await page.locator('.owner-kpis').first().waitFor({ state: 'visible', timeout: 25_000 });

  for (const [view, crumb] of VIEWS) {
    const record = { view, checks: {}, ok: false };
    const beforeErrors = apiErrors.length;
    pageErrors.length = 0;
    try {
      const nav = page.locator(`button.nav[data-view="${view}"]`);
      const group = page.locator('details.owner-group').filter({ has: nav });
      if (await group.count() === 1 && await group.getAttribute('open') === null) await group.locator('summary').click();
      await nav.click();
      await page.waitForFunction((expected) => {
        const c = document.querySelector('#crumb');
        const p = document.querySelector('#page');
        return c && p && c.textContent.trim() === expected && p.innerText.trim().length > 20
          && !p.innerText.includes('LOADING');
      }, crumb, { timeout: 15_000 });

      const text = await page.locator('#page').innerText();
      const active = await page.locator(`button.nav[data-view="${view}"]`).getAttribute('aria-current');
      record.checks.crumb = true;
      record.checks.bodyFilled = text.trim().length > 40;
      record.checks.honest = !badText.test(text);
      record.checks.navActive = active === 'page';

      // Exercise a refresh action when the view exposes one.
      const refresh = page.locator('#page button[data-action="refresh"], #page button[data-action="setup-refresh"]');
      if (await refresh.count() > 0) {
        await refresh.first().click();
        await page.waitForTimeout(700);
        record.checks.refreshAction = true;
      } else record.checks.refreshAction = 'none';

      // Persistence check: re-navigate away and back; view must still render
      // real backend data or explicit empty/unknown markers (no fabricated state).
      const firstText = await page.locator('#page').innerText();
      await page.locator('button.nav[data-view="overview"]').first().click();
      await page.waitForTimeout(300);
      await nav.click();
      await page.waitForFunction((expected) => document.querySelector('#crumb')?.textContent.trim() === expected, crumb, { timeout: 10_000 });
      const again = await page.locator('#page').innerText();
      record.checks.persistentRender = again.trim().length > 40 && !badText.test(again);
      record.checks.firstTextLength = firstText.length;
      record.checks.secondTextLength = again.length;

      await page.screenshot({ path: join(OUT, `view-${view}.png`), fullPage: true });
      record.checks.newApiErrors = apiErrors.slice(beforeErrors);
      record.checks.pageErrors = pageErrors.slice();
      record.ok = Object.values(record.checks)
        .filter((v) => typeof v === 'boolean' || v === 'none' || Array.isArray(v))
        .every((v) => v === true || v === 'none' || Array.isArray(v) && v.length === 0);
    } catch (error) {
      record.error = String(error?.message || error).split('\n')[0];
    }
    results.push(record);
    console.log(`C01 result ${view}: ${record.ok ? 'PASS' : 'FAIL'} ${record.error || ''}`);
  }
} finally {
  await browser.close();
}

const summary = {
  at: new Date().toISOString(),
  total: results.length,
  passed: results.filter((r) => r.ok).length,
  failed: results.filter((r) => !r.ok).map((r) => ({ view: r.view, error: r.error, checks: r.checks })),
  results,
};
await writeFile(join(OUT, 'results.json'), JSON.stringify(summary, null, 2));
console.log(`C01 summary: ${summary.passed}/${summary.total} PASS`);
if (summary.passed !== summary.total) process.exitCode = 1;

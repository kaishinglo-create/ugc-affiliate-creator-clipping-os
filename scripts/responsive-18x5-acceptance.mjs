// DASH-D05-RESPONSIVE / MT-010: 18 canonical views x 5 viewports.
// Reuses the C01-C18 flow, checks no horizontal overflow, visible KPI/key
// content and no page errors per cell; stores machine-readable evidence.
import { chromium } from '../browser-runtime-host/node_modules/playwright/index.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';

const BASE = process.env.UGC_BASE || 'http://127.0.0.1:3000';
const OUT = process.env.RESPONSIVE_EVIDENCE_DIR || 'docs/testing/evidence/responsive-18x5-20261212';
await mkdir(OUT, { recursive: true });

const VIEWS = [
  'overview', 'decisions', 'business', 'radar', 'creators', 'clipping', 'kdp', 'agents',
  'jobs', 'knowledge', 'system', 'analytics', 'strategy', 'assets', 'api-integrations',
  'setup', 'audit', 'help',
];
const VIEWPORTS = [[1440, 900], [1920, 1080], [1280, 800], [768, 1024], [390, 844]];
const badText = /DEMO DATA|Demo mode|offline demo|● LIVE DATA/i;
const id = randomUUID().slice(0, 12);
const results = [];
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
try {
  for (const [width, height] of VIEWPORTS) {
    const context = await browser.newContext({ viewport: { width, height } });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 200)));
    try {
      await page.goto(BASE);
      await page.locator('#show-signup').click();
      for (const [name, value] of Object.entries({
        email: `rsp-${id}-${width}@example.test`, password: `Rsp-${id}-pw`, name: 'RSP', workspaceName: 'RSP WS', workspaceSlug: `rsp-${id}-${width}`,
      })) await page.locator(`#signup-form input[name="${name}"]`).fill(value);
      await page.locator('#signup-form button[type="submit"]').click();
      await page.locator('.owner-kpis').first().waitFor({ state: 'visible', timeout: 25_000 });

      for (const view of VIEWS) {
        const cell = { viewport: `${width}x${height}`, view, ok: false };
        try {
          const nav = page.locator(`button.nav[data-view="${view}"]`);
          const group = page.locator('details.owner-group').filter({ has: nav });
          if (width <= 768) await page.locator('#menu').click().catch(() => undefined);
          // Legacy views (e.g. creators) live in a separate details group that
          // starts closed; open it before clicking regardless of viewport.
          if (await group.count() === 1 && await group.getAttribute('open') === null) {
            await group.locator('summary').click();
          }
          await nav.click({ timeout: 10_000 });
          await page.waitForFunction(() => {
            const p = document.querySelector('#page');
            return p && p.innerText.trim().length > 20 && !p.innerText.includes('LOADING');
          }, undefined, { timeout: 12_000 });
          const text = await page.locator('#page').innerText();
          const metrics = await page.evaluate(() => ({
            docW: document.documentElement.scrollWidth,
            winW: window.innerWidth,
            pageOverflowX: document.querySelector('#page')?.scrollWidth - document.querySelector('#page')?.clientWidth,
          }));
          cell.checks = {
            filled: text.trim().length > 40,
            honest: !badText.test(text),
            noOverflow: metrics.docW <= metrics.winW + 1 && metrics.pageOverflowX <= 1,
            noPageErrors: pageErrors.length === 0,
          };
          cell.metrics = metrics;
          cell.ok = Object.values(cell.checks).every(Boolean);
        } catch (error) {
          cell.error = String(error?.message || error).split('\n')[0];
        }
        results.push(cell);
        console.log(`RSP ${width}x${height} ${view}: ${cell.ok ? 'PASS' : 'FAIL'} ${cell.error || ''}`);
      }
      await page.screenshot({ path: join(OUT, `viewport-${width}x${height}-last-view.png`), fullPage: true });
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
const summary = {
  at: new Date().toISOString(),
  cells: results.length,
  passed: results.filter((r) => r.ok).length,
  failed: results.filter((r) => !r.ok),
  results,
};
await writeFile(join(OUT, 'results.json'), JSON.stringify(summary, null, 2));
console.log(`RSP summary: ${summary.passed}/${summary.cells} PASS`);
if (summary.passed !== summary.cells) process.exitCode = 1;

// P0 visual evidence from the existing isolated UGC service.
import { chromium } from '../browser-runtime-host/node_modules/playwright/index.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';

const base = 'http://127.0.0.1:3000';
const out = process.env.P0_EVIDENCE_DIR || '/tmp/owner-cockpit-evidence';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true });
const results = [];
try {
  for (const [width, height] of [[1440,900],[1920,1080],[390,844]]) {
    const context = await browser.newContext({ viewport: { width, height } });
    const page = await context.newPage();
    let errors = 0;
    page.on('pageerror', () => { errors++; });
    try {
      await page.goto(base);
      await page.locator('#show-signup').waitFor();
      await page.screenshot({ path: join(out, width+'-login.png') });
      const id = randomUUID().slice(0,12);
      const response = await context.request.post(base+'/api/auth/signup', { data: {
        email: 'p0-'+id+'@example.test', password: 'P0-test-'+id+'-pw',
        name: 'P0 Test', workspaceName: 'P0 Test Workspace', workspaceSlug: 'p0-'+id
      }});
      if (response.status() !== 201) throw new Error('Synthetic signup failed');
      const session = await response.json();
      const stop = await context.request.get(base+'/api/security/kill-switch', { headers: {'x-workspace-id':session.workspace.id} });
      if (!stop.ok() || (await stop.json()).active !== true) throw new Error('STOP not confirmed; refusing further acceptance');
      await page.reload();
      const nav = width < 768 ? page.locator('.owner-mobile [data-view="overview"]') : page.locator('button.nav[data-view="overview"]');
      await nav.click();
      await page.locator('.owner-kpis').waitFor();
      await page.waitForFunction(() => document.getElementById('owner-stop')?.textContent === 'STOP: AKTIV');
      await page.screenshot({ path: join(out,width+'-cockpit.png'), fullPage:true });
      const groups = await page.locator('details.owner-group').count();
      const kpis = await page.locator('.owner-kpis .stat').count();
      const businesses = await page.locator('.owner-business > *').count();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      await page.locator('#owner-assistant-toggle').click();
      await page.locator('#owner-assistant').waitFor();
      await page.screenshot({ path: join(out,width+'-assistant.png'), fullPage:true });
      await page.locator('#owner-assistant-toggle').click();
      const closed = await page.locator('#owner-assistant').isHidden();
      results.push({width,height,groups,kpis,businesses,overflow,errors,closed,pass:groups===6&&kpis===4&&businesses===4&&!overflow&&!errors&&closed});
    } catch {
      results.push({width,height,pass:false,reason:'Browser or safety assertion failed',errors});
    } finally { await context.close(); }
  }
} finally {
  await browser.close();
  await writeFile(join(out,'visual-results.json'),JSON.stringify({commit:process.env.GITHUB_SHA||null,results},null,2));
}
if (results.length!==3 || results.some(r=>!r.pass)) process.exitCode=1;

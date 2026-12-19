// P0 visual evidence from the existing isolated UGC service.
import { chromium } from '../browser-runtime-host/node_modules/playwright/index.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';

const base = 'http://127.0.0.1:3000';
const out = process.env.P0_EVIDENCE_DIR || '/tmp/owner-cockpit-evidence';
await mkdir(out, { recursive: true });
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined;
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'], ...(executablePath ? { executablePath } : {}) });
const results = [];
try {
  for (const [width, height] of [[1440,900],[1920,1080],[768,1024],[390,844]]) {
    const context = await browser.newContext({ viewport: { width, height } });
    const page = await context.newPage();
    let errors = 0;
    let stage = 'login';
    page.on('pageerror', () => { errors++; });
    try {
      await page.goto(base);
      await page.locator('#show-signup').waitFor();
      await page.screenshot({ path: join(out, width+'-login.png') });
      stage = 'signup';
      const id = randomUUID().slice(0,12);
      await page.locator('#show-signup').click();
      for (const [name,value] of Object.entries({email:'p0-'+id+'@example.test',password:'P0-test-'+id+'-pw',name:'P0 Test',workspaceName:'P0 Test Workspace',workspaceSlug:'p0-'+id})) {
        await page.locator('#signup-form input[name="'+name+'"]').fill(value);
      }
      await page.locator('#signup-form button[type="submit"]').click();
      // The command center renders KPI cards rather than a legacy .heading h1.
      await page.locator('.owner-kpis').first().waitFor({state:'visible',timeout:20000});
      stage = 'isolated STOP fixture';
      if (process.env.NODE_ENV !== 'test' || process.env.GITHUB_ACTIONS !== 'true') throw new Error('Isolated CI required');
      const workspaceId = await page.evaluate(() => localStorage.getItem('ugc_workspaceId'));
      if (!workspaceId) throw new Error('Missing test workspace');
      const me = await page.request.get(base + '/api/auth/me');
      if (!me.ok()) throw new Error('Test session unavailable');
      const identity = await me.json();
      if (!identity.workspaces?.some(w => w.id === workspaceId && w.name === 'P0 Test Workspace' && w.slug === 'p0-'+id)) throw new Error('Unexpected test workspace');
      const headers = {'X-Workspace-Id': workspaceId};
      const activation = await page.request.post(base + '/api/security/kill-switch/activate', {headers, data:{reason:'Isolated P0 acceptance fixture'}});
      if (!activation.ok() || (await activation.json()).active !== true) throw new Error('STOP activation failed');
      const verified = await page.request.get(base + '/api/security/kill-switch', {headers});
      if (!verified.ok() || (await verified.json()).active !== true) throw new Error('Backend STOP verification failed');
      await page.reload();
      stage = 'initial STOP';
      await page.waitForFunction(() => document.getElementById('owner-stop')?.textContent === 'STOP: AKTIV',undefined,{timeout:15000});
      stage = 'overview navigation';
      const nav = width <= 768 ? page.locator('.owner-mobile [data-view="overview"]') : page.locator('button.nav[data-view="overview"]');
      if (width > 768) {
        const group = page.locator('details.owner-group').filter({ has: nav });
        if (await group.count() === 1 && await group.getAttribute('open') === null) await group.locator('summary').click();
      }
      await nav.click();
      stage = 'cockpit rendering';
      await page.locator('.owner-kpis').waitFor();
      stage = 'cockpit STOP';
      await page.waitForFunction(() => document.getElementById('owner-stop')?.textContent === 'STOP: AKTIV');
      stage = 'cockpit screenshot and metrics';
      await page.screenshot({ path: join(out,width+'-cockpit.png'), fullPage:true });
      const legacyClosed = await page.locator('details.owner-group.owner-group-legacy').evaluate(el => !el.open);
      const quickLinks = await page.locator('.quick-actions button[data-view]').count();
      const groups = await page.locator('details.owner-group:not(.owner-group-legacy)').count();
      const legacyGroups = await page.locator('details.owner-group.owner-group-legacy').count();
      const kpis = await page.locator('.owner-kpis .stat').count();
      const businesses = await page.locator('.owner-business > *').count();
      const overflowDetails = await page.evaluate(() => ({
        documentWidth: document.documentElement.scrollWidth,
        viewportWidth: innerWidth,
        elements: [...document.querySelectorAll('body *')].filter(el => {
          const rect = el.getBoundingClientRect();
          const style = getComputedStyle(el);
          return style.display !== 'none' && style.position !== 'fixed' && rect.width > 0 && rect.right > innerWidth + 0.5;
        }).slice(0,8).map(el => ({ tag: el.tagName.toLowerCase(), className: String(el.className).slice(0,90), right: Math.round(el.getBoundingClientRect().right) }))
      }));
      const overflow = overflowDetails.documentWidth > overflowDetails.viewportWidth;
      if (overflow) console.log('P0 mobile overflow diagnostics: '+JSON.stringify(overflowDetails));
      stage = 'assistant opening';
      const assistant = page.locator('#owner-assistant');
      // Desktop (>=1200) may auto-open the assistant by design; normalize to closed before testing toggle.
      if (await assistant.isVisible()) {
        await page.locator('#owner-assistant-toggle').click();
        await assistant.waitFor({ state: 'hidden' });
      }
      await page.locator('#owner-assistant-toggle').click();
      await assistant.waitFor({ state: 'visible' });
      const assistantLinks = await page.locator('#owner-assistant button[data-assistant-prompt]').count();
      const assistantOverflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      await page.screenshot({ path: join(out,width+'-assistant.png'), fullPage:true });
      await page.locator('#owner-assistant-toggle').click();
      stage = 'assistant closing';
      const closed = await assistant.isHidden();
      results.push({width,height,groups,legacyGroups,kpis,businesses,overflow,errors,closed,legacyClosed,quickLinks,assistantLinks,assistantOverflow,pass:groups===6&&legacyGroups===1&&kpis===4&&businesses===4&&!overflow&&!errors&&closed&&legacyClosed&&quickLinks===6&&assistantLinks===5&&!assistantOverflow});
    } catch (error) {
      results.push({width,height,pass:false,stage,reason:error?.name === 'TimeoutError' ? 'Browser or STOP assertion timed out' : 'Browser or safety assertion failed',errors});
    } finally {
      console.log('P0 visual result: '+JSON.stringify(results.at(-1)));
      await context.close();
    }
  }
} finally {
  await browser.close();
  await writeFile(join(out,'visual-results.json'),JSON.stringify({commit:process.env.GITHUB_SHA||null,results},null,2));
}
if (results.length!==4 || results.some(r=>!r.pass)) process.exitCode=1;

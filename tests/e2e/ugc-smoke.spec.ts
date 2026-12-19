// @ts-expect-error Playwright is installed only under browser-runtime-host.
import { test, expect } from '../../browser-runtime-host/node_modules/playwright/test.mjs';
import { randomUUID } from 'node:crypto';

type Fixtures = { page: any };
const UGC_BASE = process.env.UGC_BASE_URL || 'http://127.0.0.1:3000';

async function fetchWithRetry(url: string, init: RequestInit = {}): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await fetch(url, { ...init, signal: AbortSignal.timeout(20_000) });
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

test('UGC smoke: health, auth, dashboard navigation, logout', async ({ page }: Fixtures) => {
  // Health endpoint is reachable.
  const health = await fetchWithRetry(`${UGC_BASE}/health`);
  expect(health.status).toBe(200);

  // Unauthenticated app shows the login form.
  await page.goto(`${UGC_BASE}/`);
  await expect(page.locator('#show-signup')).toBeVisible();
  await expect(page.locator('#login-form')).toBeVisible();

  // Sign up a throwaway workspace (synthetic identity, no real credentials).
  const suffix = randomUUID().replace(/-/g, '').slice(0, 12);
  const email = `e2e-smoke-${suffix}@example.test`;
  const password = `E2E-Smoke-${suffix}-pw`;
  await page.locator('#show-signup').click();
  await page.locator('#signup-form input[name="email"]').fill(email);
  await page.locator('#signup-form input[name="password"]').fill(password);
  await page.locator('#signup-form input[name="name"]').fill('E2E Smoke');
  await page.locator('#signup-form input[name="workspaceName"]').fill('E2E Smoke');
  await page.locator('#signup-form input[name="workspaceSlug"]').fill(`e2e-smoke-${suffix}`);
  await page.locator('#signup-form button[type="submit"]').click();

  // Authenticated dashboard renders (new user lands on Setup Center).
  await expect(page.locator('#login')).toBeHidden({ timeout: 20_000 });
  await expect(page.locator('#live-badge')).toContainText('WORKSPACE DATA', { timeout: 15_000 });
  await expect(page.locator('#profile-name')).not.toHaveText(/Nicht angemeldet|Not signed in/);
  await expect(page.locator('#owner-stop')).toContainText(/STOP:/);
  // New workspace: Setup Center is the initial onboarding surface.
  await expect(page.locator('#page')).toContainText(/UGC Setup Center|Setup Center|Einrichtungs-Checkliste/);

  // Navigate to Kommandozentrale (owner cockpit).
  const cmdNav = page.locator('button.nav[data-view="command-center"]');
  const cmdGroup = page.locator('details.owner-group').filter({ has: cmdNav });
  if (await cmdGroup.count() === 1 && (await cmdGroup.getAttribute('open')) === null) {
    await cmdGroup.locator('summary').click();
  }
  await expect(cmdNav).toBeVisible();
  await cmdNav.click();
  await expect(page.locator('.owner-kpis')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('#crumb')).toHaveText('Kommandozentrale');

  // Core navigation renders real views without demo/live-data labels.
  for (const [view, title] of [['analytics', 'Analytics & Revenue'], ['agents', 'Agent Control'], ['api-integrations', 'API Integration Center']] as const) {
    const nav = page.locator(`button.nav[data-view="${view}"]`);
    const group = page.locator('details.owner-group').filter({ has: nav });
    if (await group.count() === 1 && (await group.getAttribute('open')) === null) {
      await group.locator('summary').click();
    }
    await expect(nav).toBeVisible();
    await nav.click();
    await expect(page.locator('#crumb')).toHaveText(title, { timeout: 15_000 });
    await expect(page.locator('#page')).not.toBeEmpty();
    const body = await page.locator('#page').innerText();
    expect(body).not.toMatch(/DEMO DATA|Demo mode|offline demo|● LIVE DATA/);
  }

  // Logout returns to the login screen.
  await page.locator('[data-action="logout"]').click();
  await expect(page.locator('#login-form')).toBeVisible({ timeout: 15_000 });
});

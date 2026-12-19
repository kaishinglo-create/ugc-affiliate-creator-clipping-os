// Playwright is installed in browser-runtime-host, outside this project's
// TypeScript dependency tree. Runtime resolution still works from the repo root.
// @ts-expect-error Playwright has no declaration at this relative path.
import { defineConfig, devices } from './browser-runtime-host/node_modules/playwright/test.mjs';

const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined;

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  // List output by default; JSON report is written to test-results (gitignored)
  // for machine-readable failure reporting without exposing an HTML UI.
  reporter: [
    ['list'],
    ['json', { outputFile: 'test-results/playwright-results.json' }],
  ],
  outputDir: 'test-results/artifacts',
  use: {
    baseURL: 'http://127.0.0.1:3031',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        headless: true,
        launchOptions: { args: ['--no-sandbox'], ...(executablePath ? { executablePath } : {}) },
      },
    },
  ],
});

import fs from 'node:fs';
import { defineConfig } from '@playwright/test';

const CACHED_HEADLESS_SHELL =
  '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';

const executablePath = fs.existsSync(CACHED_HEADLESS_SHELL)
  ? CACHED_HEADLESS_SHELL
  : undefined;

const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000';
const parsedUrl = new URL(baseURL);
const serverPort = parsedUrl.port || '3000';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  reporter: 'list',
  webServer: {
    command: `npm run preview -- --port ${serverPort} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
  use: {
    baseURL,
    viewport: { width: 1440, height: 900 },
    headless: true,
    launchOptions: executablePath ? { executablePath } : undefined,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});

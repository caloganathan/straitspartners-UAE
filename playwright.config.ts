import { defineConfig, devices } from '@playwright/test';

const channel = process.env.PW_CHANNEL || undefined; // e.g. PW_CHANNEL=chrome to use an installed Chrome locally
const baseURL = process.env.BASE_URL || 'http://127.0.0.1:8788';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel, viewport: { width: 1280, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel } },
  ],
  // `npm run preview` = wrangler dev serving ./dist with the real Worker. Build first (npm run build).
  webServer: process.env.BASE_URL
    ? undefined
    : { command: 'npx wrangler dev --local --port 8788 --ip 127.0.0.1', url: 'http://127.0.0.1:8788/api/health', reuseExistingServer: true, timeout: 120_000 },
});

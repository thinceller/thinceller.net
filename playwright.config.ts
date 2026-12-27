import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://localhost:4322';

export default defineConfig({
  testDir: './e2e',
  outputDir: 'test-results/',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: { baseURL, trace: 'on-first-retry' },
  projects: [
    { name: 'setup', testMatch: 'setup.ts' },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['setup'],
    },
  ],
  // The dev server is used because only it lets tests sign in without Cloudflare Access.
  // --ignore-lock keeps it in the foreground when an AI agent runs the tests.
  webServer: {
    command: 'pnpm exec astro dev --port 4322 --ignore-lock',
    url: baseURL,
    timeout: 120 * 1000,
    reuseExistingServer: !process.env.CI,
  },
});

import { defineConfig, devices } from '@playwright/test'

/**
 * Ebee E2E test configuration.
 *
 * Tests run against the local Vite dev server, which proxies `/api` to
 * the backend at http://localhost:8085.
 *
 * Required environment variables (use a .env.local or export before running):
 *   E2E_BASE_URL=http://localhost:5173
 *   E2E_ADMIN_EMAIL=super@ebee.lk
 *   E2E_ADMIN_PASSWORD=Super@dmin123!
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'setup',
      testMatch: /.*\.setup\.ts/,
    },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['setup'],
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'npm run dev',
        url: 'http://localhost:5173',
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
})

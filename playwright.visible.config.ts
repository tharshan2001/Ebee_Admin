import { defineConfig, devices } from '@playwright/test'

/**
 * Visible (headed) Playwright configuration.
 *
 * Runs tests one at a time in a visible Chrome window with a slowMo
 * delay so you can watch the workflow execute.
 *
 * Adjust delay with E2E_SLOW_MO_MS (default 1000ms).
 */
const slowMoMs = parseInt(process.env.E2E_SLOW_MO_MS || '500', 10)

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  reporter: 'line',
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:5173',
    headless: false,
    viewport: { width: 1440, height: 900 },
    launchOptions: {
      slowMo: slowMoMs,
      args: ['--start-maximized'],
    },
    trace: 'off',
    screenshot: 'off',
    video: 'off',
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

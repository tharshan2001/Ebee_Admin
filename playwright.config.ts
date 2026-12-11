import { defineConfig, devices } from '@playwright/test'
import { API_URL, APP_URL, STACK } from './e2e/stack/config'

/**
 * Ebee E2E test configuration.
 *
 * `npm run test:e2e` starts its own empty database, backend and admin (see e2e/stack) and
 * removes them afterwards. It never reuses a server that is already running.
 */
export default defineConfig({
  testDir: './e2e',
  // One database is shared by every test, so they run one at a time.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  globalTeardown: './e2e/stack/teardown.ts',
  use: {
    baseURL: APP_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /.*\.setup\.ts/ },
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, dependencies: ['setup'] },
  ],
  webServer: [
    {
      command: 'node e2e/stack/start-backend.mjs',
      // Not /actuator/health: that reports DOWN because mail is switched off.
      url: `${API_URL}/actuator/health/liveness`,
      reuseExistingServer: false,
      timeout: 300_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 15_000 },
    },
    {
      command: `npm run dev -- --port ${STACK.appPort} --strictPort`,
      url: APP_URL,
      reuseExistingServer: false,
      timeout: 120_000,
      // Set here so a developer's .env can't point the app at another backend.
      env: {
        VITE_API_URL: '/api',
        VITE_WS_URL: '/ws',
        VITE_API_PROXY_TARGET: API_URL,
        VITE_WS_PROXY_TARGET: API_URL.replace('http', 'ws'),
      },
    },
  ],
})

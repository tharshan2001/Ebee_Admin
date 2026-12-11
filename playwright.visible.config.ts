import { defineConfig } from '@playwright/test'
import base from './playwright.config'

/** The same run in a visible Chrome window, slowed down. Delay: E2E_SLOW_MO_MS (default 500). */
export default defineConfig(base, {
  timeout: 120_000,
  reporter: 'line',
  use: {
    headless: false,
    viewport: { width: 1440, height: 900 },
    launchOptions: { slowMo: parseInt(process.env.E2E_SLOW_MO_MS || '500', 10), args: ['--start-maximized'] },
    trace: 'off',
    screenshot: 'off',
  },
})

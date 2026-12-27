import { expect, type Page } from '@playwright/test'
import { test } from './fixtures/test'
import { APP_URL } from './stack/config'
import { HOME, MISSING_ID, REDIRECTS, ROUTES, type Role } from './fixtures/routes'

const SESSIONS: Record<Role, string> = {
  SUPER_ADMIN: 'e2e/.auth/admin.json',
  ADMIN: 'e2e/.auth/manager.json',
  AGENT: 'e2e/.auth/agent.json',
  DRIVER: 'e2e/.auth/driver.json',
}

/** Where the app settles after opening an address: a refused route sends you to the role's first page. */
async function open(page: Page, path: string) {
  await page.goto(path)
  await expect(page.getByRole('main', { name: 'Page content' })).toBeVisible()
  // Without a graphics card, drawing the live map can freeze the page for over 10 seconds, and nothing can be
  // checked until it is done. A page that never loads still fails.
  await expect(page.getByRole('status', { name: 'Loading page' })).toHaveCount(0, { timeout: 30_000 })
  // Pages fail on the data they load, so look only once it has arrived.
  // The app keeps a live connection open (it falls back to a long request when the socket can't
  // connect), so the network may never go quiet: wait a while for it, then look anyway.
  await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {})
  const url = new URL(page.url())
  return url.pathname + url.search
}

/** A missing trip sends you to the trip list, which drivers may not open, so they end at their first page. */
const bouncesHome = (role: Role, path: string) => role === 'DRIVER' && path === `/trips/${MISSING_ID}`

for (const role of Object.keys(SESSIONS) as Role[]) {
  test.describe(`routes as ${role}`, () => {
    test.use({ storageState: SESSIONS[role] })

    test('opens the pages the role may see and no others', async ({ page }) => {
      test.setTimeout(5 * 60_000)
      const crashes: string[] = []
      page.on('pageerror', error => crashes.push(`${new URL(page.url()).pathname}: ${error.message}`))

      const home = HOME[role]
      for (const [path, roles] of ROUTES) {
        const landed = (await open(page, path)).split('?')[0]
        // Refused pages go to the role's first page. An allowed page may still move on (no such record).
        if (!roles.includes(role)) expect.soft(landed, `${path} should be refused`).toBe(home)
        else if (path !== home && path !== `/orders/${MISSING_ID}` && !bouncesHome(role, path)) expect.soft(landed, `${path} should open`).not.toBe(home)
        await expect.soft(page.getByText('Something went wrong'), `${path} crashed`).toHaveCount(0)
      }
      expect(crashes).toEqual([])
    })
  })
}

test.describe('old addresses', () => {
  test.use({ storageState: SESSIONS.SUPER_ADMIN })

  for (const [from, to] of REDIRECTS) {
    test(`${from} goes to ${to}`, async ({ page }) => {
      await page.goto(from)
      await expect(page).toHaveURL(`${APP_URL}${to}`)
    })
  }

  test('an unknown address says so', async ({ page }) => {
    await open(page, '/no-such-page')
    await expect(page.getByRole('main').getByText(/not found/i).first()).toBeVisible()
  })
})

test.describe('the API refuses what the pages hide', () => {
  for (const role of ['AGENT', 'DRIVER'] as const) {
    test.describe(role, () => {
      test.use({ storageState: SESSIONS[role] })

      test('cannot read admin data', async ({ page }) => {
        const sent = page.waitForRequest(request => !!request.headers().authorization)
        await open(page, '/')
        const authorization = (await sent).headers().authorization
        const statuses = await page.evaluate(async authorization => {
          const paths = [
            '/users', '/suppliers', '/admin/audit-logs', '/ip-whitelist',
          ]
          return Promise.all(paths.map(async path =>
            [path, (await fetch(`/api${path}`, { headers: { Authorization: authorization } })).status]))
        }, authorization)
        for (const [path, status] of statuses) expect.soft(status, String(path)).toBe(403)
      })
    })
  }
})

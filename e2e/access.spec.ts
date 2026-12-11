import { test, expect, type Page } from '@playwright/test'
import { APP_URL } from './stack/config'
import { MISSING_ID, REDIRECTS, ROUTES, type Role } from './fixtures/routes'

const SESSIONS: Record<Role, string> = {
  SUPER_ADMIN: 'e2e/.auth/admin.json',
  ADMIN: 'e2e/.auth/manager.json',
  AGENT: 'e2e/.auth/agent.json',
  DRIVER: 'e2e/.auth/driver.json',
}

/** Where the app settles after opening an address: a refused route sends you to the dashboard. */
async function open(page: Page, path: string) {
  await page.goto(path)
  await expect(page.getByRole('main', { name: 'Page content' })).toBeVisible()
  await expect(page.getByRole('status', { name: 'Loading page' })).toHaveCount(0)
  // Pages fail on the data they load, so look only once it has arrived.
  await page.waitForLoadState('networkidle')
  const url = new URL(page.url())
  return url.pathname + url.search
}

/** Known bug, covered by its own test below: the page reads stock counts these roles are not sent. */
const crashesFor = (role: Role, path: string) =>
  // A missing product sends you to the list, so its address crashes too.
  (path === '/products' || path === `/products/${MISSING_ID}`) && (role === 'AGENT' || role === 'DRIVER')

/** A missing trip sends you to the trip list, which drivers may not open, so they end at the dashboard. */
const bouncesHome = (role: Role, path: string) => role === 'DRIVER' && path === `/trips/${MISSING_ID}`

for (const role of ['AGENT', 'DRIVER'] as const) {
  test.describe(`products as ${role}`, () => {
    test.use({ storageState: SESSIONS[role] })

    test('the product list opens', async ({ page }) => {
      test.fail(true, 'Bug: ProductList crashes without the staff-only stock counts')
      await open(page, '/products')
      await expect(page.getByText('Something went wrong')).toHaveCount(0)
    })
  })
}

for (const role of Object.keys(SESSIONS) as Role[]) {
  test.describe(`routes as ${role}`, () => {
    test.use({ storageState: SESSIONS[role] })

    test('opens the pages the role may see and no others', async ({ page }) => {
      test.setTimeout(5 * 60_000)
      const crashes: string[] = []
      page.on('pageerror', error => crashes.push(`${new URL(page.url()).pathname}: ${error.message}`))

      for (const [path, roles] of ROUTES) {
        const landed = (await open(page, path)).split('?')[0]
        // Refused pages go to the dashboard. An allowed page may still move on (no such record).
        if (!roles.includes(role)) expect.soft(landed, `${path} should be refused`).toBe('/')
        else if (path !== '/' && !bouncesHome(role, path)) expect.soft(landed, `${path} should open`).not.toBe('/')
        if (!crashesFor(role, path)) {
          await expect.soft(page.getByText('Something went wrong'), `${path} crashed`).toHaveCount(0)
        }
      }
      expect(crashes.filter(crash => !crashesFor(role, crash.split(':')[0]))).toEqual([])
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
        await open(page, '/')
        const statuses = await page.evaluate(async () => {
          const token = JSON.parse(localStorage.getItem('auth-storage')!).state.token
          const paths = [
            '/users', '/suppliers', '/admin/audit-logs', '/ip-whitelist',
          ]
          return Promise.all(paths.map(async path =>
            [path, (await fetch(`/api${path}`, { headers: { Authorization: `Bearer ${token}` } })).status]))
        })
        for (const [path, status] of statuses) expect.soft(status, String(path)).toBe(403)
      })
    })
  }
})

import { expect, type Page } from '@playwright/test'
import { test } from './fixtures/test'
import { seedDriver, seedOrder, seedTrip } from './fixtures/orders'
import { product } from './fixtures/seed'

test.use({ storageState: 'e2e/.auth/admin.json' })

/** The server answers sign-in and the frame of the app, and fails everything the page itself asks for. */
const breakServer = (page: Page) => page.route('**/api/**', route =>
  /\/api\/(auth|profile|notifications)/.test(route.request().url())
    ? route.continue()
    : route.fulfill({ status: 500, json: { success: false, message: 'down' } }))

const CLAIMS = /all customer balances agree|all clear|no [a-z ]+ yet|LKR 0\.00|(^|\s)0%/i

for (const path of ['/orders', '/customers', '/suppliers', '/customer-money', '/supplier-dues', '/finance', '/finance/accounts',
  '/accounting', '/accounting/checks', '/accounting/ledgers', '/expenses', '/stock', '/purchase-orders', '/admin/commission-config']) {
  test(`${path} says it could not load, rather than showing nothing or zero`, async ({ page }) => {
    await breakServer(page)
    await page.goto(path)
    await expect(page.getByTestId('page-load-alert')).toBeVisible()
    await expect(page.locator('main [data-slot="skeleton"]')).toHaveCount(0)
    await expect(page.getByRole('main')).not.toContainText(CLAIMS)
  })
}

test('an order that fails to load stays on its page and can be tried again', async ({ page, request }) => {
  const order = await seedOrder(request)
  await breakServer(page)
  await page.goto(`/orders/${order.id}`)
  await expect(page.getByTestId('page-load-alert')).toBeVisible()
  await expect(page).toHaveURL(new RegExp(order.id))
  await page.unroute('**/api/**')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { name: order.orderNumber }).first()).toBeVisible()
  await expect(page.getByTestId('page-load-alert')).toHaveCount(0)
})

test('a customer without a credit limit is not over it', async ({ page, request }) => {
  const { customer } = await seedOrder(request)
  await page.goto(`/customers/${customer.id}`)
  await expect(page.getByRole('main')).toContainText('No limit')
  await expect(page.getByRole('main')).not.toContainText('over limit')
})

test('records that fail to load stay on their page, with no blank form to save over them', async ({ page, request }) => {
  const [item, driver, { trip }] = [await product(request, 'Kept'), await seedDriver(request), await seedTrip(request)]
  await breakServer(page)
  for (const path of [`/products/${item.id}/edit`, `/products/${item.id}/stock-history`, `/drivers/${driver.id}`, `/trips/${trip.id}`]) {
    await page.goto(path)
    await expect(page.getByTestId('page-load-alert')).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`${path}$`))
    await expect(page.locator('main [data-slot="skeleton"]')).toHaveCount(0)
    await expect(page.getByRole('button', { name: /save/i })).toHaveCount(0)
  }
})

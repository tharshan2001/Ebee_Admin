import { expect } from '@playwright/test'
import { test } from './fixtures/test'
import { seedOrder } from './fixtures/orders'
import { users } from './fixtures/users'
import { LoginPage } from './pages/LoginPage'

test.use({ storageState: 'e2e/.auth/admin.json' })

test('the dashboard counts every waiting order and lists the newest first', async ({ page, request }) => {
  const newest = await seedOrder(request)
  const summary = page.waitForResponse(r => r.url().includes('/reports/orders/summary'))
  await page.goto('/')
  const { data } = await (await summary).json()
  const attention = page.getByTestId('needs-attention')
  await expect(attention.getByRole('link', { name: /Orders awaiting confirmation/ })).toContainText(String(data.pendingCount))
  await expect(page.getByRole('row').nth(1)).toContainText(newest.orderNumber)
})

test('figures that fail to load are never reported as all clear', async ({ page }) => {
  await page.route('**/api/reports/**', route => route.fulfill({ status: 500, json: { success: false, message: 'down' } }))
  await page.goto('/')
  await expect(page.getByTestId('needs-attention')).toContainText('Couldn’t load')
  await expect(page.getByTestId('needs-attention-clear')).toHaveCount(0)
  await expect(page.getByText('All above reorder level')).toHaveCount(0)
})

test('this month is compared with the same days of last month', async ({ page }) => {
  const asked = page.waitForRequest(r => r.url().includes('/reports/sales/summary') && r.url().includes('startDate='))
  await page.clock.setFixedTime(new Date('2026-03-30T10:00:00+05:30'))
  await page.goto('/')
  const params = new URL((await asked).url()).searchParams
  expect([params.get('startDate'), params.get('endDate')]).toEqual(['2026-02-01', '2026-02-28'])
})

const activeTrip = (name: string, orderCount: number, deliveredOrderCount: number, failedOrderCount: number, openOrderCount: number) => ({
  id: name, name, driverName: 'Ravi', orderCount, deliveredOrderCount, failedOrderCount, openOrderCount, expectedAmount: 1000,
})

test('each active trip says how far it is and keeps its failures in view', async ({ page }) => {
  await page.route('**/api/trips?status=IN_PROGRESS', route => route.fulfill({ json: { success: true, data: [
    activeTrip('Just left', 4, 0, 0, 4),
    activeTrip('Halfway', 4, 1, 1, 2),
    activeTrip('Finished', 4, 3, 1, 0),
    activeTrip('Empty', 0, 0, 0, 0),
  ] } }))
  await page.goto('/')
  const row = (name: string) => page.getByRole('link', { name: new RegExp(`^${name}.*LKR`) })
  await expect(row('Just left')).toContainText('0 of 4 deliveredOn route')
  await expect(row('Halfway')).toContainText('1 of 4 delivered · 1 failedOn route')
  await expect(row('Finished')).toContainText('3 of 4 delivered · 1 failedDone')
  await expect(row('Empty')).toContainText('No orders')
})

test('active trips load again after the connection drops', async ({ page }) => {
  let trips = [activeTrip('Before', 1, 0, 0, 1)]
  let drop = () => {}
  let blocked = false
  await page.route('**/api/trips?status=IN_PROGRESS', route => route.fulfill({ json: { success: true, data: trips } }))
  await page.routeWebSocket(/\/ws\/.+\/websocket/, ws => {
    if (blocked) { ws.close(); return }
    ws.connectToServer()
    drop = () => ws.close()
  })
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Before', exact: true })).toBeVisible()
  await expect(page.getByText('Live', { exact: true })).toBeVisible()

  blocked = true
  drop()
  await expect(page.getByText('Connecting…')).toBeVisible()
  trips = [activeTrip('After', 1, 0, 0, 1)]
  blocked = false
  await expect(page.getByText('Live', { exact: true })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('link', { name: 'After', exact: true })).toBeVisible()
})

test.describe('signed out', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('signing in writes no token or password to the console', async ({ page }) => {
    const lines: string[] = []
    page.on('console', async m => { lines.push(m.text(), ...(await Promise.all(m.args().map(a => a.jsonValue().then(v => JSON.stringify(v) ?? '').catch(() => ''))))) })
    await new LoginPage(page).submit(users.admin.email, 'Wrong-Pass!999')
    await expect(page.locator('[data-sonner-toast], [role="alert"]').first()).toBeVisible()
    const answer = page.waitForResponse(response => response.url().endsWith('/auth/login') && response.ok())
    await new LoginPage(page).login(users.admin.email, users.admin.password)
    const token = (await (await answer).json()).data.token as string
    expect(token).toBeTruthy()
    const all = lines.join('\n')
    expect(all).not.toContain(token)
    expect(all).not.toContain('Wrong-Pass!999')
    expect(all).not.toContain(users.admin.password)
  })
})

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

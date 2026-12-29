import { expect } from '@playwright/test'
import { fills } from '../src/components/dashboard/figures/fill'
import type { Figures } from '../src/hooks/useDashboardData'
import { test } from './fixtures/test'
import { seedOrder } from './fixtures/orders'
import { users } from './fixtures/users'
import { LoginPage } from './pages/LoginPage'

test.use({ storageState: 'e2e/.auth/admin.json' })

test('figures that fail to load are never reported as fine', async ({ page }) => {
  await page.route('**/api/reports/**', route => route.fulfill({ status: 500, json: { success: false, message: 'down' } }))
  await page.goto('/')
  await expect(page.getByTestId('needs-attention')).toContainText(/couldn’t load/i)
  await expect(page.getByTestId('needs-attention').getByText('All clear')).toHaveCount(0)
  await expect(page.getByRole('alert').filter({ hasText: 'Nothing below is counted as zero' })).toBeVisible()
  const main = page.getByRole('main')
  await expect(main).not.toContainText(/LKR 0\b/)
  await page.unroute('**/api/reports/**')
  await page.getByRole('button', { name: 'Try again' }).first().click()
  await expect(page.getByText('Nothing below is counted as zero')).toHaveCount(0)
})

test('the period is kept in the address, and the agents report follows it', async ({ page }) => {
  await page.goto('/?report=agents')
  await page.getByRole('button', { name: 'Period: This month' }).click()
  await expect(page.getByRole('menuitemradio')).toHaveCount(4)
  await page.getByRole('menuitem', { name: 'More' }).click()
  const asked = page.waitForRequest(r => r.url().includes('/sales/leaderboard'))
  await page.getByRole('menuitemradio', { name: 'Yesterday' }).click()
  const params = new URL((await asked).url()).searchParams
  expect(params.get('startDate')).toBeTruthy()
  expect(params.get('startDate')).toBe(params.get('endDate'))
  await expect(page).toHaveURL(/period=yesterday/)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Period: Yesterday' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Agents', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('the page scrolls in one place only', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'How profit is worked out' })).toBeAttached()
  const scrollers = await page.getByRole('main').evaluate(main => [...main.querySelectorAll('*')]
    .filter(e => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.clientHeight > 400 && e.scrollHeight > e.clientHeight).length)
  expect(scrollers).toBe(1)
})

test('a sale shows in the figures, the sales amount and the orders chart', async ({ page, request }) => {
  await seedOrder(request)
  await page.goto('/?period=today')
  const orders = page.getByRole('link', { name: /^Orders\s*\d/ }).first()
  const amount = page.getByRole('slider', { name: 'Sales amount by day' })
  await expect(amount).toHaveAttribute('aria-valuetext', /, LKR [1-9]/)
  const [had, sold] = [await orders.innerText(), (await amount.getAttribute('aria-valuetext'))!]
  await seedOrder(request)
  // It arrives without a reload
  await expect(orders).not.toHaveText(had, { useInnerText: true })
  await expect(amount).not.toHaveAttribute('aria-valuetext', sold)
  const chart = page.getByRole('group', { name: /^Orders by day/ })
  await chart.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(chart).toContainText(/: \d+ orders?$/)
})

test('the sales amount is read day by day, with the mouse or the keys', async ({ page }) => {
  await page.route('**/api/reports/sales/trend**', async route => {
    const days = new URL(route.request().url()).searchParams
    const [y, m, d] = days.get('endDate')!.split('-').map(Number)
    const data = [1000, 0, 2000, 3000, 1500, 3000, 4500].map((totalRevenue, i) => ({
      period: new Date(Date.UTC(y, m - 1, d - 6 + i)).toISOString().slice(0, 10), totalRevenue, totalOrders: totalRevenue ? 1 : 0,
    }))
    await route.fulfill({ json: { success: true, data } })
  })
  await page.goto('/?period=today')
  const panel = page.getByRole('region', { name: 'Sales amount' })
  const line = panel.getByRole('slider')
  await expect(line).toHaveAttribute('aria-valuetext', /, LKR 4,500$/)
  await expect(panel).toContainText('+50.0%')
  await line.focus()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(line).toHaveAttribute('aria-valuetext', /, LKR 1,500$/)
  await expect(panel).toContainText('-50.0%')
  // Nothing was sold the day before, so there is nothing to compare with
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(line).toHaveAttribute('aria-valuetext', /, LKR 2,000$/)
  await expect(panel).not.toContainText('%')
  const box = (await line.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + 40)
  await expect(line).toHaveAttribute('aria-valuetext', /, LKR 3,000$/)
})

test('the figure cards start equally full in every period and rise with new orders', () => {
  const of = (orders: number) => ({ sales: { totalOrders: orders, totalRevenue: orders * 2000 }, profit: { netProfit: orders * 300 } }) as Figures
  const levels = (now: number, opened: number) => fills(of(now), of(opened)).slice(0, 3)
  const [start] = levels(4, 4)
  expect(start).toBeGreaterThan(0)
  expect(levels(4, 4)).toEqual([start, start, start])
  expect(levels(1000, 1000)).toEqual([start, start, start])
  const [one] = levels(1001, 1000)
  const [five] = levels(1005, 1000)
  expect(one).toBeGreaterThan(start)
  expect(five).toBeGreaterThan(one)
  // The big number stays clear, however busy the day
  expect(Math.max(...levels(900, 4))).toBeLessThan(0.45)
  // Nothing sold, a loss, or figures that couldn't load
  expect(levels(0, 0)).toEqual([0, 0, 0])
  expect(fills({ ...of(4), profit: { netProfit: -500 } } as Figures, of(4))[2]).toBe(0)
  expect(fills({}, {})).toEqual([0, 0, 0, 0, 0])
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

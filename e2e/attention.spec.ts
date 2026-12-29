import { expect, type Page } from '@playwright/test'
import { test } from './fixtures/test'
import { seedOrder } from './fixtures/orders'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

const failed = (n: number, day = n) => ({ orderId: `d${n}`, orderNumber: `ORD-D${n}`, customerName: `Shop ${n}`, customerPhone: '0770123401', district: 'Jaffna', driverName: 'Ravi', status: 'FAILED', deliveryFailureReason: `Reason ${n}`, paidAmount: 0, failedAt: `2026-01-0${day}T09:00:00`, createdAt: '2025-12-01T09:00:00' })
const order = (n: number, day = n) => ({ id: `o${n}`, orderNumber: `ORD-O${n}`, customerName: `Buyer ${n}`, district: 'Mannar', totalAmount: 1000 * n, status: 'PENDING', createdAt: `2026-01-0${day}T09:00:00` })
const low = (n: number, left: number, day = n) => ({ inventoryId: `i${n}`, productId: `p${n}`, productName: `Honey ${n}`, locationName: 'Main', itemCode: `H${n}`, currentStock: left, reorderLevel: 10, shortfall: 10 - left, lowSince: `2026-01-0${day}T09:00:00` })

interface Lists { failed: ReturnType<typeof failed>[]; orders: ReturnType<typeof order>[]; driver: ReturnType<typeof order>[]; low: ReturnType<typeof low>[] }

/** Answers with these lists. Change them, or name one in `down`, and the next load sees it. */
async function serve(page: Page, lists: Partial<Lists>) {
  const state = { failed: [], orders: [], driver: [], low: [], ...lists, down: [] as (keyof Lists)[] }
  const answer = (key: keyof Lists, paged: boolean) => ({
    status: state.down.includes(key) ? 500 : 200,
    json: { success: !state.down.includes(key), data: paged ? { content: state[key], totalElements: state[key].length, totalPages: 1, last: true } : state[key] },
  })
  await page.route(/\/api\/deliveries\?.*status=FAILED/, r => r.fulfill(answer('failed', true)))
  await page.route(/\/api\/orders\?.*status=PENDING/, r => r.fulfill(answer('orders', true)))
  await page.route(/\/api\/orders\/unassigned/, r => r.fulfill(answer('driver', true)))
  await page.route('**/api/reports/inventory/low-stock*', r => r.fulfill(answer('low', false)))
  return state
}

const card = (page: Page) => page.getByTestId('needs-attention')
const top = (page: Page) => card(page).locator('[data-top]')
const pill = (page: Page) => card(page).getByRole('button', { name: /^Needs attention, / })
/** The first icon in the row, and the one the closed card would open. */
const front = (page: Page) => card(page).locator('[data-mark][aria-pressed="true"]')
/** Opens the card at the oldest problem. The mouse stays over it, so it keeps still. */
async function open(page: Page) {
  await pill(page).click()
  while (!/(^|\D)1 \/ /.test(await top(page).innerText())) await card(page).getByRole('button', { name: 'Previous problem' }).click()
}

test('shows every kind in one line, oldest first, and goes round', async ({ page }) => {
  await serve(page, { failed: [failed(1, 3)], orders: [order(1, 1)], driver: [order(2, 4)], low: [low(1, 0, 2)] })
  await page.goto('/')
  await expect(card(page).locator('[data-count]')).toHaveText('4')
  await open(page)
  await expect(top(page)).toContainText('LKR 1,000')
  await expect(top(page)).toContainText('Buyer 1 · Mannar')
  await expect(top(page).getByRole('link', { name: 'Open ORD-O1' })).toHaveAttribute('href', '/orders/o1')
  const next = card(page).getByRole('button', { name: 'Next problem' })
  await next.click()
  await expect(top(page)).toContainText('Out of stock')
  await expect(top(page).getByRole('link', { name: 'Open product' })).toHaveAttribute('href', '/products/p1')
  await next.click()
  await expect(top(page)).toContainText('Reason 1')
  await next.click()
  await expect(top(page)).toContainText('Needs a driver')
  await expect(top(page).getByRole('link', { name: 'Put on a trip' })).toHaveAttribute('href', '/trips/new?order=o2')
  await next.click()
  await expect(top(page)).toContainText('LKR 1,000')
  await page.keyboard.press('ArrowLeft')
  await expect(top(page)).toContainText('Needs a driver')
})

test('moves on by itself, and stops for the mouse and the pause button', async ({ page }) => {
  await serve(page, { failed: [failed(1), failed(2), failed(3)] })
  await page.goto('/')
  await open(page)
  await page.mouse.move(0, 0)
  await expect(top(page)).toContainText('Reason 1')
  await expect(top(page)).toContainText('Reason 2', { timeout: 9000 })
  await top(page).hover()
  await page.waitForTimeout(6500)
  await expect(top(page)).toContainText('Reason 2')
  await card(page).getByRole('button', { name: 'Pause' }).click()
  await page.mouse.move(0, 0)
  await page.waitForTimeout(6500)
  await expect(top(page)).toContainText('Reason 2')
})

test('closed, the icons take turns and the front one is what opens', async ({ page }) => {
  await serve(page, { failed: [failed(1), failed(2), failed(3), failed(4)] })
  await page.goto('/')
  await page.mouse.move(0, 0)
  await expect(front(page)).toHaveAttribute('aria-label', 'Failed delivery, 3 of 4', { timeout: 9000 })
  await pill(page).hover()
  const shown = (await front(page).getAttribute('aria-label'))!.match(/\d/)![0]
  await page.waitForTimeout(3000)
  await pill(page).click()
  await expect(top(page)).toContainText(`Reason ${shown}`)
  await card(page).getByRole('button', { name: 'Failed delivery, 4 of 4' }).click()
  await expect(top(page)).toContainText('Reason 4')
})

test('opens over the page without moving it, and closes from outside or with Escape', async ({ page }) => {
  await serve(page, { failed: [failed(1)] })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  const trips = page.getByRole('region', { name: 'Active trips' })
  await expect(page.getByRole('region', { name: 'Where these orders are' })).toBeVisible()
  await expect(pill(page)).toBeVisible()
  const before = await trips.boundingBox()
  await pill(page).click()
  await expect(card(page).getByRole('button', { name: 'Close needs attention' })).toHaveAttribute('aria-expanded', 'true')
  await expect(card(page).getByRole('button', { name: 'Next problem' })).toHaveCount(0)
  expect(await trips.boundingBox()).toEqual(before)
  await page.keyboard.press('Escape')
  await expect(pill(page)).toBeFocused()
  await pill(page).click()
  await page.getByRole('heading', { name: 'Sales', exact: true }).click()
  await expect(pill(page)).toHaveAttribute('aria-expanded', 'false')
})

test('an order picked for a trip is already ticked in the planner', async ({ page }) => {
  await serve(page, { driver: [order(1), order(2)] })
  await page.goto('/')
  await open(page)
  await top(page).getByRole('link', { name: 'Put on a trip' }).click()
  await expect(page.getByRole('checkbox', { name: 'Select order ORD-O1' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Select order ORD-O2' })).not.toBeChecked()
})

test('retrying a delivery asks first, then the next problem takes its place', async ({ page }) => {
  const lists = await serve(page, { failed: [failed(1), failed(2)] })
  let sent = ''
  await page.route(/\/api\/deliveries\/d1\/status/, async route => {
    sent = route.request().url() + (route.request().postData() ?? '')
    lists.failed = [failed(2)]
    await route.fulfill({ json: { success: true, data: { ...failed(1), status: 'PENDING' } } })
  })
  await page.goto('/')
  await open(page)
  await top(page).getByRole('button', { name: 'Retry delivery' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  expect(sent).toBe('')
  await top(page).getByRole('button', { name: 'Retry delivery' }).click()
  await page.getByTestId('confirm-delivery-action').click()
  await expect(top(page)).toContainText('Reason 2')
  expect(sent).toContain('PENDING')
  await expect(card(page).locator('[data-count]')).toHaveText('1')
})

test('says all clear only when every list has loaded and is empty', async ({ page }) => {
  const lists = await serve(page, {})
  lists.down = ['low']
  await page.goto('/')
  const retry = card(page).getByRole('button', { name: 'Low stock couldn’t load. Retry' })
  await expect(retry).toBeVisible()
  await expect(card(page).getByText('All clear')).toHaveCount(0)
  lists.down = []
  await retry.click()
  await expect(card(page).getByText('All clear')).toBeVisible()
  lists.down = ['failed', 'orders', 'driver', 'low']
  await page.reload()
  await expect(card(page).getByRole('alert')).toContainText('Needs attention couldn’t load')
  lists.down = []
  await card(page).getByRole('button', { name: 'Try again' }).click()
  await expect(card(page).getByText('All clear')).toBeVisible()
})

test('a new order arrives live without replacing the card, and confirming it is saved', async ({ page, request }) => {
  // Only the new orders are real; one old failed delivery is always first
  await serve(page, { failed: [{ ...failed(1), failedAt: '2020-01-01T09:00:00' }] })
  await page.unroute(/\/api\/orders\?.*status=PENDING/)
  await seedOrder(request)
  await page.goto('/')
  await open(page)
  await expect(top(page)).toContainText('Reason 1')
  const waiting = async () => Number(await card(page).locator('[data-count]').innerText())
  const before = await waiting()
  await seedOrder(request)
  await expect.poll(waiting).toBe(before + 1)
  await expect(top(page)).toContainText('Reason 1')

  await card(page).getByRole('button', { name: 'Next problem' }).click()
  await top(page).getByRole('button', { name: 'Confirm order' }).click()
  const dialog = page.getByRole('alertdialog')
  const number = (await dialog.getByRole('heading').innerText()).match(/Confirm (.+)\?/)![1]
  const saved = page.waitForResponse(r => /\/orders\/[^/]+\/status\?status=CONFIRMED/.test(r.url()))
  await dialog.getByRole('button', { name: 'Confirm' }).click()
  expect((await saved).ok()).toBe(true)
  await expectToast(page, `${number} confirmed`)
  await expect.poll(waiting).toBe(before)
})

import { expect, type Page } from '@playwright/test'
import { test } from './fixtures/test'
import { seedOrder } from './fixtures/orders'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

const failed = (n: number) => ({ orderId: `d${n}`, orderNumber: `ORD-D${n}`, customerName: `Shop ${n}`, customerPhone: '0770123401', district: 'Jaffna', driverName: 'Ravi', status: 'FAILED', deliveryFailureReason: `Reason ${n}`, paidAmount: 0 })
const order = (n: number) => ({ id: `o${n}`, orderNumber: `ORD-O${n}`, customerName: `Buyer ${n}`, customerPhone: '0770123402', totalAmount: 1000 * n, status: 'PENDING', createdAt: '2026-01-01T09:00:00' })
const low = (n: number, left: number) => ({ productId: `p${n}`, productName: `Honey ${n}`, itemCode: `H${n}`, currentStock: left, reorderLevel: 10, shortfall: 10 - left })

interface Lists { failed: ReturnType<typeof failed>[]; orders: ReturnType<typeof order>[]; low: ReturnType<typeof low>[] }

/** Answers with these lists. Change them, or name one in `down`, and the next load sees it. */
async function serve(page: Page, lists: Lists) {
  const state = { ...lists, down: [] as (keyof Lists)[] }
  const answer = (key: keyof Lists, paged: boolean) => ({
    status: state.down.includes(key) ? 500 : 200,
    json: { success: !state.down.includes(key), data: paged ? { content: state[key], totalElements: state[key].length, totalPages: 1, last: true } : state[key] },
  })
  await page.route(/\/api\/deliveries\?.*status=FAILED/, r => r.fulfill(answer('failed', true)))
  await page.route(/\/api\/orders\?.*status=PENDING/, r => r.fulfill(answer('orders', true)))
  await page.route('**/api/reports/inventory/low-stock*', r => r.fulfill(answer('low', false)))
  return state
}

const card = (page: Page) => page.getByTestId('needs-attention')
const top = (page: Page) => card(page).locator('[data-top]')
const count = (page: Page, name: string) => card(page).getByRole('button', { name: new RegExp(`^${name}`) })

test('shows one problem at a time, most urgent first, and jumps between groups', async ({ page }) => {
  await serve(page, { failed: [failed(1), failed(2)], orders: [order(1)], low: [low(1, 4), low(2, 0)] })
  await page.goto('/')
  await expect(top(page)).toContainText('Reason 1')
  await expect(top(page)).toContainText('0770123401 · Jaffna · Ravi')
  await expect(top(page).getByRole('link', { name: 'Open' })).toHaveAttribute('href', '/delivery?mode=view&deliveryId=d1')
  await expect(count(page, 'Failed')).toHaveText(/Failed 2/)
  await card(page).getByRole('button', { name: 'Next problem' }).click()
  await expect(top(page)).toContainText('Reason 2')
  await count(page, 'Low stock').click()
  // The emptiest shelf comes first
  await expect(top(page)).toContainText('Out of stock')
  await expect(top(page).getByRole('link', { name: 'Open product' })).toHaveAttribute('href', '/products/p2')
  await page.keyboard.press('ArrowLeft')
  await expect(top(page)).toContainText('LKR 1,000')
  await expect(top(page).getByRole('link', { name: 'Open' })).toHaveAttribute('href', '/orders/o1')
})

test('retrying a delivery asks first, then the next problem takes its place', async ({ page }) => {
  const lists = await serve(page, { failed: [failed(1), failed(2)], orders: [], low: [] })
  let sent = ''
  await page.route(/\/api\/deliveries\/d1\/status/, async route => {
    sent = route.request().url() + (route.request().postData() ?? '')
    lists.failed = [failed(2)]
    await route.fulfill({ json: { success: true, data: { ...failed(1), status: 'PENDING' } } })
  })
  await page.goto('/')
  await top(page).getByRole('button', { name: 'Retry delivery' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  expect(sent).toBe('')
  await top(page).getByRole('button', { name: 'Retry delivery' }).click()
  await page.getByTestId('confirm-delivery-action').click()
  await expect(top(page)).toContainText('Reason 2')
  expect(sent).toContain('PENDING')
  await expect(count(page, 'Failed')).toHaveText(/Failed 1/)
})

test('says all clear only when every list has loaded and is empty', async ({ page }) => {
  const lists = await serve(page, { failed: [], orders: [], low: [] })
  lists.down = ['low']
  await page.goto('/')
  await expect(card(page)).toContainText('Couldn’t load. Try again')
  await expect(card(page).getByText('All clear')).toHaveCount(0)
  lists.down = []
  await count(page, 'Low stock').click()
  await expect(card(page).getByText('All clear')).toBeVisible()
  lists.down = ['failed', 'orders', 'low']
  await page.reload()
  await expect(card(page).getByRole('alert')).toContainText('Couldn’t load this')
  lists.down = []
  await card(page).getByRole('button', { name: 'Try again' }).click()
  await expect(card(page).getByText('All clear')).toBeVisible()
})

test('a new order arrives live without replacing the card, and confirming it is saved', async ({ page, request }) => {
  // The real lists, with only the failed deliveries fixed so there is always one on top
  await page.route(/\/api\/deliveries\?.*status=FAILED/, r => r.fulfill({ json: { success: true, data: { content: [failed(1)], totalElements: 1, totalPages: 1, last: true } } }))
  await seedOrder(request)
  await page.goto('/')
  await expect(top(page)).toContainText('Reason 1')
  const waiting = async () => Number((await count(page, 'To confirm').innerText()).match(/\d+/)![0])
  const before = await waiting()
  await seedOrder(request)
  await expect.poll(waiting).toBe(before + 1)
  await expect(top(page)).toContainText('Reason 1')

  await count(page, 'To confirm').click()
  await top(page).getByRole('button', { name: 'Confirm order' }).click()
  const dialog = page.getByRole('alertdialog')
  const number = (await dialog.getByRole('heading').innerText()).match(/Confirm (.+)\?/)![1]
  const saved = page.waitForResponse(r => /\/orders\/[^/]+\/status\?status=CONFIRMED/.test(r.url()))
  await dialog.getByRole('button', { name: 'Confirm' }).click()
  expect((await saved).ok()).toBe(true)
  await expectToast(page, `${number} confirmed`)
  await expect.poll(waiting).toBe(before)
})

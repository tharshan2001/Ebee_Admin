import { expect, type Page } from '@playwright/test'
import { test } from './fixtures/test'

test.use({ storageState: 'e2e/.auth/admin.json', viewport: { width: 1512, height: 780 } })

interface Order { id: string; orderNumber: string; customerName: string; district: string | null; status: string }

const order = (n: number, status: string, district: string | null, customerName = 'Nimal Stores'): Order =>
  ({ id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, orderNumber: `ORD-${n}`, customerName, district, status })
const FULL = { customerPhone: '0771234567', totalAmount: 5400, paidAmount: 0, billDiscount: 0, outstandingBalance: 5400, paymentStatus: 'UNPAID', createdAt: '2026-12-29T08:00:00', items: [] }

const START = [
  order(1, 'SHIPPED', 'Jaffna'), order(2, 'PENDING', 'Jaffna'), order(3, 'CONFIRMED', 'Trincomalee'), order(4, 'PROCESSING', 'Batticaloa'),
  order(5, 'FAILED', 'Mannar'), order(6, 'SHIPPED', 'Ampara'), order(7, 'PENDING', 'Vavuniya'),
]

/** Answers with these orders, and says over the live connection when one changes. */
async function serve(page: Page, first: Order[], delivered = 1284) {
  let orders = first
  let send = (_: string) => {}
  let drop = () => {}
  const subscriptions: string[] = []
  await page.route('**/api/orders?*', route => {
    const query = new URL(route.request().url()).searchParams
    const [number, size] = [Number(query.get('page')), Number(query.get('size'))]
    const found = orders.filter(o => !query.get('status') || o.status === query.get('status')).map(o => ({ ...FULL, ...o }))
    return route.fulfill({ json: { success: true, data: {
      content: found.slice(number * size, (number + 1) * size), totalElements: found.length, totalPages: Math.ceil(found.length / size), number, size, last: (number + 1) * size >= found.length,
    } } })
  })
  await page.route('**/api/reports/orders/summary*', route => route.fulfill({ json: { success: true, data: { totalOrders: orders.length, deliveredCount: delivered } } }))
  await page.routeWebSocket(/\/ws\/.+\/websocket/, ws => {
    const server = ws.connectToServer()
    subscriptions.length = 0
    ws.onMessage(message => {
      const frames = String(message).startsWith('[') ? JSON.parse(String(message)) as string[] : []
      const frame = frames.find(f => f.startsWith('SUBSCRIBE') && f.includes('destination:/topic/orders'))
      if (frame) subscriptions.push(/\nid:(.+)/.exec(frame)![1])
      server.send(message)
    })
    server.onMessage(message => ws.send(message))
    send = text => ws.send(text)
    drop = () => { void ws.close(); void server.close() }
  })
  return {
    /** Changes an order without a word, as while the connection is down. */
    quietly(next: Order) { orders = [...orders.filter(o => o.id !== next.id), next] },
    async change(next: Order) {
      const before = orders.find(o => o.id === next.id)
      this.quietly(next)
      if (next.status === 'DELIVERED') delivered++
      await expect.poll(() => subscriptions.length).toBeGreaterThan(0)
      const body = JSON.stringify({ orderId: next.id, orderNumber: next.orderNumber, previousStatus: before?.status ?? null, newStatus: next.status, created: !before, total: 5400 })
      for (const id of subscriptions) send(`a${JSON.stringify([`MESSAGE\nsubscription:${id}\nmessage-id:test\ndestination:/topic/orders\n\n${body}\0`])}`)
    },
    drop: () => drop(),
  }
}

const island = (page: Page) => page.getByTestId('order-island')
const count = (page: Page, name: string) => island(page).getByRole('button', { name })
const district = (page: Page, name: string) => island(page).locator('.name', { hasText: name })
const settled = (page: Page) => expect(island(page)).not.toHaveAttribute('data-moving', /./, { timeout: 15_000 })
const says = (page: Page) => island(page).getByRole('status')

test('the island rises with the app and shows where the open orders are', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await serve(page, START)
  await page.goto('/orders')
  await expect(island(page)).toHaveAttribute('data-moving', 'open', { timeout: 15_000 })
  // A new width moves the camera and stops nothing
  await page.setViewportSize({ width: 1280, height: 780 })
  await settled(page)
  for (const [name, n] of [['Pending', 2], ['Confirmed', 1], ['Processing', 1], ['Shipped', 2], ['Delivered', '1,284'], ['Failed', 1]]) await expect(count(page, String(name))).toHaveText(`${name} ${n}`)
  for (const [name, n] of [['Jaffna', 2], ['Trincomalee', 1], ['Batticaloa', 1], ['Mannar', 1], ['Ampara', 1], ['Vavuniya', 1]]) await expect(district(page, String(name))).toHaveText(`${name}${n}`)

  // Only once: coming back just shows it
  await page.getByTestId('create-order-button').click()
  await expect(page).toHaveURL(/\/orders\/quick/)
  await page.goBack()
  await expect(district(page, 'Jaffna')).toBeVisible()
  await expect(island(page)).not.toHaveAttribute('data-moving', /./)
  expect(errors).toEqual([])
})

test('orders move over the island as they change', async ({ page }) => {
  const shop = await serve(page, START)
  await page.goto('/orders')
  await expect(district(page, 'Jaffna')).toBeAttached({ timeout: 15_000 })
  await settled(page)

  await shop.change(order(8, 'PENDING', 'Kilinochchi', 'Vanni Fresh'))
  await expect(says(page)).toHaveText('New order ORD-8, Vanni Fresh, Kilinochchi')
  await expect(count(page, 'Pending')).toHaveText('Pending 3')
  await expect(district(page, 'Kilinochchi')).toHaveText('Kilinochchi1')

  await shop.change(order(8, 'CONFIRMED', 'Kilinochchi', 'Vanni Fresh'))
  await expect(says(page)).toHaveText('ORD-8 confirmed, Kilinochchi')
  await expect(count(page, 'Confirmed')).toHaveText('Confirmed 2')

  await shop.change(order(1, 'DELIVERED', 'Jaffna'))
  await expect(says(page)).toHaveText('ORD-1 delivered, Jaffna')
  await expect(count(page, 'Delivered')).toHaveText('Delivered 1,285')
  await expect(district(page, 'Jaffna')).toHaveText('Jaffna1')

  // Several at once
  await shop.change(order(6, 'FAILED', 'Ampara'))
  await shop.change(order(7, 'CANCELLED', 'Vavuniya'))
  await shop.change(order(9, 'PENDING', 'Jaffna'))
  await shop.change(order(8, 'PROCESSING', 'Kilinochchi'))
  await expect(count(page, 'Failed')).toHaveText('Failed 2')
  await expect(count(page, 'Processing')).toHaveText('Processing 2')
  await expect(district(page, 'Jaffna')).toHaveText('Jaffna2')
  await expect(district(page, 'Vavuniya')).toHaveCount(0)
  await settled(page)

  // What was missed while the connection was down shows once it is back
  shop.quietly(order(10, 'PENDING', 'Mullaitivu'))
  shop.drop()
  await expect(district(page, 'Mullaitivu')).toHaveText('Mullaitivu1', { timeout: 20_000 })
})

test('a count filters the list and the island, and a cell opens its order', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await serve(page, [order(2, 'PENDING', 'Jaffna'), order(3, 'CONFIRMED', 'Trincomalee')])
  await page.goto('/orders')
  await expect(district(page, 'Trincomalee')).toBeVisible({ timeout: 15_000 })
  await expect(island(page)).not.toHaveAttribute('data-moving', /./)

  await count(page, 'Pending').click()
  await expect(page).toHaveURL(/status=PENDING/)
  await expect(count(page, 'Pending')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('view-order-button')).toHaveCount(1)
  await expect(district(page, 'Trincomalee')).toHaveCount(0)

  const name = (await district(page, 'Jaffna').boundingBox())!
  await page.mouse.move(name.x + name.width / 2, name.y + name.height + 6)
  await expect(island(page).locator('.tip')).toHaveText('ORD-2 · Nimal Stores · Pending')
  await page.mouse.down()
  await page.mouse.up()
  await expect(page).toHaveURL(/\/orders\/00000000-0000-4000-8000-000000000002/)
})

test('ten orders and the page buttons fit on a laptop screen', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const districts = ['Jaffna', 'Kilinochchi', 'Mannar', 'Mullaitivu', 'Vavuniya', 'Trincomalee', 'Batticaloa', 'Ampara']
  const statuses = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'FAILED', 'PENDING', 'SHIPPED']
  await serve(page, [
    ...Array.from({ length: 320 }, (_, i) => order(i + 1, statuses[i % 7], districts[i % 8], 'Perera and Sons Grocery and General Stores, Main Street')),
    order(400, 'PENDING', null), order(401, 'PENDING', 'Colombo'),
  ])
  await page.goto('/orders')
  for (const name of districts) await expect(district(page, name)).toHaveText(`${name}40`, { timeout: 15_000 })
  await expect(island(page)).toContainText('1 without a district')
  for (const width of [1512, 1280]) {
    await page.setViewportSize({ width, height: 780 })
    await expect(page.getByTestId('view-order-button')).toHaveCount(10)
    await expect(page.getByTestId('view-order-button').last()).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('button', { name: 'Next' })).toBeInViewport({ ratio: 1 })
    await expect(island(page)).toBeInViewport({ ratio: 1 })
    expect(await page.locator('[data-slot="table-container"], main table').first().evaluate(e => { const box = e.closest('.overflow-x-auto')!; return box.scrollWidth - box.clientWidth })).toBeLessThanOrEqual(0)
  }
})

test('with nothing open a bee looks around, and a failure never reads as empty', async ({ page }) => {
  await serve(page, [])
  await page.goto('/orders')
  await expect(island(page)).toHaveAttribute('data-moving', 'bee', { timeout: 15_000 })
  await expect(count(page, 'Pending')).toHaveText('Pending 0')

  await page.route('**/api/reports/orders/summary*', route => route.fulfill({ status: 500, json: { success: false, message: 'down' } }))
  await page.reload()
  await expect(island(page)).toContainText('Couldn’t load the open orders')
  await expect(count(page, 'Pending')).toHaveCount(0)
})

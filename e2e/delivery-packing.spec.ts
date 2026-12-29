import { expect, type Page } from '@playwright/test'
import { test } from './fixtures/test'

test.use({ storageState: 'e2e/.auth/admin.json', viewport: { width: 1280, height: 780 } })

const delivery = (n: number, status = 'PENDING') => ({
  orderId: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, orderNumber: `ORD-${n}`, customerName: 'Nila Mini Mart', district: 'Jaffna', status,
})
type Delivery = ReturnType<typeof delivery>

/** Answers with these deliveries, and says over the live connection when one changes. */
async function serve(page: Page, first: Delivery[]) {
  let deliveries = first
  let broken = false
  let send = (_: string) => {}
  const subscriptions: string[] = []
  await page.route('**/api/deliveries?*', route => broken
    ? route.fulfill({ status: 500, json: { success: false, message: 'Broken' } })
    : route.fulfill({ json: { success: true, data: { content: deliveries, totalElements: deliveries.length, totalPages: 1, number: 0, size: 200, last: true } } }))
  await page.routeWebSocket(/\/ws\/.+\/websocket/, ws => {
    const server = ws.connectToServer()
    subscriptions.length = 0
    ws.onMessage(message => {
      const frames = String(message).startsWith('[') ? JSON.parse(String(message)) as string[] : []
      const frame = frames.find(f => f.startsWith('SUBSCRIBE') && f.includes('destination:/topic/deliveries'))
      if (frame) subscriptions.push(/\nid:(.+)/.exec(frame)![1])
      server.send(message)
    })
    server.onMessage(message => ws.send(message))
    send = text => ws.send(text)
  })
  return {
    fail(value: boolean) { broken = value },
    async change(...next: Delivery[]) {
      await expect.poll(() => subscriptions.length).toBeGreaterThan(0)
      for (const d of next) {
        deliveries = [...deliveries.filter(o => o.orderId !== d.orderId), d]
        const body = JSON.stringify({ orderId: d.orderId, orderNumber: d.orderNumber, previousStatus: null, newStatus: d.status })
        for (const id of subscriptions) send(`a${JSON.stringify([`MESSAGE\nsubscription:${id}\nmessage-id:test\ndestination:/topic/deliveries\n\n${body}\0`])}`)
      }
    },
  }
}

const table = (page: Page) => page.getByTestId('packing-table')
const packed = (page: Page) => table(page).locator('[data-part="packed"]:visible')
const settled = (page: Page) => expect(table(page)).not.toHaveAttribute('data-moving', /./, { timeout: 15_000 })

test('Mr. Buzz tapes a package when the app opens, and only then', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await serve(page, [delivery(1), delivery(2), delivery(3, 'IN_TRANSIT')])
  await page.goto('/delivery')
  await expect(table(page)).toHaveAttribute('data-moving', 'pack', { timeout: 15_000 })
  await expect(packed(page)).toHaveCount(1)
  // A new width stops nothing
  await page.setViewportSize({ width: 1512, height: 780 })
  await expect(table(page)).toHaveAttribute('data-face', 'happy')
  await settled(page)
  await expect(packed(page)).toHaveCount(2)
  await expect(table(page)).toHaveAttribute('data-face', 'calm')

  // Coming back just shows it
  await page.evaluate(() => { history.pushState({}, '', '/trips'); dispatchEvent(new PopStateEvent('popstate')) })
  await expect(table(page)).toHaveCount(0)
  await page.goBack()
  await expect(packed(page)).toHaveCount(2)
  await expect(table(page)).not.toHaveAttribute('data-moving', /./)
  expect(errors).toEqual([])
})

test('he tapes one for a new delivery, and a trip takes them away', async ({ page }) => {
  const shop = await serve(page, [delivery(1)])
  await page.goto('/delivery')
  await expect(packed(page)).toHaveCount(1, { timeout: 15_000 })
  await settled(page)

  await shop.change(delivery(2))
  await expect(table(page)).toHaveAttribute('data-moving', 'pack')
  // More of them while he is busy
  await shop.change(delivery(3), delivery(4), delivery(5))
  await settled(page)
  await expect(packed(page)).toHaveCount(3)

  // Leaving, or moving on, is nothing to tape
  await shop.change(...[1, 2, 3, 4].map(n => delivery(n, 'ASSIGNED')))
  await expect(packed(page)).toHaveCount(1)
  await expect(table(page)).not.toHaveAttribute('data-moving', /./)
})

test('without deliveries he sleeps until one comes', async ({ page }) => {
  const shop = await serve(page, [])
  await page.goto('/delivery')
  await expect(table(page)).toHaveAttribute('data-face', 'sleepy', { timeout: 15_000 })
  await expect(table(page)).toContainText('No deliveries right now')
  await expect(packed(page)).toHaveCount(0)

  await shop.change(delivery(1))
  await expect(table(page)).not.toHaveAttribute('data-face', 'sleepy')
  await expect(table(page)).not.toContainText('No deliveries right now')
  await settled(page)
  await expect(packed(page)).toHaveCount(1)
})

test('a failed load never looks like an empty day', async ({ page }) => {
  const shop = await serve(page, [delivery(1)])
  shop.fail(true)
  await page.goto('/delivery')
  const alert = page.getByRole('main').getByRole('alert').filter({ hasText: 'load deliveries' })
  await expect(alert).toBeVisible({ timeout: 15_000 })
  await expect(table(page)).toHaveCount(0)
  shop.fail(false)
  await alert.getByRole('button', { name: 'Try again' }).click()
  await expect(packed(page)).toHaveCount(1)
})

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })

  test('nothing moves', async ({ page }) => {
    const shop = await serve(page, [delivery(1)])
    await page.goto('/delivery')
    await expect(packed(page)).toHaveCount(1, { timeout: 15_000 })
    await expect(table(page)).not.toHaveAttribute('data-moving', /./)
    await shop.change(delivery(2))
    await expect(packed(page)).toHaveCount(2)
    await expect(table(page)).not.toHaveAttribute('data-moving', /./)
  })
})

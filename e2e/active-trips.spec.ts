import { expect, type Page } from '@playwright/test'
import { test } from './fixtures/test'

test.use({ storageState: 'e2e/.auth/admin.json' })

const trip = (name: string, delivered: number, failed: number, open: number) => ({
  id: name.toLowerCase().replaceAll(' ', '-'), name, driverId: `driver-of-${name}`, driverName: 'Ravi',
  orderCount: delivered + failed + open, deliveredOrderCount: delivered, failedOrderCount: failed, openOrderCount: open,
})
type Trip = ReturnType<typeof trip>

/** Answers with these trips, and gives a way to send new ones over the live connection or to cut it. */
async function serve(page: Page, trips: Trip[]) {
  let current = trips
  let blocked = false
  let send = (_: string) => {}
  let drop = () => {}
  let subscription = ''
  await page.route('**/api/trips?status=IN_PROGRESS', route => route.fulfill({ json: { success: true, data: current } }))
  await page.routeWebSocket(/\/ws\/.+\/websocket/, ws => {
    if (blocked) { ws.close(); return }
    const server = ws.connectToServer()
    ws.onMessage(message => {
      const frames = String(message).startsWith('[') ? JSON.parse(String(message)) as string[] : []
      const frame = frames.find(f => f.startsWith('SUBSCRIBE') && f.includes('destination:/topic/active-trips'))
      if (frame) subscription = /\nid:(.+)/.exec(frame)![1]
      server.send(message)
    })
    server.onMessage(message => ws.send(message))
    send = text => ws.send(text)
    drop = () => ws.close()
  })
  return {
    async push(next: Trip[]) {
      current = next
      await expect.poll(() => subscription).not.toBe('')
      const body = JSON.stringify({ activeTrips: next, activeTripsCount: next.length })
      send(`a${JSON.stringify([`MESSAGE\nsubscription:${subscription}\nmessage-id:test\ndestination:/topic/active-trips\n\n${body}\0`])}`)
    },
    set(next: Trip[]) { current = next },
    cut() { blocked = true; drop() },
    restore() { blocked = false },
  }
}

const card = (page: Page) => page.getByRole('region', { name: 'Active trips' })
const road = (page: Page) => page.getByTestId('trip-road')
const row = (page: Page, name: string) => card(page).getByRole('button', { name: new RegExp(`^${name}`) })
const signs = (page: Page, kind: 'ok' | 'bad') => road(page).locator(`.art:not(.ghost) .sign.${kind}`)
const settled = (page: Page) => expect(road(page)).not.toHaveAttribute('data-moving', /./, { timeout: 15_000 })

test('each trip says what is left and keeps its failures in view', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await serve(page, [trip('Just left', 0, 0, 4), trip('Halfway', 1, 1, 2), trip('Finished', 3, 1, 0), trip('Delivered', 2, 0, 0), trip('Empty', 0, 0, 0)])
  await page.goto('/')
  await expect(row(page, 'Just left')).toHaveText('Just left4 left')
  await expect(row(page, 'Halfway')).toHaveText('Halfway1 failed · 2 left')
  await expect(row(page, 'Finished')).toHaveText('Finished1 failed · Finished')
  await expect(card(page).getByRole('link', { name: 'Track Just left on the map' })).toHaveAttribute('href', '/tracking?driver=driver-of-Just left')
  await expect(card(page).getByRole('link', { name: 'Open trip Halfway' })).toHaveAttribute('href', '/trips/halfway')

  const next = card(page).getByRole('button', { name: 'Next trips' })
  await next.click()
  await expect(row(page, 'Delivered')).toHaveText('DeliveredAll delivered')
  await expect(row(page, 'Empty')).toHaveText('EmptyNo orders')
  await expect(next).toHaveAttribute('aria-disabled', 'true')
  await expect(next).toBeFocused()

  await row(page, 'Empty').click()
  await expect(road(page)).toHaveAccessibleName('Empty: 0 of 0 delivered, 0 failed')
})

test('the trip so far plays when the app opens, and not on coming back to the dashboard', async ({ page }) => {
  await serve(page, [trip('Jaffna', 2, 1, 2)])
  await page.goto('/')
  await expect(road(page)).toHaveAttribute('data-moving', 'replay')
  // A new width, as when a scrollbar appears, must not end it
  await page.setViewportSize({ width: 1265, height: 720 })
  await page.waitForTimeout(300)
  await expect(road(page)).toHaveAttribute('data-moving', 'replay')
  await settled(page)
  await expect(signs(page, 'ok')).toHaveCount(2)
  await expect(signs(page, 'bad')).toHaveCount(1)

  await card(page).getByRole('link', { name: 'View all trips' }).click()
  await expect(page).toHaveURL(/\/trips$/)
  await page.goBack()
  await expect(signs(page, 'ok')).toHaveCount(2)
  await expect(road(page)).not.toHaveAttribute('data-moving', /./)
})

test('the truck follows live deliveries, failures and new trips', async ({ page }) => {
  const feed = await serve(page, [trip('Jaffna', 0, 0, 3), trip('Mannar', 0, 0, 2)])
  await page.goto('/')
  await expect(row(page, 'Jaffna')).toHaveText('Jaffna3 left')
  await settled(page)

  await feed.push([trip('Jaffna', 1, 0, 2), trip('Mannar', 0, 0, 2)])
  await expect(road(page)).toHaveAttribute('data-moving', 'stop')
  await settled(page)
  await expect(signs(page, 'ok')).toHaveCount(1)

  await feed.push([trip('Jaffna', 1, 1, 1), trip('Mannar', 0, 0, 2)])
  await settled(page)
  await expect(road(page).locator('[data-sign="1"]')).toHaveClass(/bad/)

  // Another trip moves, so the scene goes there
  await feed.push([trip('Jaffna', 1, 1, 1), trip('Mannar', 1, 0, 1)])
  await expect(row(page, 'Mannar')).toHaveAttribute('aria-pressed', 'true')
  await settled(page)
  await expect(road(page).locator('.ghost')).toHaveCount(0)

  // Unless somebody has just picked a trip
  await row(page, 'Jaffna').click()
  await feed.push([trip('Jaffna', 1, 1, 1), trip('Mannar', 2, 0, 0)])
  await expect(row(page, 'Mannar')).toHaveText('MannarAll delivered')
  await expect(row(page, 'Jaffna')).toHaveAttribute('aria-pressed', 'true')

  // The last trips are confirmed, then a new one leaves the warehouse
  await feed.push([])
  await expect(card(page)).toContainText('No active trips')
  await expect(road(page)).toHaveAttribute('data-moving', 'nap')
  await feed.push([trip('Vavuniya', 0, 0, 30)])
  await expect(road(page)).toHaveAttribute('data-moving', 'start')
  await settled(page)
  await expect(road(page).locator('.sign')).toHaveCount(30)
})

test('with reduced motion nothing plays', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const feed = await serve(page, [trip('Jaffna', 8, 0, 2)])
  await page.goto('/')
  await expect(signs(page, 'ok')).toHaveCount(8)
  await expect(road(page)).not.toHaveAttribute('data-moving', /./)
  await feed.push([trip('Jaffna', 9, 0, 1)])
  await expect(signs(page, 'ok')).toHaveCount(9)
  await expect(road(page)).not.toHaveAttribute('data-moving', /./)
})

test('trips load again after the connection drops', async ({ page }) => {
  const feed = await serve(page, [trip('Before', 0, 0, 1)])
  await page.goto('/')
  await expect(row(page, 'Before')).toBeVisible()
  const connecting = card(page).getByText('Connecting…')
  await expect(connecting).toHaveCount(0)

  feed.cut()
  await expect(connecting).toBeVisible()
  feed.set([trip('After', 0, 0, 1)])
  feed.restore()
  await expect(connecting).toHaveCount(0, { timeout: 20_000 })
  await expect(row(page, 'After')).toBeVisible()
})

test('trips that fail to load are not shown as none', async ({ page }) => {
  await page.route('**/api/trips?status=IN_PROGRESS', route => route.fulfill({ status: 500, json: { success: false, message: 'down' } }))
  await page.routeWebSocket(/\/ws\/.+\/websocket/, ws => ws.close())
  await page.goto('/')
  await expect(card(page)).toContainText('Couldn’t load trips')
  await expect(card(page)).not.toContainText('No active trips')
})

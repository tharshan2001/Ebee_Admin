import { expect, type Page } from '@playwright/test'
import { test } from './fixtures/test'
import { stockOf } from './fixtures/api'
import { PASSWORD, setPassword } from './fixtures/accounts'
import { addToTrip, getOrder, seedShippedOrder, seedTrip } from './fixtures/orders'
import { startTrip } from './fixtures/api'
import { DeliveryPage } from './pages/DeliveryPage'
import { LoginPage } from './pages/LoginPage'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

const card = (page: Page, orderNumber: string) => page.getByTestId(`delivery-card-${orderNumber}`)

async function markFailed(page: Page, orderNumber: string, reason: string) {
  const board = new DeliveryPage(page)
  await board.openDeliveryCard(orderNumber)
  await page.getByTestId('mark-failed-button').click()
  await expect(page.getByTestId('confirm-delivery-action')).toBeDisabled()
  await page.getByRole('textbox', { name: 'Reason' }).fill(reason)
  await page.getByTestId('confirm-delivery-action').click()
  await expectToast(page, `${orderNumber} → Failed`)
}

test('a failed delivery needs a reason and can be retried', async ({ page, request }) => {
  const order = await seedShippedOrder(request)
  const board = new DeliveryPage(page)
  await board.goto()

  await markFailed(page, order.orderNumber, 'Nobody at home')
  await expect(board.column('Failed').getByTestId(`delivery-card-${order.orderNumber}`)).toBeVisible()

  await board.openDeliveryCard(order.orderNumber)
  await expect(page.getByRole('dialog')).toContainText('Nobody at home')
  await board.move('retry-delivery-button')
  await expect(board.column('Waiting').getByTestId(`delivery-card-${order.orderNumber}`)).toBeVisible()
})

test('failing for good cancels the order and returns the stock', async ({ page, request }) => {
  const order = await seedShippedOrder(request, { quantity: 4 })
  const board = new DeliveryPage(page)
  await board.goto()

  await markFailed(page, order.orderNumber, 'Refused at the door')
  await board.openDeliveryCard(order.orderNumber)
  await board.move('fail-permanently-button')
  await expect.poll(async () => (await getOrder(request, order.id)).status).toBe('CANCELLED')
  expect(await stockOf(request, order.product.id)).toBe(100)
})

test('failing a paid order for good asks what to do with the money', async ({ page, request }) => {
  const order = await seedShippedOrder(request, { paymentMethod: 'CASH' })
  const board = new DeliveryPage(page)
  await board.goto()

  await markFailed(page, order.orderNumber, 'Moved away')
  await board.openDeliveryCard(order.orderNumber)
  await page.getByTestId('fail-permanently-button').click()
  await expect(page.getByRole('dialog')).toContainText('LKR 2,000.00')
  await page.getByTestId('refund-credit-advance').click()
  await expectToast(page, `${order.orderNumber} → Failed for good`)

  await page.goto(`/customers/${order.customer.id}`)
  await expect(page.getByRole('main')).toContainText('2,000.00')
})

test('the board can be searched', async ({ page, request }) => {
  const wanted = await seedShippedOrder(request)
  const other = await seedShippedOrder(request)
  await new DeliveryPage(page).goto()

  await page.getByRole('textbox', { name: 'Search orders, customers' }).fill(wanted.customer.firstName)
  await expect(card(page, wanted.orderNumber)).toBeVisible()
  await expect(card(page, other.orderNumber)).toHaveCount(0)
  await page.getByRole('button', { name: 'Clear search' }).click()
  await expect(card(page, other.orderNumber)).toBeVisible()
})

test.describe('as the driver', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('only their own deliveries show, and they cannot mark one delivered', async ({ page, request }) => {
    const mine = await seedShippedOrder(request)
    const notMine = await seedShippedOrder(request)
    const { trip, driver } = await seedTrip(request)
    await addToTrip(request, trip.id, mine.id)
    await startTrip(request, trip.id)
    await setPassword(request, driver.email)
    const login = new LoginPage(page)
    await login.login(driver.email, PASSWORD)
    await login.skipTour()

    const board = new DeliveryPage(page)
    await board.goto()
    await expect(card(page, mine.orderNumber)).toBeVisible()
    await expect(card(page, notMine.orderNumber)).toHaveCount(0)

    for (const step of ['mark-picked-up-button', 'mark-in-transit-button']) {
      await board.openDeliveryCard(mine.orderNumber)
      await board.move(step)
    }
    await board.openDeliveryCard(mine.orderNumber)
    await expect(page.getByTestId('mark-failed-button')).toBeVisible()
    await expect(page.getByTestId('mark-delivered-button')).toHaveCount(0)
  })
})

import { expect, type Page } from '@playwright/test'
import { test } from './fixtures/test'
import { apiGet, startTrip } from './fixtures/api'
import { addToTrip, seedDriver, seedShippedOrder, seedTrip } from './fixtures/orders'
import { tag } from './fixtures/seed'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

const summary = (page: Page) => page.getByTestId('trip-summary')
const confirm = (page: Page, action: string) => page.getByRole('dialog').getByRole('button', { name: action, exact: true }).click()

test('a trip can be created, edited and deleted while empty', async ({ page, request }) => {
  const driver = await seedDriver(request)
  const name = `Morning ${tag()}`

  await page.goto('/trips')
  await page.getByRole('button', { name: 'Plan a trip' }).click()
  await expect(page).toHaveURL(/\/trips\/new$/)
  await page.getByRole('button', { name: 'Create trip', exact: true }).click()
  // No driver picked: the page says so and stays put
  await expect(page.getByRole('alert').first()).toContainText('Pick a driver')
  await expect(page).toHaveURL(/\/trips\/new$/)
  await page.getByRole('textbox', { name: 'Search drivers' }).fill(driver.name)
  await page.getByRole('option', { name: new RegExp(driver.name) }).click()
  await page.getByLabel('Trip name').fill(name)
  await page.getByRole('button', { name: 'Create trip', exact: true }).click()
  await expectToast(page, 'Trip created')
  await expect(page).toHaveURL(/\/trips\/[0-9a-f-]{36}$/)

  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByLabel('Trip name').fill(`${name} renamed`)
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expectToast(page, 'Trip updated')

  await page.goto('/trips')
  await page.getByRole('textbox', { name: /search by trip or driver/i }).fill(name)
  await page.getByRole('link', { name: `${name} renamed` }).click()
  await page.getByRole('button', { name: 'Delete trip' }).click()
  await confirm(page, 'Delete trip')
  await expectToast(page, 'Trip deleted')
  await expect(page).toHaveURL(/\/trips$/)
})

test('orders are assigned and the trip is started', async ({ page, request }) => {
  const order = await seedShippedOrder(request, { quantity: 3 })
  const { trip } = await seedTrip(request)

  await page.goto(`/trips/${trip.id}`)
  await page.getByRole('button', { name: 'Assign orders' }).click()
  await page.getByRole('textbox', { name: 'Search orders' }).fill(order.orderNumber)
  await page.getByRole('checkbox', { name: `Select order ${order.orderNumber}` }).click()
  await page.getByRole('button', { name: /^Assign/ }).last().click()
  await expectToast(page, '1 order assigned to trip')
  await expect(summary(page)).toContainText('3,000.00')

  await page.getByRole('button', { name: 'Start trip' }).click()
  await confirm(page, 'Start trip')
  await expectToast(page, 'Trip started')
  // A parcel still out keeps the trip open
  await expect(page.getByText('1 order still out')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Confirm trip' })).toBeDisabled()
  expect((await apiGet(request, `/trips/${trip.id}`)).status).toBe('IN_PROGRESS')
})

test('a delivered trip is confirmed and closed from the list', async ({ page, request }) => {
  const order = await seedShippedOrder(request)
  const { trip } = await seedTrip(request)
  await addToTrip(request, trip.id, order.id)
  await startTrip(request, trip.id)

  await page.goto('/delivery')
  for (const step of ['mark-picked-up-button', 'mark-in-transit-button', 'mark-delivered-button']) {
    await page.getByTestId(`delivery-card-${order.orderNumber}`).click()
    await page.getByTestId(step).click()
    await page.getByTestId('confirm-delivery-action').click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }

  await page.goto(`/trips?search=${encodeURIComponent(trip.name)}`)
  await expect(page.getByRole('row').filter({ hasText: trip.name })).toContainText('Every stop finished')
  await page.getByRole('button', { name: `Confirm trip: ${trip.name}` }).click()
  await expect(page.getByRole('dialog')).toContainText('1 order delivered')
  await confirm(page, 'Confirm trip')
  await expectToast(page, 'Trip confirmed')
  expect((await apiGet(request, `/trips/${trip.id}`)).status).toBe('ADMIN_COMPLETED')

  await page.getByRole('button', { name: `Enter end meter: ${trip.name}` }).click()
  await confirm(page, 'Close trip')
  await expect(page.getByRole('dialog').getByRole('alert')).toHaveText('Enter the end meter reading.')
  await page.getByLabel('End meter (km)').fill('1200')
  await confirm(page, 'Close trip')
  await expectToast(page, 'Trip closed')
  await expect(page.getByText('No matching trips')).toBeVisible()
  await page.getByRole('tab', { name: /^Done/ }).click()
  await expect(page.getByRole('link', { name: trip.name })).toBeVisible()
})

test('an order can be taken off a planned trip', async ({ page, request }) => {
  const order = await seedShippedOrder(request)
  const { trip } = await seedTrip(request)
  await addToTrip(request, trip.id, order.id)

  await page.goto(`/trips/${trip.id}`)
  await page.getByRole('button', { name: `Remove ${order.orderNumber} from trip` }).click()
  await expectToast(page, 'Order removed')
  expect((await apiGet(request, `/trips/${trip.id}`)).orderCount).toBe(0)
})

test('cancelling a trip frees its orders', async ({ page, request }) => {
  const order = await seedShippedOrder(request)
  const { trip } = await seedTrip(request)
  await addToTrip(request, trip.id, order.id)

  await page.goto(`/trips/${trip.id}`)
  await page.getByRole('button', { name: 'Cancel trip' }).click()
  await confirm(page, 'Cancel trip')
  await expectToast(page, 'Trip cancelled')

  const delivery = await apiGet(request, `/deliveries/${order.id}`)
  expect(delivery.tripId ?? null).toBeNull()
  expect(delivery.status).toBe('PENDING')
})

test('an expense can be added to a running trip', async ({ page, request }) => {
  const { trip } = await seedTrip(request)
  await startTrip(request, trip.id)

  await page.goto(`/trips/${trip.id}`)
  await page.getByRole('button', { name: 'Add expense' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByPlaceholder('0.00').fill('1250')
  await dialog.getByPlaceholder('e.g. Fuel for delivery run').fill('Fuel for the run')
  await dialog.getByRole('button', { name: 'Add Expense' }).click()
  await expectToast(page, 'Expense added')
  await expect(page.getByRole('listitem').filter({ hasText: 'Fuel for the run' })).toContainText('1,250.00')
})

import { expect, type Page } from '@playwright/test'
import { test } from './fixtures/test'
import { apiPost, seedCustomer, startTrip, stockOf } from './fixtures/api'
import { addToTrip, apiCancel, deliver, getOrder, phone, seedOrder, seedShippedOrder, seedTrip, setStatus, patch } from './fixtures/orders'
import { product, tag } from './fixtures/seed'
import { OrdersPage } from './pages/OrdersPage'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

const actions = (page: Page) => page.getByRole('complementary', { name: 'Order actions' })
const confirmDialog = (page: Page) => page.getByRole('alertdialog')
const scene = (page: Page, says: string) => page.getByRole('img', { name: says })
const money = (page: Page) => page.getByTestId('order-payment-summary')

test('an order is confirmed, packed and sent from its page', async ({ page, request }) => {
  const order = await seedOrder(request)
  await page.goto(`/orders/${order.id}`)

  await expect(scene(page, 'The ordered items, not checked yet')).toBeVisible()
  // A double click asks the question without answering it
  await actions(page).getByRole('button', { name: 'Confirm order' }).dblclick()
  await actions(page).getByRole('button', { name: 'Not yet' }).click()
  expect((await getOrder(request, order.id)).status).toBe('PENDING')

  for (const [button, answer, status, says] of [
    ['Confirm order', 'Yes, confirm', 'confirmed', 'The items are checked'],
    ['Start processing', 'Yes, start', 'processing', 'The items are packed in a carton'],
    ['Mark shipped', 'Yes, ship it', 'shipped', 'The carton is waiting for a truck'],
  ]) {
    await actions(page).getByRole('button', { name: button }).click()
    await actions(page).getByRole('button', { name: answer }).click()
    await expect(scene(page, says)).toBeVisible()
    await expectToast(page, `${order.orderNumber} is now ${status}`)
    expect((await getOrder(request, order.id)).status).toBe(status.toUpperCase())
  }
})

test('a step asked for while the last one is still being saved is not lost', async ({ page, request }) => {
  const order = await seedOrder(request)
  const row = page.getByRole('row', { name: new RegExp(order.customer.phone) })
  // The live feed shows the new status before the slow answer to the click is back.
  await page.route('**/api/orders/*/status**', async route => {
    const response = await route.fetch()
    await new Promise(done => setTimeout(done, 2500))
    await route.fulfill({ response })
  })
  await page.goto('/orders')
  await row.getByTestId('row-confirm-button').click()
  await page.getByTestId('order-confirm-status').click()
  await row.getByTestId('row-process-button').click({ timeout: 2000 })
  await expect(confirmDialog(page)).toContainText('Processing')
  await expect(page.getByTestId('order-confirm-status')).toBeEnabled()
  await page.getByTestId('order-confirm-status').click()
  await expect(row.getByTestId('row-ship-button')).toBeVisible()
})

test('a failed delivery says why, shows the driver, and can be retried', async ({ page, request }) => {
  const order = await seedShippedOrder(request)
  const { trip, driver } = await seedTrip(request)
  await addToTrip(request, trip.id, order.id)
  await page.goto(`/orders/${order.id}`)
  // On a planned trip it has a driver, but the truck has not left
  await expect(actions(page)).toContainText('trip has not started yet')
  await expect(page.getByRole('link', { name: 'Track live' })).toHaveCount(0)

  await startTrip(request, trip.id)
  await expect(actions(page)).toContainText('On the way')
  await expect(scene(page, 'The truck is on its way to the customer')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Track live' })).toHaveAttribute('href', `/tracking?driver=${driver.id}`)
  const driverLine = page.getByRole('article').getByText('licence')
  await expect(driverLine).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  await expect(driverLine).toBeHidden()
  await page.emulateMedia({ media: 'screen' })

  await patch(request, `/deliveries/${order.id}/status`, { status: 'FAILED', reason: 'Nobody at home' })
  await expect(actions(page)).toContainText('Delivery failed')
  await expect(actions(page)).toContainText('Nobody at home')
  await expect(actions(page).getByRole('link', { name: `Call ${driver.name}` })).toBeVisible()

  await actions(page).getByRole('button', { name: 'Retry delivery' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Retry', exact: true }).click()
  await expect(actions(page)).toContainText('No driver has it yet')
  expect((await getOrder(request, order.id)).deliveryStatus).toBe('PENDING')
})

test('a discount is not counted as money paid', async ({ page, request }) => {
  const order = await seedOrder(request)
  await apiPost(request, `/orders/${order.id}/discount`, { amount: 500, reason: 'Regular customer' })
  await page.goto(`/orders/${order.id}`)
  await expect(money(page).getByTestId('amount-paid')).toContainText('LKR 0.00')
  await expect(money(page).getByTestId('amount-discount')).toContainText('LKR 500.00')
  await expect(money(page).getByTestId('amount-owed')).toHaveText('LKR 1,500.00')
  await expect(money(page).getByTestId('payment-status')).toHaveText('Unpaid')
  await expect(page.getByRole('article')).toContainText('Bill discount− LKR 500.00')

  await page.goto('/orders')
  const row = page.getByRole('row').filter({ has: page.getByRole('button', { name: `View order ${order.orderNumber}` }) })
  await expect(row.getByText('Unpaid', { exact: true })).toBeVisible()
  await expect(row).toContainText('LKR 1,500.00 due')
})

test('a discount is undone from the order', async ({ page, request }) => {
  const order = await seedOrder(request)
  for (const [amount, reason] of [[300, 'Late delivery'], [200, 'Regular customer']]) {
    await apiPost(request, `/orders/${order.id}/discount`, { amount, reason })
  }
  await page.goto(`/orders/${order.id}`)
  await expect(money(page).getByTestId('discount-reason')).toHaveCount(2)
  await money(page).getByRole('button', { name: 'Undo discount: Late delivery' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Customer will oweLKR 1,800.00')
  await dialog.getByLabel('Reason').fill('Given twice')
  await dialog.getByRole('button', { name: 'Undo discount' }).click()
  await expectToast(page, 'Discount undone. The customer owes LKR 1,800.00')
  await expect(money(page).getByTestId('amount-discount')).toContainText('LKR 200.00')
  await expect(money(page).getByTestId('discount-reason')).toHaveCount(1)
  await expect(money(page).getByTestId('discount-reason')).toHaveText(/Regular customer/)
})

test('a return gives back only the money paid', async ({ page, request }) => {
  const order = await seedOrder(request, { quantity: 4 })
  await apiPost(request, `/orders/${order.id}/discount`, { amount: 1000, reason: 'Regular customer' })
  await apiPost(request, `/orders/${order.id}/payment`, { amount: 3000, paymentMethod: 'CASH' })
  await deliver(request, order.id)
  await page.goto(`/orders/${order.id}`)
  await actions(page).getByRole('button', { name: 'Return items' }).click()
  const dialog = confirmDialog(page)
  const sum = dialog.getByTestId('return-money')
  await expect(sum).toContainText('Give back to customerLKR 3,000.00')
  await dialog.getByLabel('Qty:').fill('1')
  await expect(sum).toContainText('Goods coming backLKR 1,000.00')
  await expect(sum).toContainText('Their share of the discount− LKR 250.00')
  await expect(sum).toContainText('Give back to customerLKR 750.00')
  await dialog.getByRole('button', { name: 'Return 1 item' }).click()
  await expectToast(page, `${order.orderNumber} returned`)

  const after = await getOrder(request, order.id)
  expect(after).toMatchObject({ totalAmount: 3000, billDiscount: 750, paidAmount: 3000, outstandingBalance: 0 })
  await expect(money(page).getByTestId('amount-paid')).toContainText('LKR 2,250.00')
})

test('cancelling an order with only a discount asks about no refund', async ({ page, request }) => {
  const order = await seedOrder(request)
  await apiPost(request, `/orders/${order.id}/discount`, { amount: 500, reason: 'Regular customer' })
  await page.goto(`/orders/${order.id}`)
  await actions(page).getByRole('button', { name: 'Cancel order' }).click()
  await expect(confirmDialog(page).getByLabel('Refund Method')).toHaveCount(0)
  await confirmDialog(page).getByRole('button', { name: 'Cancel Order' }).click()
  await expectToast(page, `${order.orderNumber} cancelled`)
  expect((await getOrder(request, order.id)).billDiscount).toBe(0)
})

test('a combo is named on the order, its receipt and the return', async ({ page, request }) => {
  const customer = { phone: phone(), firstName: `Buyer ${tag()}` }
  await seedCustomer(request, customer)
  const inside = await product(request, 'In combo')
  const name = `Sale ${tag()}`
  const combo = await apiPost(request, '/admin/combos', { name, items: [{ productId: inside.id, quantity: 1 }] }) as { id: string }
  const order = await apiPost(request, '/orders', {
    customerPhoneNumber: customer.phone, paymentMethod: 'CASH', paidAmount: 1000, items: [{ comboId: combo.id, quantity: 1 }],
  }) as { id: string }
  await deliver(request, order.id)
  // The test stack stores no pictures
  await page.route(`**/api/products/${inside.id}`, async route => {
    const response = await route.fetch()
    const json = await response.json()
    json.data.imageUrls = ['/logo-192x192.png']
    await route.fulfill({ response, json })
  })

  await page.goto(`/orders/${order.id}`)
  const line = page.getByRole('article').getByRole('row').filter({ hasText: name })
  await expect(line).toBeVisible()
  await expect(line.locator('img')).toBeVisible()
  await expect(page.getByTestId('paid-receipt')).toContainText(`1 × ${name}`)
  await actions(page).getByRole('button', { name: 'Return items' }).click()
  await expect(confirmDialog(page).getByRole('checkbox', { name })).toBeVisible()
})

test('cancelling an order puts the stock back', async ({ page, request }) => {
  const order = await seedOrder(request, { quantity: 3 })
  await page.goto(`/orders/${order.id}`)

  await actions(page).getByRole('button', { name: 'Cancel order' }).click()
  await confirmDialog(page).getByRole('button', { name: 'Cancel Order' }).click()
  await expectToast(page, `${order.orderNumber} cancelled`)
  expect((await getOrder(request, order.id)).status).toBe('CANCELLED')
  expect(await stockOf(request, order.product.id)).toBe(100)
  await expect(money(page)).toContainText('Nothing owed')
})

test('a paid order that is cancelled can keep the money as advance', async ({ page, request }) => {
  const order = await seedOrder(request, { paymentMethod: 'CASH' })
  await page.goto(`/orders/${order.id}`)

  await actions(page).getByRole('button', { name: 'Cancel order' }).click()
  await confirmDialog(page).getByLabel('Refund Method').click()
  await page.getByRole('option', { name: 'Credit as Advance' }).click()
  await confirmDialog(page).getByRole('button', { name: 'Cancel Order' }).click()
  await expectToast(page, `${order.orderNumber} cancelled`)

  await page.goto(`/customers/${order.customer.id}`)
  await expect(page.getByRole('main')).toContainText('2,000.00')
})

test('some of a delivered order can be returned', async ({ page, request }) => {
  const order = await seedOrder(request, { quantity: 5, paymentMethod: 'CASH' })
  await deliver(request, order.id)
  await page.goto(`/orders/${order.id}`)

  await actions(page).getByRole('button', { name: 'Return items' }).click()
  const dialog = confirmDialog(page)
  await dialog.getByRole('checkbox', { name: order.product.name }).check()
  await dialog.getByLabel('Qty:').fill('2')
  await dialog.getByLabel('Notes (optional)').fill('Two were damaged')
  await dialog.getByRole('button', { name: /return/i }).last().click()
  await expectToast(page, `${order.orderNumber} returned`)

  expect(await stockOf(request, order.product.id)).toBe(97)
})

test('the payment that settles the bill prints a receipt', async ({ page, request }) => {
  const order = await seedOrder(request)
  await apiPost(request, `/orders/${order.id}/discount`, { amount: 500, reason: 'Regular customer' })
  await page.goto(`/orders/${order.id}`)
  const receipt = page.getByTestId('paid-receipt')
  await expect(receipt).toHaveCount(0)

  await new OrdersPage(page).recordPayment('1500')
  await expect(receipt).toContainText('PaidLKR 1,500.00')
  await expect(receipt).toContainText('Discount− LKR 500.00')
  const [download] = await Promise.all([page.waitForEvent('download'), receipt.getByRole('button', { name: 'Download receipt' }).click()])
  expect(download.suggestedFilename()).toBe(`receipt-${order.orderNumber}.pdf`)
})

test('the invoice and receipt download as PDFs', async ({ page, request }) => {
  const order = await seedOrder(request, { paymentMethod: 'CASH' })
  await setStatus(request, order.id, 'CONFIRMED', 'PROCESSING', 'SHIPPED')
  await page.goto(`/orders/${order.id}`)

  const [invoice] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Invoice' }).click()])
  expect(invoice.suggestedFilename()).toBe(`invoice-${order.orderNumber}.pdf`)

  for (const [item, file] of [['Receipt', 'receipt'], [/label/i, 'label']] as const) {
    await page.getByRole('button', { name: 'More options' }).click()
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: item }).click()])
    expect(download.suggestedFilename()).toBe(`${file}-${order.orderNumber}.pdf`)
  }
})

test('the order list finds an order and filters by status', async ({ page, request }) => {
  const pending = await seedOrder(request)
  const cancelled = await seedOrder(request)
  await apiCancel(request, cancelled.id)
  const row = (number: string) => page.getByRole('row').filter({ has: page.getByRole('button', { name: `View order ${number}` }) })
  const byStatus = page.getByRole('group', { name: 'Filter orders by status' })

  await page.goto('/orders')
  await byStatus.getByRole('button', { name: /^Pending/ }).click()
  await expect(row(pending.orderNumber)).toBeVisible()
  await expect(row(cancelled.orderNumber)).toHaveCount(0)

  const pick = async (from: string, to: string) => {
    await page.getByRole('combobox').filter({ hasText: from }).click()
    await page.getByRole('option', { name: to, exact: true }).click()
  }
  await pick('Pending', 'Cancelled')
  await expect(row(cancelled.orderNumber)).toBeVisible()
  await expect(row(pending.orderNumber)).toHaveCount(0)

  await pick('Cancelled', 'All Statuses')
  // The list reloads, so typing before it is back would be lost
  await expect(row(cancelled.orderNumber)).toBeVisible()
  await page.getByRole('textbox', { name: 'Search orders' }).fill(pending.orderNumber)
  await expect(row(pending.orderNumber)).toBeVisible()
  await expect(row(cancelled.orderNumber)).toHaveCount(0)
})

test('the order search finds an order that is not on the first page', async ({ page, request }) => {
  test.slow()
  const old = await seedOrder(request)
  for (let i = 0; i < 10; i++) await seedOrder(request)
  const row = page.getByRole('button', { name: `View order ${old.orderNumber}` })

  await page.goto('/orders')
  await expect(page.getByRole('button', { name: /^View order/ })).toHaveCount(10)
  await expect(row).toHaveCount(0)

  const search = page.getByRole('textbox', { name: 'Search orders' })
  await search.fill(old.orderNumber)
  await expect(row).toBeVisible()
  await expect(search).toBeFocused()

  // The period filter works with the search, and clearing both brings the full list back
  await page.getByRole('button', { name: 'Filters' }).click()
  await page.getByRole('combobox').filter({ hasText: /all time/i }).click()
  await page.getByRole('option', { name: 'This Month' }).click()
  await expect(row).toBeVisible()
  await page.keyboard.press('Escape')
  await search.fill('no-such-order')
  await expect(page.getByText('No orders match your filter')).toBeVisible()
})

test('the quick order page asks before throwing away an order', async ({ page, request }) => {
  const order = await seedOrder(request)
  await page.goto('/orders/quick')
  await page.getByTestId('direct-order-toggle').click()
  await page.getByLabel('Search products or combos').fill(order.product.name)
  await page.getByRole('option', { name: new RegExp(order.product.name) }).click()

  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Home' }).click()
  await expect(page.getByRole('dialog').or(page.getByRole('alertdialog'))).toBeVisible()
  await expect(page).toHaveURL(/\/orders\/quick/)
})

for (const [decision, outcome] of [['approve', 'approved'], ['reject', 'rejected']] as const) {
  test(`a return request can be ${outcome}`, async ({ page, request }) => {
    const order = await seedOrder(request, { quantity: 3, paymentMethod: 'CASH' })
    await deliver(request, order.id)
    await page.goto(`/orders/${order.id}`)

    await page.getByRole('button', { name: 'More options' }).click()
    await page.getByRole('menuitem', { name: 'Request return exchange' }).click()
    await page.getByLabel('Reason').fill('Wrong colour')
    await page.getByRole('dialog').getByRole('button', { name: /submit|request|send/i }).last().click()
    await expectToast(page, 'Return request sent for review')

    const waiting = actions(page).getByTestId('return-request')
    await expect(waiting).toContainText('Wrong colour')
    await waiting.getByRole('button', { name: decision === 'approve' ? 'Approve return' : 'Reject request' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: new RegExp(`^${decision}`, 'i') }).click()
    await expectToast(page, `Return request ${outcome}`)

    expect(await stockOf(request, order.product.id)).toBe(decision === 'approve' ? 100 : 97)
  })
}

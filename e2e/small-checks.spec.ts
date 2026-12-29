import { expect } from '@playwright/test'
import { test } from './fixtures/test'
import { seedOrder } from './fixtures/orders'
import { apiPost } from './fixtures/api'
import { product, tag } from './fixtures/seed'
import { phone } from './fixtures/orders'

test.use({ storageState: 'e2e/.auth/admin.json' })

const ok = (data: unknown) => ({ json: { success: true, message: 'ok', data } })

test('a list shows the words of its choice before it is opened', async ({ page }) => {
  await page.goto('/orders')
  await page.getByRole('button', { name: 'Filters' }).click()
  await expect(page.getByRole('combobox').filter({ hasText: 'Newest First' })).toBeVisible()
})

test('adjusting stock counts only the place it is taken from', async ({ page, request }) => {
  const item = await product(request, 'Two places', { stock: 100 })
  const place = (id: string, name: string, isDefault: boolean) => ({ id, code: id, name, type: 'SHOP', district: null, address: null, active: true, isDefault })
  const stock = (locationId: string, availableQuantity: number) => ({ id: locationId, productId: item.id, locationId, locationName: locationId, quantity: availableQuantity, reservedQuantity: 0, availableQuantity })
  await page.route('**/api/locations', route => route.fulfill(ok([place('main', 'Jaffna', true), place('second', 'Mannar', false)])))
  await page.route(`**/api/locations/stock/${item.id}`, route => route.fulfill(ok([stock('main', 3), stock('second', 97)])))
  await page.goto(`/products/${item.id}?openStock=1`)
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Available now 3')
  await dialog.getByLabel('Location').selectOption('second')
  await expect(dialog).toContainText('Available now 97')
})

test('stock history uses words', async ({ page, request }) => {
  const item = await product(request, 'Made here', { stock: 5 })
  await page.route(`**/api/inventory/product/${item.id}/history**`, async route => {
    const response = await route.fetch()
    const body = await response.json()
    body.data.content = body.data.content.map((m: object) => ({ ...m, movementType: 'PRODUCTION_IN' }))
    await route.fulfill({ json: body })
  })
  await page.goto(`/products/${item.id}/stock-history`)
  await expect(page.getByRole('cell', { name: 'Made', exact: true }).first()).toBeVisible()
  await expect(page.getByText('PRODUCTION_IN')).toHaveCount(0)
})

test('receiving goods that are already expired warns, and an order being changed says so', async ({ page, request }) => {
  const supplier = await apiPost(request, '/suppliers', { name: `Supplier ${tag()}`, phone: phone(), addressLine1: '12 Mill Road', city: 'Jaffna' }) as { id: string }
  const item = await product(request, 'Old batch', { stock: 0 })
  const order = await apiPost(request, '/purchase-orders', { supplierId: supplier.id, items: [{ productId: item.id, quantity: 10, unitPrice: 500 }] }) as { id: string }
  await page.goto(`/purchase-orders/${order.id}`)
  await page.getByRole('button', { name: 'Receive items' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('spinbutton', { name: `Receive ${item.name}` }).fill('4')
  await dialog.getByLabel('Expiry date').fill('2099-01-31')
  await expect(dialog.getByText('Already expired')).toHaveCount(0)
  await dialog.getByLabel('Expiry date').fill('2020-01-31')
  await expect(dialog.getByText('Already expired')).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancel' }).click()

  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Edit purchase order')
})

test('an advance is not offered for a cancelled order', async ({ page, request }) => {
  const order = await seedOrder(request)
  // The server also lists cancelled orders, with nothing left to pay
  await page.route(`**/api/orders/customer/${order.customer.id}?**`, async route => {
    const response = await route.fetch()
    const body = await response.json()
    await route.fulfill({ json: { ...body, data: [{ ...body.data[0], id: 'cancelled', orderNumber: 'ORD-CANCELLED', status: 'CANCELLED', outstandingBalance: 0 }, ...body.data] } })
  })
  await apiPost(request, `/customers/${order.customer.id}/adjust-advance`, { amount: 500, description: 'Paid ahead' })
  const { firstName } = order.customer
  await page.goto('/customer-money?tab=advances')
  const found = page.waitForResponse(r => r.url().includes(`search=${encodeURIComponent(firstName).replaceAll('%20', '+')}`))
  await page.getByPlaceholder(/search/i).first().fill(firstName)
  await found
  const loaded = page.waitForResponse(r => r.url().includes('/orders') && r.url().includes(order.customer.id))
  await page.getByRole('row').filter({ hasText: firstName }).getByRole('button', { name: 'Use on orders' }).click()
  await loaded
  await expect(page.getByRole('dialog').getByText(order.orderNumber)).toBeVisible()
  await expect(page.getByText('ORD-CANCELLED')).toHaveCount(0)
})

test('what agents owe comes off the amount to pay', async ({ page }) => {
  const commission = (id: string, agentId: string, commissionAmount: number, agentOwes: number) => ({
    id, agentId, agentName: agentId, agentCode: agentId, orderId: id, orderNumber: `ORD-${id}`, orderAmount: 4000, commissionRate: 5,
    commissionAmount, agentOwes, status: 'PROCESSING', calculatedAt: null, approvedAt: '2026-12-01T10:00:00', paidAt: null, createdAt: '2026-12-01T10:00:00' })
  const ready = [commission('1', 'Kavitha', 200, 135), commission('2', 'Kavitha', 50, 135), commission('3', 'Ravi', 75, 0), commission('4', 'Mala', 20, 90)]
  await page.route('**/api/commissions?**', route => route.fulfill(ok({ content: ready, totalElements: 4, totalPages: 1, size: 10, number: 0 })))
  // The server takes off what each agent owes: 115 to Kavitha, 75 to Ravi, nothing to Mala
  await page.route('**/api/commissions/stage-totals', route => route.fulfill(ok([{ status: 'PROCESSING', count: 4, amount: 345, toPay: 190 },
    ...['CALCULATED', 'APPROVED', 'PAID'].map(status => ({ status, count: 0, amount: 0, toPay: 0 }))])))
  await page.goto('/commissions?view=ready')
  await expect(page.getByTestId('stage-ready')).toContainText('4 · LKR 190.00')
  await page.getByLabel('Select ORD-1').check()
  await expect(page.getByTestId('pay-selected')).toContainText('LKR 65.00')
})

test.describe('as an agent', () => {
  test.use({ storageState: 'e2e/.auth/agent.json' })

  test('the audit trail is not offered', async ({ page }) => {
    await page.goto('/settings')
    await expect(page.getByRole('main')).toContainText('Login Alerts')
    await expect(page.getByText('Audit Trail')).toHaveCount(0)
  })
})

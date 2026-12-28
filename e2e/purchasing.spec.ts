import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { test } from './fixtures/test'
import { apiGet, apiPost, stockOf } from './fixtures/api'
import { phone } from './fixtures/orders'
import { product, tag } from './fixtures/seed'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

async function seedSupplier(request: APIRequestContext) {
  const name = `Supplier ${tag()}`
  const { id } = await apiPost(request, '/suppliers', { name, phone: phone(), addressLine1: '12 Mill Road', city: 'Jaffna' }) as { id: string }
  return { id, name }
}

/** 10 units at LKR 500 each, not yet received. */
async function seedPurchase(request: APIRequestContext) {
  const supplier = await seedSupplier(request)
  const item = await product(request, 'Bought', { stock: 0 })
  const order = await apiPost(request, '/purchase-orders', {
    supplierId: supplier.id, items: [{ productId: item.id, quantity: 10, unitPrice: 500 }],
  }) as { id: string; poNumber: string }
  return { supplier, item, order }
}

const summary = (page: Page) => page.getByTestId('po-summary')

async function receive(page: Page, productName: string, quantity: string) {
  await page.getByRole('button', { name: 'Receive items' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('spinbutton', { name: `Receive ${productName}` }).fill(quantity)
  await dialog.getByRole('button', { name: 'Receive', exact: true }).click()
  await expectToast(page, 'Items received')
  await expect(dialog).toHaveCount(0)
}

test('a supplier can be added, deactivated and activated again', async ({ page }) => {
  const name = `New Supplier ${tag()}`
  await page.goto('/suppliers')
  await page.getByRole('button', { name: 'Add Supplier' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByPlaceholder('Supplier name').fill(name)
  await dialog.getByPlaceholder('Phone number').fill(phone())
  await dialog.getByPlaceholder('123 Main Street').fill('12 Mill Road')
  await dialog.getByPlaceholder('Jaffna').fill('Jaffna')
  await dialog.getByRole('button', { name: 'Create' }).click()
  await expectToast(page, 'Supplier created')

  await page.getByRole('textbox', { name: 'Search suppliers' }).fill(name)
  await page.getByRole('row').filter({ hasText: name }).getByRole('button', { name: `Deactivate ${name}` }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Deactivate', exact: true }).click()
  await expectToast(page, 'Supplier deactivated')
  await expect(page.getByRole('button', { name: `Edit ${name}` })).toBeVisible()
  await page.getByRole('button', { name: `Activate ${name}` }).click()
  await expectToast(page, 'is active again')
})

test('a purchase order is placed through the form', async ({ page, request }) => {
  const supplier = await seedSupplier(request)
  const item = await product(request, 'Restock', { stock: 0 })

  await page.goto('/purchase-orders/new')
  await page.getByRole('textbox', { name: /search supplier/i }).fill(supplier.name)
  await page.getByRole('button', { name: new RegExp(supplier.name) }).click()
  await page.getByRole('button', { name: 'Add item' }).click()
  await page.getByRole('textbox', { name: /search product/i }).fill(item.name)
  await page.getByRole('button', { name: new RegExp(item.name) }).click()
  await page.getByPlaceholder('Qty').fill('4')
  await page.getByPlaceholder('Cost').fill('250')
  // Receiving everything straight away is the default
  await page.getByRole('button', { name: 'Receive none' }).click()
  await page.getByRole('button', { name: 'Place order' }).click()
  await expectToast(page, 'Order placed')
  expect(await stockOf(request, item.id)).toBe(0)
  await expect(page.getByRole('row').filter({ hasText: supplier.name })).toContainText('1,000.00')
})

test('receiving adds the stock, in part and then in full', async ({ page, request }) => {
  const { item, order } = await seedPurchase(request)
  await page.goto(`/purchase-orders/${order.id}`)

  await receive(page, item.name, '4')
  await expect(page.getByRole('main')).toContainText('Partly received')
  expect(await stockOf(request, item.id)).toBe(4)

  await receive(page, item.name, '6')
  await expect.poll(() => stockOf(request, item.id)).toBe(10)
  await expect(page.getByRole('button', { name: 'Receive items' })).toHaveCount(0)
})

test('received goods can be returned to the supplier', async ({ page, request }) => {
  const { item, order } = await seedPurchase(request)
  await page.goto(`/purchase-orders/${order.id}`)
  await receive(page, item.name, '10')

  await page.getByRole('button', { name: 'Return items' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('spinbutton', { name: `Return ${item.name}` }).fill('3')
  await dialog.getByRole('button', { name: 'Return', exact: true }).click()
  await expectToast(page, 'Items returned')
  await expect(summary(page)).toContainText('1,500.00 returned')
  expect(await stockOf(request, item.id)).toBe(7)
})

test('paying the supplier brings down what is owed', async ({ page, request }) => {
  const { supplier, item, order } = await seedPurchase(request)
  await page.goto(`/purchase-orders/${order.id}`)
  await receive(page, item.name, '10')

  await page.goto('/supplier-dues')
  await page.getByPlaceholder(/search/i).first().fill(supplier.name)
  const row = page.getByRole('row').filter({ hasText: supplier.name })
  await expect(row).toContainText('5,000.00')
  await row.getByRole('button', { name: 'Pay', exact: true }).click()
  await page.getByLabel('Payment Amount').fill('2000')
  await page.getByRole('dialog').getByRole('button', { name: /record payment/i }).click()
  await expectToast(page, `recorded for ${supplier.name}`)

  expect(Number((await apiGet(request, `/purchase-orders/${order.id}`)).outstandingBalance)).toBe(3000)
})

const costOf = async (request: APIRequestContext, id: string) => Number((await apiGet(request, `/products/${id}`)).costPrice)

/** Has 10 units bought at LKR 100, so its cost price is LKR 100. */
async function boughtAt100(request: APIRequestContext, supplierId: string, label: string) {
  const item = await product(request, label, { stock: 0, price: 200 })
  await apiPost(request, '/purchase-orders', {
    supplierId, items: [{ productId: item.id, quantity: 10, unitPrice: 100, receiveNow: 10 }],
  })
  return item
}

test('a purchase changes a cost price only where it is approved', async ({ page, request }) => {
  const supplier = await seedSupplier(request)
  const honey = await boughtAt100(request, supplier.id, 'Honey')
  const jam = await boughtAt100(request, supplier.id, 'Jam')
  const fresh = await product(request, 'Fresh', { stock: 0 })
  expect(await costOf(request, honey.id)).toBe(100)

  const order = await apiPost(request, '/purchase-orders', {
    supplierId: supplier.id, items: [honey, jam, fresh].map(p => ({ productId: p.id, quantity: 10, unitPrice: 120 })),
  }) as { id: string }
  await page.goto(`/purchase-orders/${order.id}`)
  await page.getByRole('button', { name: 'Receive items' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Receive', exact: true }).click()

  const ask = page.getByRole('dialog', { name: 'Update the cost price?' })
  const row = (id: string) => ask.getByTestId(`cost-change-${id}`)
  await expect(row(honey.id)).toContainText('LKR 100.00')
  await expect(row(honey.id)).toContainText('LKR 110.00')
  await expect(row(honey.id)).toContainText('Margin 50.0% to 45.0%')
  // Nothing to replace, so nothing to ask
  await expect(row(fresh.id)).toHaveCount(0)

  // Going back keeps what was typed, and receives nothing
  await ask.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByRole('spinbutton', { name: `Receive ${honey.name}` })).toHaveValue('10')
  expect(await stockOf(request, honey.id)).toBe(10)
  await page.getByRole('dialog').getByRole('button', { name: 'Receive', exact: true }).click()

  const receiveStock = ask.getByRole('button', { name: 'Receive stock' })
  await row(honey.id).getByRole('button', { name: 'Update cost price' }).click()
  await expect(receiveStock).toBeDisabled()
  await row(jam.id).getByRole('button', { name: 'Keep current' }).click()
  await receiveStock.click()
  await expectToast(page, 'Items received')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  expect(await costOf(request, honey.id)).toBe(110)
  expect(await costOf(request, jam.id)).toBe(100)
  expect(await costOf(request, fresh.id)).toBe(120)
  for (const p of [honey, jam]) expect(await stockOf(request, p.id)).toBe(20)
})

test('receiving while ordering asks about the cost price too', async ({ page, request }) => {
  const supplier = await seedSupplier(request)
  const item = await boughtAt100(request, supplier.id, 'Ghee')

  await page.goto('/purchase-orders/new')
  await page.getByRole('textbox', { name: /search supplier/i }).fill(supplier.name)
  await page.getByRole('button', { name: new RegExp(supplier.name) }).click()
  await page.getByRole('button', { name: 'Add item' }).click()
  await page.getByRole('textbox', { name: /search product/i }).fill(item.name)
  await page.getByRole('button', { name: new RegExp(item.name) }).click()
  await page.getByPlaceholder('Qty').fill('10')
  await page.getByPlaceholder('Cost').fill('140')
  await page.getByRole('button', { name: 'Save and receive' }).click()

  const ask = page.getByRole('dialog', { name: 'Update the cost price?' })
  await expect(ask).toContainText('LKR 120.00')
  expect(await stockOf(request, item.id)).toBe(10)
  await ask.getByRole('button', { name: 'Update cost price' }).click()
  await ask.getByRole('button', { name: 'Receive stock' }).click()
  await expectToast(page, 'Order saved and stock received')
  expect(await costOf(request, item.id)).toBe(120)
  expect(await stockOf(request, item.id)).toBe(20)
})

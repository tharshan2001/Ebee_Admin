import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { test } from './fixtures/test'
import { apiGet, apiPost, loginAsAdmin, seedCustomer, seedProduct } from './fixtures/api'
import { OrdersPage } from './pages/OrdersPage'
import { API_URL } from './stack/config'
import { uniqueName } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

const newPhone = () => `07${Math.floor(10000000 + Math.random() * 89999999)}`

async function shop(request: APIRequestContext, stock = 100) {
  const name = uniqueName('Form Product')
  const customerPhone = newPhone()
  const product = await seedProduct(request, {
    name, itemCode: `E2E-FORM-${Date.now()}`, category: uniqueName('Form Category'), price: 1000, stock, maxDiscount: { type: 'PERCENTAGE', value: 10 },
  })
  await seedCustomer(request, { firstName: uniqueName('Form Buyer'), phone: customerPhone })
  return { product, customerPhone }
}

const total = (page: Page) => page.getByTestId('order-total')

test('an extra discount and a bill discount are saved with the order', async ({ page, request }) => {
  const { product, customerPhone } = await shop(request)
  const orders = new OrdersPage(page)
  await orders.createDirectOrder({
    customerPhone, productName: product.name, quantity: '2', discount: '5', billDiscount: { amount: '100', reason: 'Regular customer' }, paymentMethod: 'COD',
  })
  // 2 x 1,000 less 5%, less 100 off the bill. The order's own total stays at 1,900.
  await orders.expectMoney({ status: 'Unpaid', paid: '0.00', owes: '1,800.00' })
  const order = await apiGet(request, `/orders/${page.url().split('/').pop()}`)
  expect(order.totalAmount).toBe(1900)
  expect(order.billDiscount).toBe(100)
})

test('an extra discount above the limit is not taken', async ({ page, request }) => {
  const { product } = await shop(request)
  await page.goto('/orders/quick')
  await page.getByLabel('Search products or combos').fill(product.name)
  await page.getByRole('option', { name: new RegExp(product.name) }).click()
  await expect(total(page)).toHaveText('LKR 1,000.00')
  await page.getByRole('button', { name: 'Add discount' }).click()
  const box = page.getByLabel(`Extra discount for ${product.name}`)
  await box.fill('11')
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await expect(box).toBeVisible()
  await box.fill('10')
  await expect(page.getByText('LKR 900.00 each')).toBeVisible()
  // Placing the order now would leave the typed discount out.
  await page.getByTestId('create-order-submit').click()
  await expect(page.getByRole('alert')).toContainText('Apply the discount you typed')
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await expect(total(page)).toHaveText('LKR 900.00')
  await expect(page.getByRole('complementary', { name: 'Order total' })).toContainText('Extra discount 10%')
})

test('a refused order says why and keeps what was entered', async ({ page, request }) => {
  const { product, customerPhone } = await shop(request, 1)
  await page.goto('/orders/quick')
  await page.getByTestId('customer-search-input').fill(customerPhone)
  await page.getByRole('option', { name: new RegExp(customerPhone) }).click()
  await page.getByTestId('agent-search-input').fill('No agent')
  await page.getByRole('option', { name: /No agent/ }).click()
  await page.getByLabel('Search products or combos').fill(product.name)
  await page.getByRole('option', { name: new RegExp(product.name) }).click()
  await page.getByTestId('pay-delivery').click()
  await expect(total(page)).toHaveText('LKR 1,000.00')

  // Somebody else sells the last one meanwhile.
  await apiPost(request, '/inventory/adjust', { productId: product.id, quantityChange: -1, movementType: 'OUT', notes: 'E2E sold elsewhere' })
  await page.getByTestId('create-order-submit').click()
  await expect(page.getByRole('alert')).toContainText('The order was not placed.')
  await expect(page).toHaveURL(/\/orders\/quick/)
  await expect(page.getByTestId('order-line')).toHaveCount(1)
  await expect(page.getByTestId('create-order-submit')).toHaveText('Place order')
})

test('Place order points at what is missing', async ({ page }) => {
  await page.goto('/orders/quick')
  await expect(page.getByText('Still needed: customer, agent, items, payment')).toBeVisible()
  await page.getByTestId('create-order-submit').click()
  await expect(page.getByText('Choose the customer.')).toBeVisible()
  await expect(page.getByText('Add at least one item.')).toBeVisible()
  await expect(page.getByTestId('customer-search-input')).toBeFocused()
})

test('a pack, a combo with a free product and a cheque on credit go into one order', async ({ page, request }) => {
  const { product, customerPhone } = await shop(request)
  const gift = (await shop(request)).product
  const comboName = uniqueName('Form Combo')
  await apiPost(request, '/admin/combos', {
    name: comboName, items: [{ productId: product.id, quantity: 2 }], rule: { ruleType: 'FREE_PRODUCT', freeProductId: gift.id },
  })
  const box = await apiPost(request, '/pricing/units', { name: uniqueName('Box'), shortName: 'bx', pack: true }) as { id: string }
  const pack = await request.put(`${API_URL}/api/pricing/products/${product.id}/units/${box.id}`, {
    headers: { Authorization: `Bearer ${await loginAsAdmin(request)}` }, data: { unitsPerPack: 12, price: 11000, active: true },
  })
  expect(pack.ok(), await pack.text()).toBe(true)

  await page.goto('/orders/quick')
  await page.getByTestId('customer-search-input').fill(customerPhone)
  await page.getByRole('option', { name: new RegExp(customerPhone) }).click()
  await page.getByTestId('agent-search-input').fill('No agent')
  await page.getByRole('option', { name: /No agent/ }).click()
  const search = page.getByLabel('Search products or combos')
  await search.fill(product.name)
  await page.getByRole('option', { name: new RegExp(`^${product.name}`) }).click()
  await page.getByTestId('line-pack-select').selectOption({ index: 1 })
  await expect(total(page)).toHaveText('LKR 11,000.00')
  await search.fill(comboName)
  await page.getByRole('option', { name: new RegExp(comboName) }).click()
  await expect(page.getByText(`Free with it: ${gift.name}`)).toBeVisible()
  await expect(total(page)).toHaveText('LKR 13,000.00')
  // The free product's price can come off instead.
  await page.getByRole('button', { name: 'Take its price off instead' }).click()
  await expect(total(page)).toHaveText('LKR 12,000.00')
  await page.getByRole('button', { name: 'Give the product' }).click()
  await expect(total(page)).toHaveText('LKR 13,000.00')

  await page.getByTestId('pay-credit').click()
  await page.getByRole('button', { name: 'Customer is paying part of it now' }).click()
  await page.getByRole('radio', { name: 'Cheque', exact: true }).click()
  await page.getByTestId('paid-amount-input').fill('3000')
  await expect(page.getByRole('complementary', { name: 'Order total' })).toContainText('Stays owing10,000.00')
  await page.getByTestId('create-order-submit').click()
  await expect(page.getByText('Enter the cheque number.')).toBeVisible()
  await page.getByLabel('Cheque number').fill('000123')
  await page.getByTestId('create-order-submit').click()
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/)
  await new OrdersPage(page).expectMoney({ status: 'Part paid', paid: '3,000.00', owes: '10,000.00' })
})

test('the chosen stock location is used for the price check', async ({ page, request }) => {
  const { product } = await shop(request)
  const places = await apiGet(request, '/locations') as { id: string; name: string }[]
  const second = { ...places[0], id: '11111111-1111-4111-8111-111111111111', name: 'Mannar store', isDefault: false }
  await page.route('**/api/locations', route => route.fulfill({ json: { success: true, message: 'ok', data: [...places, second] } }))
  await page.goto('/orders/quick')
  await expect(page.getByText('Ships from')).toContainText(places[0].name)
  await page.getByRole('button', { name: 'Change where it ships from' }).click()
  await page.getByTestId('order-location-select').selectOption({ label: 'Mannar store' })
  await expect(page.getByText('Ships from')).toContainText('Mannar store')
  const checked = page.waitForRequest(r => r.url().endsWith('/orders/preview'))
  await page.getByLabel('Search products or combos').fill(product.name)
  await page.getByRole('option', { name: new RegExp(product.name) }).click()
  expect((await checked).postDataJSON().locationId).toBe(second.id)
})

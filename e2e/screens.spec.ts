import { expect, type Page } from '@playwright/test'
import { test } from './fixtures/test'
import { apiGet, apiPost } from './fixtures/api'
import { getOrder, seedDriver, seedOrder } from './fixtures/orders'
import { tag } from './fixtures/seed'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

const refuse = (page: Page, path: string, message: string) =>
  page.route(path, route => route.request().method() === 'GET' ? route.fallback() : route.fulfill({ status: 400, json: { success: false, message } }))

test('drivers without a licence number can be searched, and a phone number can be removed', async ({ page, request }) => {
  const id = tag()
  await apiPost(request, '/drivers', { email: `no-licence-${id}@example.com`, firstName: 'Nila', lastName: id })
  const driver = await seedDriver(request)
  await page.goto('/drivers')
  const search = page.getByRole('textbox', { name: 'Search drivers' })
  await search.fill(id)
  await expect(page.getByRole('row').filter({ hasText: id })).toHaveCount(1)

  await page.goto(`/drivers/${driver.id}`)
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByRole('dialog').getByLabel('Phone').fill('')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expectToast(page, 'Driver updated')
  expect((await apiGet(request, `/drivers/${driver.id}`)).userPhone ?? '').toBe('')
})

test('the order download holds what the list shows', async ({ page, request }) => {
  const order = await seedOrder(request)
  await page.goto('/orders')
  await page.getByPlaceholder(/search/i).first().fill(order.orderNumber)
  await expect(page.getByRole('row').filter({ hasText: order.orderNumber })).toHaveCount(1)
  const asked = page.waitForRequest('**/api/exports/orders**')
  await page.getByRole('button', { name: 'Download' }).click()
  await page.getByTestId('download-orders-csv').click()
  const url = new URL((await asked).url())
  expect(url.searchParams.get('search')).toBe(order.orderNumber)
  const file = await (await (await asked).response())!.text()
  expect(file.trim().split('\n')).toHaveLength(2)
  expect(file).toContain(order.orderNumber)
})

test('a wrong payment proof is refused with a reason, and nothing is recorded', async ({ page, request }) => {
  const order = await seedOrder(request)
  await page.goto(`/orders/${order.id}`)
  await page.getByTestId('header-record-payment').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('combobox').first().click()
  await page.getByRole('option', { name: 'Bank Transfer' }).click()
  const proof = dialog.locator('input[type="file"]')
  await proof.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('x') })
  await expectToast(page, 'Choose a picture or a PDF')

  await refuse(page, '**/api/uploads/payment-proof', 'This picture is damaged')
  await proof.setInputFiles({ name: 'slip.png', mimeType: 'image/png', buffer: Buffer.from('x') })
  await dialog.getByLabel('Amount *').fill('500')
  await dialog.getByRole('button', { name: 'Record Payment' }).click()
  await expectToast(page, 'This picture is damaged')
  await expect(dialog).toBeVisible()
  expect((await getOrder(request, order.id)).paidAmount).toBe(0)
})

test('a refused payment on the customer page says why', async ({ page, request }) => {
  const order = await seedOrder(request)
  await refuse(page, `**/api/orders/${order.id}/payment`, 'December is closed')
  await page.goto(`/customers/${order.customer.id}`)
  await page.getByRole('row').filter({ hasText: order.orderNumber }).getByRole('button', { name: 'Pay', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Amount *').fill('500')
  await dialog.getByRole('button', { name: 'Record Payment' }).click()
  await expectToast(page, 'December is closed')
})

test('paying from the customer\'s advance closes the payment window', async ({ page, request }) => {
  const order = await seedOrder(request)
  await page.route(`**/api/orders/${order.id}/use-advance**`, async route =>
    route.fulfill({ json: { success: true, data: { ...await getOrder(request, order.id), paidAmount: 500, outstandingBalance: 1500, paymentStatus: 'PARTIALLY_PAID' } } }))
  await page.route(`**/api/customers/${order.customer.id}/balance**`, async route => {
    const response = await route.fetch()
    const body = await response.json()
    await route.fulfill({ json: { ...body, data: { ...body.data, advanceBalance: 900 } } })
  })
  await page.goto(`/orders/${order.id}`)
  await page.getByTestId('header-record-payment').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('combobox').first().click()
  await page.getByRole('option', { name: 'Credit (Customer Advance)' }).click()
  await dialog.getByLabel('Amount *').fill('500')
  await dialog.getByRole('button', { name: 'Apply Advance' }).click()
  await expectToast(page, 'applied from advance')
  await expect(dialog).toBeHidden()
})

test('an online order shows its delivery fee and the real discount', async ({ page, request }) => {
  const order = await seedOrder(request)
  await page.route(`**/api/orders/${order.id}`, async route => {
    const data = await getOrder(request, order.id)
    const [item] = data.items
    // LKR 2,000 of goods, 10% off with a voucher, LKR 350 delivery
    await route.fulfill({ json: { success: true, data: { ...data, totalAmount: 2150, outstandingBalance: 2150, deliveryFee: 350, items: [{ ...item, originalUnitPrice: 1000, unitPrice: 900, subtotal: 1800 }] } } })
  })
  await page.goto(`/orders/${order.id}`)
  const totals = page.getByRole('article')
  await expect(totals).toContainText('Discount− LKR 200.00')
  await expect(totals).toContainText('DeliveryLKR 350.00')
  await expect(totals).toContainText('TotalLKR 2,150.00')
})

test('the statement fits its window, and a long expense keeps its button on screen', async ({ page, request }) => {
  const name = `Wide ${tag()}`
  await apiPost(request, '/finance/accounts', { name, type: 'BANK', openingBalance: 1000 })
  await page.goto('/finance/accounts')
  await page.getByRole('row').filter({ hasText: name }).getByRole('button', { name: 'Statement' }).click()
  const statement = page.getByRole('dialog')
  await expect(statement).toContainText('Balance at')
  const hidden = await statement.locator('table').evaluate(t => {
    const box = t.closest('[data-slot="dialog-content"]')!.getBoundingClientRect()
    return Math.max(0, t.getBoundingClientRect().right - box.right)
  })
  expect(hidden).toBe(0)

  await page.goto('/expenses')
  await page.getByRole('button', { name: /new expense|add expense/i }).first().click()
  const dialog = page.getByRole('dialog')
  await dialog.getByPlaceholder('Explain this expense...').fill('Fuel for the van\n'.repeat(60))
  await expect(dialog.getByRole('button', { name: 'Submit Expense' })).toBeInViewport({ ratio: 1 })
})

test('the audit trail says which page it is on', async ({ page }) => {
  await page.goto('/settings')
  await page.getByRole('button', { name: 'View Audit Trail' }).click()
  await expect(page.getByRole('dialog')).toContainText(/Page 1 of \d+/)
})

test.describe('a new installation', () => {
  test.use({ storageState: 'e2e/.auth/admin.json' })

  test('can set its first commission rate', async ({ page }) => {
    await page.route('**/api/commission-configs/default', route => route.request().method() === 'GET'
      ? route.fulfill({ status: 404, json: { success: false, message: 'No active default commission config found' } })
      : route.fallback())
    await page.goto('/admin/commission-config')
    await expect(page.getByText('Not set yet')).toBeVisible()
    const save = page.getByRole('button', { name: 'Save Changes' })
    await expect(save).toBeDisabled()
    await page.getByLabel('Rate (%)').fill('5')
    await save.click()
    await expectToast(page, 'Default commission config updated')
    await expect(page.getByRole('button', { name: 'Save release date' })).toBeVisible()
  })
})

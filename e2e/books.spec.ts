// Turning VAT on and closing the current month change how every other order behaves, so each
// test here puts things back even when it fails.
import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { test } from './fixtures/test'
import { apiGet, apiPost, loginAsAdmin, seedCustomer } from './fixtures/api'
import { getOrder, phone, seedOrder } from './fixtures/orders'
import { product, tag } from './fixtures/seed'
import { API_URL } from './stack/config'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

async function setVat(request: APIRequestContext, vatRegistered: boolean) {
  const token = await loginAsAdmin(request)
  const headers = { Authorization: `Bearer ${token}` }
  const settings = (await (await request.get(`${API_URL}/api/tax/settings`, { headers })).json()).data
  await request.put(`${API_URL}/api/tax/settings`, { headers, data: { ...settings, vatRegistered } })
}

test('with VAT on, a new order carries VAT and shows in the return', async ({ page, request }) => {
  const rate = `Reduced ${tag()}`
  const today = new Date().toLocaleDateString('en-CA')
  try {
    await page.goto('/finance/vat')
    await expect(page.getByTestId('vat-status')).toHaveText('VAT off')
    await page.getByTestId('new-rate').click()
    await page.locator('#vat-rate-name').fill(rate)
    await page.locator('#vat-rate-percent').fill('8')
    await page.getByTestId('vat-rate-save').click()
    await expectToast(page, 'VAT rate saved')

    await page.getByTestId('vat-toggle').click()
    await expectToast(page, 'Enter the VAT registration number first')
    await page.getByTestId('vat-reg-number').fill('123456789-7000')
    await page.getByTestId('vat-toggle').click()
    await page.getByRole('dialog').getByRole('button', { name: /turn vat on/i }).click()
    await expectToast(page, 'VAT turned on')

    // VAT applies to products that are given a rate
    const { id: taxRateId } = (await apiGet(request, '/tax/rates') as { id: string; name: string }[]).find(r => r.name === rate)!
    const item = await product(request, 'Taxed')
    const headers = { Authorization: `Bearer ${await loginAsAdmin(request)}` }
    const updated = await request.patch(`${API_URL}/api/products/${item.id}`, { headers, multipart: { taxRateId } })
    expect(updated.ok()).toBe(true)
    const customer = { phone: phone(), firstName: `Taxed ${tag()}` }
    await seedCustomer(request, customer)
    const order = await apiPost(request, '/orders', {
      customerPhoneNumber: customer.phone, paymentMethod: 'COD', items: [{ productItemCode: item.itemCode, quantity: 1 }],
    }) as { id: string }
    expect(Number((await getOrder(request, order.id)).taxTotal)).toBeGreaterThan(0)

    await page.getByTestId('vat-report-from').fill(today)
    await page.getByTestId('vat-report-to').fill(today)
    await page.getByTestId('vat-report-show').click()
    await expect(page.getByTestId('vat-payable')).not.toHaveText('LKR 0.00')
  } finally {
    await setVat(request, false)
  }
})

const now = new Date()
const month = now.toLocaleString('en-US', { month: 'long' })
const currentPeriod = async (request: APIRequestContext) =>
  apiGet(request, `/accounting/periods/month/${now.getMonth() + 1}/year/${now.getFullYear()}`)

async function change(page: Page, button: string, confirm: string) {
  await page.getByRole('button', { name: button, exact: true }).first().click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('textbox').fill('E2E month end')
  await dialog.getByRole('button', { name: confirm, exact: true }).click()
}

test('a closed current month takes no orders until it is reopened', async ({ page, request }) => {
  const { customer, product: item } = await seedOrder(request) // the first posting opens the month
  try {
    await page.goto('/accounting')
    await change(page, 'Close month', 'Close month')
    await expectToast(page, 'Month closed')
    await expect(page.getByRole('heading', { name: new RegExp(`${month} ${now.getFullYear()}`) })).toContainText('Closed')
    // From stock that is already there, since a closed month takes no new stock either
    const order = { customerPhoneNumber: customer.phone, paymentMethod: 'COD', items: [{ productItemCode: item.itemCode, quantity: 1 }] }
    await expect(apiPost(request, '/orders', order)).rejects.toThrow(/POST \/orders failed: 409/)

    await change(page, 'Reopen', 'Reopen')
    await expect.poll(async () => (await currentPeriod(request)).status).toBe('OPEN')
    await seedOrder(request)
  } finally {
    const period = await currentPeriod(request)
    if (period.status === 'CLOSED') await apiPost(request, '/accounting/periods/reopen', { periodId: period.id, reason: 'E2E cleanup' })
  }
})

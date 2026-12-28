import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { test } from './fixtures/test'
import { apiGet } from './fixtures/api'
import { getOrder, seedOrder } from './fixtures/orders'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

async function find(page: Page, url: string, name: string) {
  await page.goto(url)
  // The results replace the whole list, closing any menu opened from it before they arrive.
  const results = page.waitForResponse(response => response.url().includes(`search=${encodeURIComponent(name).replaceAll('%20', '+')}`))
  await page.getByPlaceholder(/search/i).first().fill(name)
  await results
  return page.getByRole('row').filter({ hasText: name })
}

const balance = (request: APIRequestContext, customerId: string) => apiGet(request, `/customers/${customerId}/balance`)

test('a payment from who-owes clears the oldest dues', async ({ page, request }) => {
  const order = await seedOrder(request)
  const row = await find(page, '/customer-money', order.customer.firstName)
  await expect(row).toContainText('2,000.00')

  await row.getByRole('button', { name: 'Take payment' }).click()
  await page.getByLabel('Payment Amount').fill('5000')
  await page.getByRole('dialog').getByRole('button', { name: /record payment/i }).click()
  await expectToast(page, 'Amount exceeds balance')

  await page.getByLabel('Payment Amount').fill('2000')
  await page.getByRole('dialog').getByRole('button', { name: /record payment/i }).click()
  await expectToast(page, `recorded for ${order.customer.firstName}`)
  expect((await getOrder(request, order.id)).paymentStatus).toBe('PAID')
})

test('money paid in advance can settle an order', async ({ page, request }) => {
  const order = await seedOrder(request)
  const row = await find(page, '/customer-money', order.customer.firstName)
  await row.getByRole('button', { name: `More actions for ${order.customer.firstName}` }).click()
  await page.getByRole('menuitem', { name: /adjust/i }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByPlaceholder('Positive adds, negative deducts').fill('2500')
  await dialog.getByPlaceholder('Reason for adjustment').fill('Paid up front')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expectToast(page, 'Advance balance adjusted')

  const advance = await find(page, '/customer-money?tab=advances', order.customer.firstName)
  await advance.getByRole('button', { name: /^Use/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: /use|pay/i }).first().click()
  await page.getByRole('dialog').getByRole('button', { name: /confirm|pay|use/i }).last().click()
  await expectToast(page, `from advance for ${order.orderNumber}`)
  expect((await getOrder(request, order.id)).paymentStatus).toBe('PAID')
  await balance(request, order.customer.id)
})

test('aging and the books show what is owed', async ({ page, request }) => {
  // Aging lists the largest debts first and pages the rest, so owe more than the other tests do
  const order = await seedOrder(request, { quantity: 90 })

  await page.goto('/customer-money?tab=aging')
  await expect(page.getByRole('main')).toContainText(order.customer.firstName)

  await page.goto('/accounting/ledgers')
  await page.getByPlaceholder(/search customer or description/i).fill(order.customer.firstName)
  await expect(page.getByRole('row').filter({ hasText: order.customer.firstName }).first()).toContainText('90,000.00')

  await page.goto('/accounting/checks')
  await expect(page.getByTestId('recon-ok')).toBeVisible()

  await page.goto('/finance/statements')
  await expect(page.getByTestId('balance-sheet')).toContainText(/owe/i)
  await page.getByRole('tab', { name: 'Cash flow' }).click()
  await expect(page.getByTestId('cash-flow')).toContainText('Operating')

  await page.goto('/finance')
  await expect(page.getByTestId('finance-position')).toBeVisible()
})

test('the balance sheet says when equity and profit disagree, and by how much', async ({ page }) => {
  const sheet = {
    asOf: '2026-12-29', cashAndBank: [{ name: 'Cash in hand', amount: 50000 }], totalCashAndBank: 50000,
    customerReceivables: 0, stockAtCost: 12000, agentClawbacksReceivable: 0, supplierAdvances: 0, vatRefundable: 0,
    totalAssets: 62000, supplierPayables: 2000, commissionPayable: 0, customerAdvances: 0, customerCredits: 0,
    vatPayable: 0, totalLiabilities: 2000, equity: 60000, stockValuedAtCurrentCost: false,
  }
  const check = { ownerMoney: 50000, openingBalances: 0, profit: 12000, stockCorrections: 0, expected: 62000, difference: -2000 }
  let equityCheck: typeof check | null = check
  await page.route('**/api/finance/balance-sheet**', route =>
    route.fulfill({ json: { success: true, message: '', data: { ...sheet, equityCheck } } }))

  await page.goto('/finance/statements')
  await expect(page.getByTestId('equity-difference')).toContainText('LKR 2,000.00 short')
  await expect(page.getByTestId('equity-difference')).toContainText('LKR 62,000.00')

  equityCheck = { ...check, profit: 10000, expected: 60000, difference: 0 }
  await page.getByRole('button', { name: 'Show' }).click()
  await expect(page.getByText('Checked: this matches')).toBeVisible()
  await expect(page.getByTestId('equity-difference')).toHaveCount(0)

  // A past date has no check, so the page claims nothing.
  equityCheck = null
  await page.getByRole('button', { name: 'Show' }).click()
  await expect(page.getByText('Checked: this matches')).toHaveCount(0)
})

import { expect, type APIRequestContext, type Browser } from '@playwright/test'
import { ownSession, test } from './fixtures/test'
import { apiGet } from './fixtures/api'
import { tag } from './fixtures/seed'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

const find = async (request: APIRequestContext, description: string) =>
  (await apiGet(request, `/expenses?search=${encodeURIComponent(description)}`)).content[0]

/** Submits an expense through the form as a driver, so that it needs approval. */
async function submit(browser: Browser, amount: string) {
  const context = await browser.newContext({ storageState: 'e2e/.auth/driver.json' })
  await ownSession(context)
  const page = await context.newPage()
  const description = `Fuel ${tag()}`
  await page.goto('/expenses')
  await page.getByRole('button', { name: /new expense|add expense/i }).first().click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Submit Expense' }).click()
  await expectToast(page, 'All required fields needed')
  await dialog.getByRole('combobox').click()
  await page.getByRole('option', { name: 'Petrol' }).click()
  await dialog.getByPlaceholder('0.00').fill(amount)
  await dialog.getByPlaceholder('Explain this expense...').fill(description)
  await dialog.getByRole('button', { name: 'Submit Expense' }).click()
  await expectToast(page, 'Expense created')
  await context.close()
  return description
}

test('a submitted expense waits for approval, and approving it pays it', async ({ page, request, browser }) => {
  const description = await submit(browser, '750')
  expect((await find(request, description)).status).toBe('PENDING')

  await page.goto('/expenses')
  const row = page.getByTestId('approval-queue').getByRole('row').filter({ hasText: description })
  await row.getByRole('button', { name: 'Approve' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Approve' }).click()
  await expectToast(page, 'Approved 1 expense')
  expect((await find(request, description)).status).toBe('APPROVED')
})

test('rejecting needs a reason', async ({ page, request, browser }) => {
  const description = await submit(browser, '300')
  await page.goto('/expenses')
  await page.getByTestId('approval-queue').getByRole('row').filter({ hasText: description })
    .getByRole('button', { name: 'Reject' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('button', { name: 'Reject' })).toBeDisabled()
  await dialog.getByPlaceholder('e.g. No receipt attached').fill('No receipt')
  await dialog.getByRole('button', { name: 'Reject' }).click()
  await expectToast(page, 'Expense rejected')
  expect((await find(request, description)).status).toBe('REJECTED')
})

test('cancelling an approved expense returns the money', async ({ page, request, browser }) => {
  const description = await submit(browser, '450')
  await page.goto('/expenses')
  await page.getByTestId('approval-queue').getByRole('button', { name: description }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Approve/ }).click()
  await expectToast(page, 'Expense approved')

  await page.getByRole('textbox', { name: 'Cancellation reason' }).fill('Entered twice')
  await page.getByRole('dialog').getByRole('button', { name: /cancel expense/i }).click()
  await expectToast(page, 'Expense cancelled and the money returned')
  expect((await find(request, description)).status).toBe('CANCELLED')

  await page.goto('/expenses?view=all')
  await page.getByPlaceholder('Search by description or person').fill(description)
  await expect(page.getByRole('row').filter({ hasText: description })).toContainText(/cancelled/i)
})

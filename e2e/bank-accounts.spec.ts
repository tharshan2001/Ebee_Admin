import { expect, type Page } from '@playwright/test'
import { test } from './fixtures/test'
import { apiGet, apiPost } from './fixtures/api'
import { tag } from './fixtures/seed'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

const row = (page: Page, name: string) => page.getByRole('row').filter({ hasText: name })

test('an account can be opened with a balance', async ({ page }) => {
  const name = `Savings ${tag()}`
  await page.goto('/finance/accounts')
  await page.getByTestId('new-account').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expectToast(page, 'Give the account a name')
  await dialog.getByPlaceholder('e.g. Sampath current account').fill(name)
  await dialog.locator('select').selectOption({ label: 'Bank' })
  await dialog.locator('input[type="number"]').fill('5000')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expectToast(page, 'Account created')
  await expect(row(page, name)).toContainText('5,000.00')
})

test('money moves between accounts and shows on the statement', async ({ page, request }) => {
  const from = `From ${tag()}`
  const to = `To ${tag()}`
  for (const [name, openingBalance] of [[from, 1000], [to, 0]] as const) {
    await apiPost(request, '/finance/accounts', { name, type: 'BANK', openingBalance })
  }

  await page.goto('/finance/accounts')
  await page.getByRole('button', { name: 'Transfer' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Record' }).click()
  await expectToast(page, 'Choose an account and an amount')
  for (const [index, name] of [from, to].entries()) {
    const select = dialog.locator('select').nth(index)
    await select.selectOption((await select.locator('option', { hasText: name }).getAttribute('value'))!)
  }
  await dialog.locator('input[type="number"]').fill('400')
  await dialog.getByRole('button', { name: 'Record' }).click()
  await expectToast(page, 'Transfer between accounts')
  await expect(row(page, from)).toContainText('600.00')
  await expect(row(page, to)).toContainText('400.00')

  await row(page, from).getByRole('button', { name: 'Statement' }).click()
  await expect(page.getByRole('dialog')).toContainText('400.00')
})

test('the default account for a purpose can be changed', async ({ page, request }) => {
  const name = `Expenses ${tag()}`
  const { id } = await apiPost(request, '/finance/accounts', { name, type: 'BANK' }) as { id: string }
  const before = (await apiGet(request, '/finance/account-defaults')) as Record<string, string>

  await page.goto('/finance/accounts')
  const select = page.locator('select[data-testid^="default-"]').filter({ has: page.locator(`option[value="${id}"]`) }).first()
  const purpose = (await select.getAttribute('data-testid'))!.replace('default-', '')
  await select.selectOption(id)
  await expectToast(page, 'Default account updated')
  expect((await apiGet(request, '/finance/account-defaults'))[purpose]).toBe(id)

  // Other tests pay through the defaults, so put it back
  if (before[purpose]) await page.getByTestId(`default-${purpose}`).selectOption(before[purpose])
})

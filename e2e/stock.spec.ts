import { expect, type Page } from '@playwright/test'
import { test } from './fixtures/test'
import { apiGet, apiPost, stockOf } from './fixtures/api'
import { product, tag } from './fixtures/seed'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

const location = (id: string, label: string) => ({ code: `${label}${id}`.slice(-12).toUpperCase(), name: `${label} ${id}`, type: 'SHOP', active: true })

async function startAdjustment(page: Page, name: string, reason: string) {
  await page.goto('/stock-adjustments/new')
  await page.getByLabel('Reason').fill(reason)
  await page.getByRole('textbox', { name: 'Add a product' }).fill(name)
  await page.getByRole('button', { name: new RegExp(name) }).click()
}

test('the stock list finds a product with its quantity', async ({ page, request }) => {
  const item = await product(request, 'Listed', { stock: 37 })

  await page.goto('/stock')
  await page.getByRole('textbox', { name: 'Search stock' }).fill(item.name)
  const row = page.getByRole('row').filter({ hasText: item.name })
  await expect(row).toContainText('37')
  await row.click()
  await expect(page).toHaveURL(`/products/${item.id}`)
})

test('an adjustment takes stock out and puts it back', async ({ page, request }) => {
  const item = await product(request, 'Adjusted', { stock: 20 })

  await startAdjustment(page, item.name, 'Damaged in the store')
  await page.getByLabel('Quantity', { exact: true }).fill('5')
  await page.getByTestId('save-adjustment').click()
  await expectToast(page, /saved/)
  await expect(page).toHaveURL(/\/stock-adjustments$/)
  expect(await stockOf(request, item.id)).toBe(15)

  await startAdjustment(page, item.name, 'Found on recount')
  await page.getByRole('combobox', { name: 'Direction' }).selectOption('INCREASE')
  await page.getByLabel('Quantity', { exact: true }).fill('2')
  await page.getByTestId('save-adjustment').click()
  await expectToast(page, /saved/)
  expect(await stockOf(request, item.id)).toBe(17)
})

test('an adjustment needs a reason and cannot take more than there is', async ({ page, request }) => {
  const item = await product(request, 'Short', { stock: 3 })

  await startAdjustment(page, item.name, ' ')
  await page.getByTestId('save-adjustment').click()
  await expectToast(page, 'Enter a reason')

  await page.getByLabel('Reason').fill('Too many')
  await page.getByLabel('Quantity', { exact: true }).fill('10')
  await page.getByTestId('save-adjustment').click()
  await expect(page.locator('[data-sonner-toast]').filter({ hasText: /stock|available|enough/i }).first()).toBeVisible()
  await expect(page).toHaveURL(/\/stock-adjustments\/new/)
  expect(await stockOf(request, item.id)).toBe(3)
})

test('expired stock can be written off', async ({ page, request }) => {
  const item = await product(request, 'Expiring', { stock: 10 })

  await startAdjustment(page, item.name, 'Old batch found')
  await page.getByRole('combobox', { name: 'Direction' }).selectOption('INCREASE')
  await page.getByLabel('Quantity', { exact: true }).fill('4')
  await page.getByRole('textbox', { name: 'Lot number' }).fill(`LOT-${tag()}`)
  await page.getByLabel('Expiry date').fill('2026-01-31')
  await page.getByTestId('save-adjustment').click()
  await expectToast(page, /saved/)

  await page.goto('/stock-control')
  await expect(page.getByRole('row').filter({ hasText: item.name })).toContainText('expired')
  await page.getByTestId('write-off').click()
  await page.getByRole('dialog').or(page.getByRole('alertdialog')).getByRole('button', { name: /write off/i }).click()
  await expectToast(page, /Wrote off 4 units/)
  expect(await stockOf(request, item.id)).toBe(10)
})

test('a location can be added and edited', async ({ page }) => {
  const id = tag()
  const name = `Shop ${id}`
  const dialog = page.getByRole('dialog')

  await page.goto('/locations')
  await page.getByTestId('new-location').click()
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expectToast(page, 'Give the location a code and a name')
  await dialog.getByPlaceholder('JF').fill(location(id, 'S').code)
  await dialog.getByPlaceholder('Jaffna shop').fill(name)
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expectToast(page, 'Location saved')

  await page.getByTestId('location-row').filter({ hasText: name }).getByRole('button', { name: 'Edit' }).click()
  await dialog.getByPlaceholder('Jaffna shop').fill(`${name} renamed`)
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByTestId('location-row').filter({ hasText: `${name} renamed` })).toBeVisible()
})

test('a transfer moves stock between locations, and a draft can be cancelled', async ({ page, request }) => {
  const id = tag()
  const to = location(id, 'To')
  await apiPost(request, '/locations', to)
  const from = (await apiGet(request, '/locations')).find((l: { isDefault: boolean }) => l.isDefault)
  const item = await product(request, 'Moved', { stock: 30 })

  const draft = async (quantity: string) => {
    await page.goto('/stock-transfers')
    await page.getByTestId('new-transfer').click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('combobox').nth(0).selectOption({ label: from.name })
    await dialog.getByRole('combobox').nth(1).selectOption({ label: to.name })
    await dialog.getByRole('textbox', { name: 'Search by name or item code' }).fill(item.name)
    await dialog.getByRole('button', { name: 'Search', exact: true }).click()
    await dialog.getByRole('button', { name: new RegExp(item.name) }).click()
    await dialog.getByRole('spinbutton').fill(quantity)
    await dialog.getByRole('button', { name: 'Save draft' }).click()
    const toast = page.locator('[data-sonner-toast]').filter({ hasText: 'saved as a draft' })
    await expect(toast).toBeVisible()
    return (await toast.innerText()).match(/Transfer (\S+) saved/)![1]
  }
  const act = async (number: string, action: string) => {
    await page.getByRole('row').filter({ hasText: number }).getByRole('button', { name: action }).click()
    await page.getByRole('dialog').getByRole('button', { name: action }).click()
  }
  const atDestination = async () => {
    const rows = await apiGet(request, `/locations/stock/${item.id}`)
    return Number(rows.find((r: { locationName: string }) => r.locationName === to.name)?.quantity ?? 0)
  }

  const number = await draft('8')
  await act(number, 'Dispatch')
  await expectToast(page, `${number}: in transit`)
  expect(await atDestination()).toBe(0)
  await act(number, 'Receive')
  await expectToast(page, `${number}: received`)
  expect(await atDestination()).toBe(8)

  const cancelled = await draft('2')
  await page.getByRole('row').filter({ hasText: cancelled }).getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel transfer' }).click()
  await expectToast(page, `${cancelled}: cancelled`)
  expect(await atDestination()).toBe(8)
})

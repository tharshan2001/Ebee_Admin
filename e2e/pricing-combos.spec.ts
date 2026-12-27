import { expect } from '@playwright/test'
import { test } from './fixtures/test'
import { apiPost } from './fixtures/api'
import { product, tag } from './fixtures/seed'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

test('a price group can be given its own price and pack for a product', async ({ page, request }) => {
  const id = tag()
  const group = `Wholesale ${id}`
  const unit = `Box ${id}`
  const item = await product(request, 'Priced')
  await apiPost(request, '/pricing/units', { name: unit, shortName: 'bx' })

  await page.goto('/pricing')
  await page.getByTestId('new-group').click()
  await page.getByRole('dialog').getByPlaceholder(/./).first().fill(group)
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  await expectToast(page, 'Price group saved')

  const pick = async () => {
    await page.getByPlaceholder(/Product name/).fill(item.name)
    await page.getByRole('button', { name: 'Search', exact: true }).click()
    // The saved prices arrive after the panel opens and replace what is in the boxes
    const saved = page.waitForResponse(/\/group-prices/)
    await page.getByRole('button', { name: new RegExp(item.name) }).click()
    await saved
    return page.getByTestId('pricing-product')
  }
  let panel = await pick()
  const groupRow = () => panel.locator('div').filter({ has: page.getByText(group, { exact: true }) }).filter({ has: page.getByRole('spinbutton') }).last()
  await groupRow().getByRole('spinbutton').fill('900')
  await groupRow().getByRole('button', { name: 'Save' }).click()
  await expectToast(page, `${group} price saved`)

  await panel.getByRole('combobox').selectOption({ label: unit })
  await panel.getByPlaceholder('Units in it').fill('12')
  await panel.getByPlaceholder('Pack price (opt.)').fill('11000')
  await panel.getByRole('button', { name: 'Add pack' }).click()
  await expectToast(page, 'Pack saved')

  await page.reload()
  panel = await pick()
  await expect(groupRow().getByRole('spinbutton')).toHaveValue(/^900(\.0+)?$/)
  await expect(panel).toContainText('11,000.00')
})

test('a combo can be built, repriced, deactivated and put back on sale', async ({ page, request }) => {
  const first = await product(request, 'Combo A')
  const second = await product(request, 'Combo B')
  const name = `Bundle ${tag()}`

  await page.goto('/combos')
  await page.getByTestId('combo-create-button').first().click()
  await page.getByLabel('Name *').fill(name)
  for (const item of [first, second]) {
    await page.getByPlaceholder('Search by product name or item code...').fill(item.name)
    await page.getByText(item.name).first().click()
    await expect(page.getByRole('button', { name: `Remove ${item.name}` })).toBeVisible()
  }
  await page.getByLabel('Bundle price (LKR)').fill('1800')
  await page.getByRole('button', { name: /create combo|save/i }).click()
  await expectToast(page, 'Combo created')
  await expect(page).toHaveURL(/\/combos\/[0-9a-f-]{36}$/)
  await expect(page.getByRole('main')).toContainText('LKR 1,800')

  await page.goto(`${new URL(page.url()).pathname}/edit`)
  await page.getByLabel('Bundle price (LKR)').fill('1700')
  await page.getByRole('button', { name: /save/i }).click()
  await expect(page).toHaveURL(/\/combos\/[0-9a-f-]{36}$/)
  await expect(page.getByRole('main')).toContainText('LKR 1,700')

  await page.goto('/combos')
  await page.getByRole('textbox', { name: 'Search combos' }).fill(name)
  await page.getByRole('button', { name: `Deactivate ${name}` }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Deactivate' }).click()
  await expectToast(page, 'Combo deactivated')
  await page.getByRole('button', { name: `Activate ${name}` }).click()
  await expectToast(page, 'on sale again')
  await expect(page.getByRole('button', { name: `Deactivate ${name}` })).toBeVisible()
})

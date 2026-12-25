import { expect } from '@playwright/test'
import { test } from './fixtures/test'
import { tag } from './fixtures/seed'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

for (const { page: path, kind, input, button, removeTitle } of [
  { page: '/categories', kind: 'Category', input: 'category-name-input', button: 'category-create-button', removeTitle: 'Delete Category' },
  { page: '/brands', kind: 'Brand', input: 'brand-name-input', button: 'brand-create-button', removeTitle: 'Delete brand' },
]) {
  test(`${kind.toLowerCase()}: add, refuse a duplicate, rename, delete`, async ({ page }) => {
    const name = `${kind} ${tag()}`
    const renamed = `${name} renamed`
    const row = (text: string) => page.getByRole('row').filter({ hasText: text })
    const search = page.getByRole('textbox', { name: /^Search/ })

    await page.goto(path)
    await page.getByTestId(input).fill(name)
    await page.getByTestId(button).click()
    await expectToast(page, `${kind} created`)

    await page.getByTestId(input).fill(name.toUpperCase())
    await expect(page.getByTestId(button)).toBeDisabled()

    await search.fill(name)
    await row(name).getByRole('button', { name: 'Edit', exact: true }).click()
    const editor = page.getByRole('row').getByRole('textbox')
    await editor.fill(renamed)
    await editor.press('Enter')
    await expectToast(page, `${kind} renamed`)
    await expect(row(renamed)).toBeVisible()

    await row(renamed).getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(page.getByRole('dialog')).toContainText(removeTitle)
    await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click()
    await expectToast(page, `${kind} deleted`)
    await expect(row(renamed)).toHaveCount(0)
  })
}

test('category: sub-categories are saved', async ({ page }) => {
  const name = `Category ${tag()}`
  await page.goto('/categories')
  await page.getByTestId('category-name-input').fill(name)
  await page.getByTestId('category-create-button').click()
  await expectToast(page, 'Category created')

  await page.getByRole('textbox', { name: 'Search categories' }).fill(name)
  const row = page.getByRole('row').filter({ hasText: name })
  await row.getByRole('button', { name: 'Add' }).click()
  await page.getByRole('dialog').getByRole('textbox').fill('Shirts, Trousers')
  await page.getByRole('dialog').getByRole('button', { name: /save/i }).click()
  await expectToast(page, 'Sub-categories saved')
  await expect(row).toContainText('Shirts')
  await expect(row).toContainText('Trousers')
})

test('units: add, add a multiple of it, edit, delete', async ({ page }) => {
  const id = tag()
  const base = `Gram ${id}`
  const multiple = `Kilo ${id}`
  const dialog = page.getByRole('dialog')
  const add = async (name: string) => {
    await page.getByRole('button', { name: 'Add unit' }).first().click()
    await dialog.getByLabel('Name', { exact: true }).fill(name)
    await dialog.getByLabel('Short name').fill(name.slice(0, 3))
  }

  await page.goto('/units')
  await add(base)
  await dialog.getByRole('button', { name: 'Save unit' }).click()
  await expectToast(page, 'Unit saved')

  await add(multiple)
  await dialog.getByLabel(/Is a multiple of/).selectOption({ label: base })
  await dialog.getByLabel('1 of this unit equals').fill('1000')
  await dialog.getByRole('button', { name: 'Save unit' }).click()
  await expectToast(page, 'Unit saved')
  await expect(page.getByRole('row').filter({ hasText: multiple })).toContainText(/1,?000/)

  await page.getByRole('button', { name: `Edit ${multiple}` }).click()
  await dialog.getByLabel('Name', { exact: true }).fill(`${multiple} bag`)
  await dialog.getByRole('button', { name: 'Save unit' }).click()
  await expect(page.getByRole('row').filter({ hasText: `${multiple} bag` })).toBeVisible()

  await page.getByRole('button', { name: `Delete ${multiple} bag` }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: /delete/i }).click()
  await expectToast(page, 'Unit deleted')
  await expect(page.getByText(`${multiple} bag`, { exact: true })).toHaveCount(0)
})

test('variation templates: add, edit, delete', async ({ page }) => {
  const name = `Size ${tag()}`
  const dialog = page.getByRole('dialog')

  await page.goto('/variation-templates')
  await page.getByRole('button', { name: 'Add template' }).first().click()
  await dialog.getByRole('button', { name: 'Save template' }).click()
  await expectToast(page, 'Enter a template name')

  await dialog.getByLabel('Name').fill(name)
  await dialog.getByLabel('Values').fill('S\nM\nL')
  await dialog.getByRole('button', { name: 'Save template' }).click()
  await expectToast(page, 'Template saved')

  await page.getByRole('button', { name: `Edit ${name}` }).click()
  await dialog.getByLabel('Values').fill('S\nM\nL\nXL')
  await dialog.getByRole('button', { name: 'Save template' }).click()
  await expect(page.getByRole('row').filter({ hasText: name })).toContainText('XL')

  await page.getByRole('button', { name: `Delete ${name}` }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete template' }).click()
  await expectToast(page, 'Template deleted')
  await expect(page.getByText(name, { exact: true })).toHaveCount(0)
})

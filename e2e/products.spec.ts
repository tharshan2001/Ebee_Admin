import { expect } from '@playwright/test'
import { test } from './fixtures/test'
import { apiGet, apiPost } from './fixtures/api'
import { product, tag } from './fixtures/seed'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

test('a product can be created with its details, edited and taken off sale', async ({ page, request }) => {
  const id = tag()
  const category = `Cat ${id}`
  const name = `Honey ${id}`
  await apiPost(request, '/categories', { name: category })

  await page.goto('/products/new')
  await page.getByTestId('product-name').fill(name)
  await page.getByTestId('product-item-code').fill(`HON-${id}`)
  await page.getByTestId('product-category').click()
  await page.getByRole('option', { name: category }).click()
  await page.getByTestId('product-price').fill('750')
  await page.getByLabel('Description').fill('Pure bee honey')
  await page.getByLabel('Low-stock alert').fill('5')
  await page.getByTestId('product-submit').click()
  await expectToast(page, 'Product created')
  await expect(page).toHaveURL(/\/products\/[0-9a-f-]{36}/)
  const productId = new URL(page.url()).pathname.split('/')[2]

  await page.goto(`/products/${productId}/edit`)
  await page.getByTestId('product-price').fill('800')
  await page.getByTestId('product-submit').click()
  await expectToast(page, 'Product updated')
  expect(Number((await apiGet(request, `/products/${productId}`)).price)).toBe(800)

  await page.goto('/products')
  // Until the search answers, the whole list is on screen; the answer redraws it and closes an open menu
  const found = page.waitForResponse(r => r.url().includes('/api/products') && new URL(r.url()).search.includes(id))
  await page.getByPlaceholder('Search by name or item code').fill(name)
  await found
  const row = page.getByRole('row').filter({ hasText: name })
  await expect(page.getByRole('row')).toHaveCount(2)
  await expect(row).toContainText('800.00')
  await row.getByRole('button', { name: /^Actions for/ }).click()
  await page.getByRole('menuitem', { name: 'Deactivate' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Deactivate', exact: true }).click()
  await expectToast(page, `${name}” deactivated`)
  await expect(row).toContainText('Inactive')
  expect((await apiGet(request, `/products/${productId}`)).isActive).toBe(false)
})

test('a product needs a name and a category', async ({ page }) => {
  await page.goto('/products/new')
  await page.getByTestId('product-submit').click()
  await expect(page).toHaveURL(/\/products\/new/)
  await expect(page.getByTestId('product-category')).toHaveAttribute('aria-invalid', 'true')
})

test('a product with variations gets one item for each', async ({ page, request }) => {
  const id = tag()
  const category = `Cat ${id}`
  const name = `Shirt ${id}`
  await apiPost(request, '/categories', { name: category })

  await page.goto('/products/new')
  await page.getByTestId('product-type-variable').click()
  await page.getByTestId('product-name').fill(name)
  await page.getByTestId('product-category').click()
  await page.getByRole('option', { name: category }).click()
  await page.getByTestId('product-price').fill('500')
  for (const size of ['Small', 'Large']) {
    const rows = page.getByLabel('Variation name')
    const before = await rows.count()
    if (before === 0 || (await rows.last().inputValue()) !== '') await page.locator('#add-variation-row').click()
    await page.getByLabel('Variation name').last().fill(size)
  }
  await page.getByTestId('product-submit').click()
  await expectToast(page, 'Product created')

  await expect(page.getByText('Small').first()).toBeVisible()
  await expect(page.getByText('Large').first()).toBeVisible()
})

test('stock changes show in the stock history', async ({ page, request }) => {
  const item = await product(request, 'History', { stock: 12 })

  await page.goto(`/products/${item.id}/stock-history`)
  await expect(page.getByRole('row').filter({ hasText: 'E2E opening stock' })).toContainText('12')

  await page.goto(`/products/${item.id}/cost-layers`)
  await expect(page.getByRole('row').filter({ hasText: '700' }).first()).toBeVisible()
})

test('the cost price is optional, shows the margin and can be changed', async ({ page, request }) => {
  const id = tag()
  const category = `Cat ${id}`
  await apiPost(request, '/categories', { name: category })
  const main = page.getByRole('main')
  const cost = page.getByTestId('product-cost-price')

  await page.goto('/products/new')
  await page.getByTestId('product-name').fill(`Jam ${id}`)
  await page.getByTestId('product-item-code').fill(`JAM-${id}`)
  await page.getByTestId('product-category').click()
  await page.getByRole('option', { name: category }).click()
  await page.getByTestId('product-price').fill('200')
  await expect(cost).toHaveValue('')
  await expect(main.getByText('Margin on net price')).toHaveCount(0)
  await cost.fill('250')
  await expect(main.getByText('This is above the selling price.')).toBeVisible()
  await cost.fill('150')
  await expect(main.getByText('Margin on net price: 25.0%')).toBeVisible()
  await page.getByTestId('product-submit').click()
  await expectToast(page, 'Product created')
  await expect(page).toHaveURL(/\/products\/[0-9a-f-]{36}/)
  const productId = new URL(page.url()).pathname.split('/')[2]
  const saved = async () => Number((await apiGet(request, `/products/${productId}`)).costPrice)
  expect(await saved()).toBe(150)

  await page.goto(`/products/${productId}/edit`)
  await expect(cost).toHaveValue('150')
  await cost.fill('160')
  await page.getByTestId('product-submit').click()
  await expectToast(page, 'Product updated')
  expect(await saved()).toBe(160)
})

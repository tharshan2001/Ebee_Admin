import { readFileSync } from 'node:fs'
import { expect, type APIRequestContext } from '@playwright/test'
import { test } from './fixtures/test'
import { apiGet, apiPost, loginAsAdmin } from './fixtures/api'
import { product, tag } from './fixtures/seed'

test.use({ storageState: 'e2e/.auth/admin.json', viewport: { width: 1280, height: 800 } })

/** 13 products in one category, oldest first: low, out, inactive, then ten with plenty. A page holds ten. */
async function shelf(request: APIRequestContext) {
  const id = tag()
  const category = `Shelf ${id}`
  const headers = { Authorization: `Bearer ${await loginAsAdmin(request)}` }
  await apiPost(request, '/categories', { name: category })
  const ids: string[] = []
  for (const [i, name] of ['Lowrice', 'Outoil', 'Offsalt', ...Array.from({ length: 10 }, (_, n) => `Full${n}`)].entries()) {
    const made = await request.post('http://localhost:5175/api/products', {
      headers, multipart: { name: `${name} ${id}`, itemCode: `${name.toUpperCase()}-${id}`, category, price: '500', costPrice: '300', alertQuantity: '10' },
    })
    expect(made.ok(), await made.text()).toBe(true)
    const productId = (await made.json()).data.id as string
    ids.push(productId)
    if (i !== 1) await apiPost(request, '/inventory/adjust', { productId, quantityChange: i === 0 ? 4 : 50 + i, movementType: 'IN', unitCost: 300, notes: 'Opening' })
  }
  const off = await request.patch(`http://localhost:5175/api/products/${ids[2]}/deactivate`, { headers })
  expect(off.ok()).toBe(true)
  return { id, category, url: `/products?size=10&category=${encodeURIComponent(category)}` }
}

test('filters, search, sort and download cover every page', async ({ page, request }) => {
  const { id, url } = await shelf(request)
  const rows = page.locator('tbody tr')
  const footer = page.getByText(/^Showing/)

  await page.goto(url)
  await expect(footer).toHaveText('Showing 1–10 of 13')
  for (const [filter, name] of [['stock=low', 'Lowrice'], ['stock=out', 'Outoil'], ['active=0', 'Offsalt'], [`active=0&search=${id}`, 'Offsalt']]) {
    await page.goto(`${url}&${filter}`)
    await expect(rows, filter).toHaveCount(1)
    await expect(rows).toContainText(name)
    await expect(footer).toHaveText('Showing 1–1 of 1')
  }

  await page.goto(`${url}&search=${id}`)
  await expect(footer).toHaveText('Showing 1–10 of 13')
  await page.getByRole('button', { name: 'Sort by Stock' }).click()
  await expect(rows.first()).toContainText('Outoil')
  await expect(rows.first()).toContainText('Out')
  await expect(rows.nth(1)).toContainText('Low')
  await expect(page.getByRole('columnheader', { name: 'Sort by Stock' })).toHaveAttribute('aria-sort', 'ascending')

  await page.goto(`${url}&stock=low`)
  await page.getByRole('button', { name: 'Download' }).click()
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-products-csv').click()])
  const lines = readFileSync(await file.path(), 'utf8').trim().split('\n')
  expect(lines).toHaveLength(2)
  expect(lines[1]).toContain('Lowrice')
})

test('ten products fit on the screen, and deactivating asks first in both views', async ({ page, request }) => {
  const { id, url } = await shelf(request)
  await page.goto(url)
  const rows = page.locator('tbody tr')
  await expect(rows).toHaveCount(10)
  const visible = await rows.evaluateAll(all => all.filter(r => r.getBoundingClientRect().bottom <= 751).length)
  expect(visible).toBeGreaterThanOrEqual(10)

  const offered = () => page.getByRole('dialog').getByRole('button', { name: 'Deactivate', exact: true })
  await page.getByRole('checkbox', { name: `Select Full9 ${id}` }).click()
  await page.getByRole('checkbox', { name: `Select Full8 ${id}` }).click()
  await page.getByRole('button', { name: 'Deactivate', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('Deactivate 2 products?')
  await offered().click()
  await expect(page.getByText('2 products deactivated')).toBeVisible()
  await expect(rows.first()).toContainText('Inactive')

  await page.getByRole('button', { name: 'Grid view' }).click()
  await page.getByRole('combobox', { name: 'Sort products' }).click()
  await page.getByRole('option', { name: 'Least stock' }).click()
  await expect(page.getByRole('checkbox', { name: /^Select/ }).first()).toHaveAccessibleName(`Select Outoil ${id}`)
  await page.getByRole('button', { name: `Actions for Outoil ${id}` }).click()
  await page.getByRole('menuitem', { name: 'Deactivate' }).click()
  await expect(page.getByRole('dialog')).toContainText(`Deactivate Outoil ${id}?`)
  await page.getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('button', { name: 'Table view' }).click()
})

test('an adjustment can take stock out, never more than there is', async ({ page, request }) => {
  const item = await product(request, 'Recount', { stock: 20 })
  await page.goto(`/products/${item.id}`)
  await page.getByRole('button', { name: 'Adjust', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel('Type')).toContainText('Stock In')
  await dialog.getByLabel('Type').click()
  await page.getByRole('option', { name: 'Adjustment' }).click()
  await dialog.getByRole('button', { name: 'Remove stock' }).click()
  await dialog.getByLabel(/^Notes/).fill('Counted again')
  await dialog.getByLabel('Qty').fill('21')
  await expect(dialog).toContainText('Only 20 available.')
  await expect(dialog.getByRole('button', { name: 'Apply' })).toBeDisabled()
  await dialog.getByLabel('Qty').fill('3')
  await expect(dialog).toContainText('After 17')
  await dialog.getByRole('button', { name: 'Apply' }).click()
  await expect(page.getByText('Stock adjusted')).toBeVisible()
  expect(Number((await apiGet(request, `/products/${item.id}`)).inventory.availableQuantity)).toBe(17)
})

test('the details page scrolls to its end and says what could not load', async ({ page, request }) => {
  const item = await product(request, 'Busy', { stock: 5 })
  for (let i = 0; i < 6; i++) await apiPost(request, '/inventory/adjust', { productId: item.id, quantityChange: 1, movementType: 'IN', unitCost: 10, notes: 'Count' })
  await page.goto(`/products/${item.id}`)
  await expect(page.getByText('+1')).toHaveCount(5)
  await page.getByRole('button', { name: 'View History' }).scrollIntoViewIfNeeded()
  await expect(page.getByRole('button', { name: 'View History' })).toBeInViewport({ ratio: 1 })

  let broken = true
  await page.route(`**/api/products/${item.id}`, route => broken ? route.fulfill({ status: 500, json: {} }) : route.continue())
  await page.reload()
  await expect(page.getByText('Couldn’t load this product')).toBeVisible()
  broken = false
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(page.getByRole('heading', { name: item.name })).toBeVisible()
})

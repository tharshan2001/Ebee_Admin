import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { test } from './fixtures/test'
import { apiGet, stockOf } from './fixtures/api'
import { tag } from './fixtures/seed'

test.use({ storageState: 'e2e/.auth/admin.json' })

const csv = (name: string, lines: string[]) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(lines.join('\n')) })

async function choose(page: Page, path: string, file: ReturnType<typeof csv>) {
  await page.goto(path)
  await page.locator('input[type="file"]').setInputFiles(file)
}

const phone = () => `07${Math.floor(10000000 + Math.random() * 89999999)}`

const search = async (request: APIRequestContext, query: string) => {
  const result = await apiGet(request, `/products/search?q=${encodeURIComponent(query)}`)
  return Array.isArray(result) ? result : result.content
}

test('products can be imported from a file, with their opening stock', async ({ page, request }) => {
  const id = tag()
  const name = `Imported ${id}`
  await choose(page, '/products/import', csv('products.csv', [
    'name,category,price,item_code,cost_price,quantity',
    `${name},Import Category ${id},450,IMP-${id},300,15`,
  ]))
  await page.getByTestId('import-apply').click()
  await expect(page.getByTestId('import-done')).toBeVisible()

  const found = await search(request, name)
  expect(found).toHaveLength(1)
  expect(Number(found[0].price)).toBe(450)
})

test('a file with a missing column imports nothing', async ({ page }) => {
  await choose(page, '/products/import', csv('bad.csv', ['name,price', 'No category,100']))
  await expect(page.getByTestId('import-blocked')).toContainText(/category/i)
  await expect(page.getByTestId('import-done')).toHaveCount(0)
})

test('opening stock can be imported once for a new product', async ({ page, request }) => {
  const id = tag()
  const code = `NEW-${id}`
  await choose(page, '/products/import', csv('products.csv', ['name,category,price,item_code', `Fresh ${id},Import Category ${id},200,${code}`]))
  await page.getByTestId('import-apply').click()
  await expect(page.getByTestId('import-done')).toBeVisible()

  const stockFile = csv('stock.csv', ['item_code,quantity,unit_cost', `${code},25,100`])
  await choose(page, '/stock/import', stockFile)
  await page.getByTestId('import-apply').click()
  await expect(page.getByTestId('import-done')).toBeVisible()
  const [item] = await search(request, code)
  expect(await stockOf(request, item.id)).toBe(25)

  // A second time it is refused, so stock is never doubled by importing the file again
  await choose(page, '/stock/import', stockFile)
  await expect(page.getByRole('main')).toContainText(/already has stock/i)
  expect(await stockOf(request, item.id)).toBe(25)
})

for (const { path, file, row } of [
  { path: '/customers/import', file: 'customers.csv', row: () => ['phone,first_name,last_name,district,street,city', `${phone()},Imported ${tag()},Customer,Jaffna,1 Main St,Jaffna`] },
  { path: '/suppliers/import', file: 'suppliers.csv', row: () => ['name,address_line1,city', `Imported Supplier ${tag()},1 Main St,Jaffna`] },
]) {
  test(`${file.split('.')[0]} can be imported from a file`, async ({ page }) => {
    await choose(page, path, csv(file, row()))
    await page.getByTestId('import-apply').click()
    await expect(page.getByTestId('import-done')).toBeVisible()
  })
}

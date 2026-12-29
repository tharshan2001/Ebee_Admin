import { expect } from '@playwright/test'
import { test } from './fixtures/test'
import { product, tag } from './fixtures/seed'
import { apiPost } from './fixtures/api'

for (const role of ['agent', 'driver']) {
  test.describe(`as ${role}`, () => {
    test.use({ storageState: `e2e/.auth/${role}.json` })

    test('products can be looked at but not changed', async ({ page, request }) => {
      const item = await product(request, 'Readonly')
      await page.goto('/products')
      // The answer redraws the list, which closes a menu opened before it
      const found = page.waitForResponse(r => new URL(r.url()).searchParams.get('search') === item.name)
      await page.getByPlaceholder(/search/i).first().fill(item.name)
      await found
      await expect(page.getByRole('button', { name: item.name, exact: true })).toBeVisible()
      await expect(page.getByRole('row')).toHaveCount(2)
      for (const name of ['Add product', `Delete ${item.name}`, 'Import', `Select ${item.name}`]) {
        await expect(page.getByRole('button', { name }).or(page.getByRole('checkbox', { name }))).toHaveCount(0)
      }
      await page.getByRole('button', { name: `Actions for ${item.name}` }).click()
      await expect(page.getByRole('menuitem')).toHaveText(['View'])
      await page.keyboard.press('Escape')

      await page.goto(`/products/${item.id}?openStock=1`)
      await expect(page.getByRole('main')).toContainText(item.name)
      for (const name of ['Edit', 'Adjust', 'Cost Layers', 'View History']) {
        await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0)
      }
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(page.getByRole('main').getByText('Cost Price')).toHaveCount(0)
    })
  })
}

test.describe('pricing', () => {
  test.use({ storageState: 'e2e/.auth/admin.json' })

  test('a product appears once its saved group price is in', async ({ page, request }) => {
    const item = await product(request, 'Priced')
    const group = `Wholesale ${tag()}`
    await apiPost(request, '/pricing/groups', { name: group, active: true })
    // Hold the saved prices back, as a slow connection would
    let release = () => {}
    const held = new Promise<void>(resolve => { release = resolve })
    await page.route(`**/pricing/products/${item.id}/group-prices`, async route => { await held; await route.continue() })

    await page.goto('/pricing')
    await page.getByTestId('pricing-product-search').fill(item.name)
    await page.getByTestId('pricing-product-search').press('Enter')
    const asked = page.waitForRequest(r => r.url().includes(`/pricing/products/${item.id}/group-prices`))
    await page.getByRole('button', { name: new RegExp(item.name) }).click()
    await asked
    await expect(page.getByTestId('pricing-product')).toHaveCount(0)
    release()
    await expect(page.getByTestId('pricing-product')).toContainText(group)
  })
})

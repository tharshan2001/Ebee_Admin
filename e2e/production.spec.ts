import { expect } from '@playwright/test'
import { test } from './fixtures/test'
import { stockOf } from './fixtures/api'
import { product } from './fixtures/seed'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

test('a recipe turns ingredients into finished stock', async ({ page, request }) => {
  const wax = await product(request, 'Wax', { stock: 50 })
  const candle = await product(request, 'Candle', { stock: 0 })
  const dialog = page.getByRole('dialog')

  await page.goto('/production/recipes')
  await page.getByTestId('new-recipe').click()
  await dialog.getByRole('textbox', { name: 'Find the finished product' }).fill(candle.name)
  await dialog.getByRole('button', { name: new RegExp(candle.name) }).click()
  await dialog.getByLabel('One batch makes').fill('10')
  await dialog.getByRole('textbox', { name: 'Add an ingredient' }).fill(wax.name)
  await dialog.getByRole('button', { name: new RegExp(wax.name) }).click()
  await dialog.getByLabel('Quantity per batch').fill('4')
  await dialog.getByRole('button', { name: 'Save recipe' }).click()
  await expectToast(page, 'Recipe saved')

  const run = async (batches: string) => {
    await page.goto('/production/new')
    await page.getByLabel('Recipe').selectOption({ label: candle.name })
    await page.getByLabel('Batches').fill(batches)
  }

  // 20 batches need 80 of an ingredient that has 50
  await run('20')
  await expect(page.getByTestId('save-run')).toBeDisabled()

  await run('3')
  await expect(page.getByTestId('save-run')).toBeEnabled()
  await page.getByTestId('save-run').click()
  await expectToast(page, /saved/)
  expect(await stockOf(request, wax.id)).toBe(38)
  expect(await stockOf(request, candle.id)).toBe(30)
  await expect(page.getByRole('row').filter({ hasText: candle.name })).toContainText('30')
})

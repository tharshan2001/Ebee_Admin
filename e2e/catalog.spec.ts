import { test } from '@playwright/test'
import { CategoriesPage } from './pages/CategoriesPage'
import { ProductsPage } from './pages/ProductsPage'
import { uniqueName } from './utils'

test.describe('catalog workflow', () => {
  test.use({ storageState: 'e2e/.auth/admin.json' })

  test('admin can create category, product, and adjust stock', async ({ page }) => {
    const categoriesPage = new CategoriesPage(page)
    const productsPage = new ProductsPage(page)

    const categoryName = uniqueName('E2E Category')
    const productName = uniqueName('E2E Product')
    const itemCode = `E2E-${Date.now()}`

    await categoriesPage.createCategory(categoryName)
    await productsPage.createProduct({
      name: productName,
      itemCode,
      category: categoryName,
      price: '1000',
      costPrice: '700',
    })
    await productsPage.adjustStock(productName, '50')
  })
})

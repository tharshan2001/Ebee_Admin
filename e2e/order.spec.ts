import { test } from '@playwright/test'
import { CategoriesPage } from './pages/CategoriesPage'
import { ProductsPage } from './pages/ProductsPage'
import { CustomersPage } from './pages/CustomersPage'
import { OrdersPage } from './pages/OrdersPage'
import { uniqueName } from './utils'

test.describe('order workflow', () => {
  test.use({ storageState: 'e2e/.auth/admin.json' })

  test('admin can create customer and place a direct order', async ({ page }) => {
    const categoriesPage = new CategoriesPage(page)
    const productsPage = new ProductsPage(page)
    const customersPage = new CustomersPage(page)
    const ordersPage = new OrdersPage(page)

    const categoryName = uniqueName('E2E Order Category')
    const productName = uniqueName('E2E Order Product')
    const itemCode = `E2E-ORD-${Date.now()}`
    const customerPhone = `07${Math.floor(10000000 + Math.random() * 89999999)}`
    const customerName = uniqueName('E2E Customer')

    await categoriesPage.createCategory(categoryName)
    await productsPage.createProduct({
      name: productName,
      itemCode,
      category: categoryName,
      price: '1000',
      costPrice: '700',
    })
    await productsPage.adjustStock(productName, '100')

    await customersPage.createCustomer({
      firstName: customerName,
      lastName: 'Test',
      phone: customerPhone,
      district: 'Jaffna',
      street: '123 Main St',
      city: 'Jaffna City',
      postalCode: '40000',
    })

    await ordersPage.createDirectOrder({
      customerPhone,
      productName,
      itemCode,
      quantity: '2',
    })
  })
})

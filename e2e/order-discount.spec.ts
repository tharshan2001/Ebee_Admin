import { test, expect } from '@playwright/test'
import { CategoriesPage } from './pages/CategoriesPage'
import { ProductsPage } from './pages/ProductsPage'
import { CustomersPage } from './pages/CustomersPage'
import { OrdersPage } from './pages/OrdersPage'
import { uniqueName } from './utils'

test.describe('order discount workflow', () => {
  test.use({ storageState: 'e2e/.auth/admin.json' })

  test('percentage discount is applied to order total', async ({ page }) => {
    const categoriesPage = new CategoriesPage(page)
    const productsPage = new ProductsPage(page)
    const customersPage = new CustomersPage(page)
    const ordersPage = new OrdersPage(page)

    const categoryName = uniqueName('E2E Discount Category')
    const productName = uniqueName('E2E Percentage Product')
    const itemCode = `E2E-PCT-${Date.now()}`
    const customerPhone = `07${Math.floor(10000000 + Math.random() * 89999999)}`

    await categoriesPage.createCategory(categoryName)
    await productsPage.createProduct({
      name: productName,
      itemCode,
      category: categoryName,
      price: '1000',
      costPrice: '700',
      maxDiscount: { type: 'PERCENTAGE', value: '20' },
    })
    await productsPage.adjustStock(productName, '100')

    await customersPage.createCustomer({
      firstName: uniqueName('E2E Customer'),
      lastName: 'Test',
      phone: customerPhone,
      email: `e2e.discount.pct.${Date.now()}@example.com`,
      district: 'Jaffna',
      street: '123 Main St',
      city: 'Jaffna City',
      postalCode: '40000',
    })

    await ordersPage.createDirectOrder({
      customerPhone,
      productName,
      itemCode,
      quantity: '1',
      discount: { type: 'PERCENTAGE', value: '10' },
    })

    await page.goto('/orders')
    await expect(page.getByText(customerPhone)).toBeVisible()
    // 1000 - 10% = 900
    const percentageRow = page.getByRole('row', { name: new RegExp(customerPhone, 'i') })
    await expect(percentageRow.getByText(/LKR\s*900(\.00)?/)).toBeVisible()
  })

  test('fixed discount is applied to order total', async ({ page }) => {
    const categoriesPage = new CategoriesPage(page)
    const productsPage = new ProductsPage(page)
    const customersPage = new CustomersPage(page)
    const ordersPage = new OrdersPage(page)

    const categoryName = uniqueName('E2E Discount Category')
    const productName = uniqueName('E2E Fixed Product')
    const itemCode = `E2E-FIX-${Date.now()}`
    const customerPhone = `07${Math.floor(10000000 + Math.random() * 89999999)}`

    await categoriesPage.createCategory(categoryName)
    await productsPage.createProduct({
      name: productName,
      itemCode,
      category: categoryName,
      price: '1000',
      costPrice: '700',
      maxDiscount: { type: 'FIXED', value: '200' },
    })
    await productsPage.adjustStock(productName, '100')

    await customersPage.createCustomer({
      firstName: uniqueName('E2E Customer'),
      lastName: 'Test',
      phone: customerPhone,
      email: `e2e.discount.fixed.${Date.now()}@example.com`,
      district: 'Jaffna',
      street: '123 Main St',
      city: 'Jaffna City',
      postalCode: '40000',
    })

    await ordersPage.createDirectOrder({
      customerPhone,
      productName,
      itemCode,
      quantity: '1',
      discount: { type: 'FIXED', value: '150' },
    })

    await page.goto('/orders')
    await expect(page.getByText(customerPhone)).toBeVisible()
    // 1000 - 150 = 850
    const fixedRow = page.getByRole('row', { name: new RegExp(customerPhone, 'i') })
    await expect(fixedRow.getByText(/LKR\s*850(\.00)?/)).toBeVisible()
  })
})

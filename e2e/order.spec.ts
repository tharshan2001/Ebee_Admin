import { test } from '@playwright/test'
import { CategoriesPage } from './pages/CategoriesPage'
import { ProductsPage } from './pages/ProductsPage'
import { CustomersPage } from './pages/CustomersPage'
import { OrdersPage } from './pages/OrdersPage'
import { loginAsAdmin, createAgent } from './fixtures/api'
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
      email: `${customerName.toLowerCase().replace(/\s+/g, '.')}@example.com`,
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

  test('admin can place an agent order', async ({ page, request }) => {
    const categoriesPage = new CategoriesPage(page)
    const productsPage = new ProductsPage(page)
    const customersPage = new CustomersPage(page)
    const ordersPage = new OrdersPage(page)

    const categoryName = uniqueName('E2E Agent Order Category')
    const productName = uniqueName('E2E Agent Order Product')
    const itemCode = `E2E-AG-${Date.now()}`
    const customerPhone = `07${Math.floor(10000000 + Math.random() * 89999999)}`
    const customerName = uniqueName('E2E Agent Order Customer')
    const agentEmail = `e2e-agent-${Date.now()}@example.com`

    // Seed an agent via API
    await loginAsAdmin(request)
    const agent = await createAgent(request, {
      email: agentEmail,
      firstName: uniqueName('E2E Agent'),
      lastName: 'Test',
      addressLine1: '456 Agent St',
      city: 'Jaffna',
      district: 'Jaffna',
    })

    await categoriesPage.createCategory(categoryName)
    await productsPage.createProduct({
      name: productName,
      itemCode,
      category: categoryName,
      price: '2000',
      costPrice: '1500',
    })
    await productsPage.adjustStock(productName, '100')

    await customersPage.createCustomer({
      firstName: customerName,
      lastName: 'Test',
      phone: customerPhone,
      email: `${customerName.toLowerCase().replace(/\s+/g, '.')}@example.com`,
      district: 'Jaffna',
      street: '123 Main St',
      city: 'Jaffna City',
      postalCode: '40000',
    })

    await ordersPage.createAgentOrder({
      agentCode: agent.agentCode,
      customerPhone,
      productName,
      itemCode,
      quantity: '1',
    })
  })
})

import { test } from '@playwright/test'
import { CategoriesPage } from './pages/CategoriesPage'
import { ProductsPage } from './pages/ProductsPage'
import { CustomersPage } from './pages/CustomersPage'
import { OrdersPage } from './pages/OrdersPage'
import { DeliveryPage } from './pages/DeliveryPage'
import { loginAsAdmin, createDriver } from './fixtures/api'
import { uniqueName } from './utils'

test.describe('delivery workflow', () => {
  test.use({ storageState: 'e2e/.auth/admin.json' })

  test('admin can ship order and mark delivery as delivered', async ({ page, request }) => {
    const categoriesPage = new CategoriesPage(page)
    const productsPage = new ProductsPage(page)
    const customersPage = new CustomersPage(page)
    const ordersPage = new OrdersPage(page)
    const deliveryPage = new DeliveryPage(page)

    const categoryName = uniqueName('E2E Delivery Category')
    const productName = uniqueName('E2E Delivery Product')
    const itemCode = `E2E-DLV-${Date.now()}`
    const customerPhone = `07${Math.floor(10000000 + Math.random() * 89999999)}`
    const customerName = uniqueName('E2E Delivery Customer')
    const driverLicense = `L-${Date.now()}`

    // Seed a driver via API (faster than UI)
    await loginAsAdmin(request)
    await createDriver(request, {
      email: `e2e-driver-${Date.now()}@example.com`,
      firstName: uniqueName('E2E Driver'),
      lastName: 'Test',
      phoneNumber: `07${Math.floor(10000000 + Math.random() * 89999999)}`,
      licenseNumber: driverLicense,
    })

    // Create catalog and order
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
      email: `e2e.delivery.${Date.now()}@example.com`,
      district: 'Jaffna',
      street: '123 Main St',
      city: 'Jaffna City',
      postalCode: '40000',
    })

    await ordersPage.createDirectOrder({ customerPhone, productName, itemCode, quantity: '2' })

    // Advance order to SHIPPED so delivery is created
    await ordersPage.advanceOrderToShipped(customerPhone)

    // Assign driver and deliver
    await deliveryPage.goto()
    // Search by customer name since delivery cards display customer name, not phone
    await page.getByPlaceholder('Search orders, customers...').fill(customerName)
    const card = page.locator('[data-testid^="delivery-card-"]').filter({ hasText: customerName })
    await card.click()

    await deliveryPage.assignDriver(driverLicense)

    // Re-open the card after assignment (dialog closes on success)
    await page.getByPlaceholder('Search orders, customers...').fill(customerName)
    const assignedCard = page.locator('[data-testid^="delivery-card-"]').filter({ hasText: customerName })
    await assignedCard.click()

    await deliveryPage.markPickedUp()

    await page.getByPlaceholder('Search orders, customers...').fill(customerName)
    const pickedUpCard = page.locator('[data-testid^="delivery-card-"]').filter({ hasText: customerName })
    await pickedUpCard.click()
    await deliveryPage.markInTransit()

    await page.getByPlaceholder('Search orders, customers...').fill(customerName)
    const inTransitCard = page.locator('[data-testid^="delivery-card-"]').filter({ hasText: customerName })
    await inTransitCard.click()
    await deliveryPage.markDelivered()
  })
})

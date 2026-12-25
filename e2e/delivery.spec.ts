import { expect } from '@playwright/test'
import { test } from './fixtures/test'
import { createDriver, createTrip, seedCustomer, seedProduct, startTrip } from './fixtures/api'
import { OrdersPage } from './pages/OrdersPage'
import { DeliveryPage } from './pages/DeliveryPage'
import { uniqueName } from './utils'

test.describe('delivery workflow', () => {
  test.use({ storageState: 'e2e/.auth/admin.json' })

  test('admin can ship order and mark delivery as delivered', async ({ page, request }) => {
    const ordersPage = new OrdersPage(page)
    const deliveryPage = new DeliveryPage(page)

    const productName = uniqueName('E2E Delivery Product')
    const itemCode = `E2E-DLV-${Date.now()}`
    const customerPhone = `07${Math.floor(10000000 + Math.random() * 89999999)}`
    const customerName = uniqueName('E2E Delivery Customer')

    const driver = await createDriver(request, {
      email: `e2e-driver-${Date.now()}@example.com`,
      firstName: 'E2E',
      lastName: 'Driver',
      phoneNumber: `07${Math.floor(10000000 + Math.random() * 89999999)}`,
      licenseNumber: `L-${Date.now()}`,
    })
    await seedProduct(request, { name: productName, itemCode, category: uniqueName('E2E Delivery Category'), price: 1000 })
    await seedCustomer(request, { firstName: customerName, phone: customerPhone })

    await ordersPage.createDirectOrder({ customerPhone, productName, quantity: '2' })
    // Shipping the order is what creates its delivery
    await ordersPage.advanceOrderToShipped(customerPhone)
    const orderNumber = await ordersPage.orderNumberFor(customerPhone)

    // A driver gets the delivery through a trip
    const tripName = uniqueName('E2E Trip')
    const trip = await createTrip(request, tripName, driver.id)
    await deliveryPage.goto()
    await deliveryPage.openDeliveryCard(orderNumber)
    await deliveryPage.addToTrip(tripName)
    // The delivery is only "Assigned" once the trip starts
    await startTrip(request, trip.id)
    await expect(deliveryPage.column('Assigned').getByTestId(`delivery-card-${orderNumber}`)).toBeVisible()

    for (const [button, status] of [
      ['mark-picked-up-button', 'Picked up'],
      ['mark-in-transit-button', 'In transit'],
      ['mark-delivered-button', 'Delivered'],
    ]) {
      await deliveryPage.openDeliveryCard(orderNumber)
      await deliveryPage.move(button)
      await expect(deliveryPage.column(status).getByTestId(`delivery-card-${orderNumber}`)).toBeVisible()
    }
  })
})

import type { APIRequestContext } from '@playwright/test'
import { apiGet, apiPost, createDriver, createTrip, loginAsAdmin, seedCustomer, startTrip } from './api'
import { product, tag } from './seed'
import { APP_URL } from '../stack/config'

export const phone = () => `07${Math.floor(10000000 + Math.random() * 89999999)}`

export async function setStatus(request: APIRequestContext, orderId: string, ...statuses: string[]) {
  const headers = { Authorization: `Bearer ${await loginAsAdmin(request)}` }
  for (const status of statuses) {
    const response = await request.patch(`${APP_URL}/api/orders/${orderId}/status?status=${status}`, { headers })
    if (!response.ok()) throw new Error(`Could not set ${status}: ${response.status()} ${await response.text()}`)
  }
}

async function patch(request: APIRequestContext, path: string, data: unknown) {
  const headers = { Authorization: `Bearer ${await loginAsAdmin(request)}` }
  const response = await request.patch(`${APP_URL}/api${path}`, { headers, data })
  if (!response.ok()) throw new Error(`PATCH ${path} failed: ${response.status()} ${await response.text()}`)
}

/** Takes a new order all the way to the customer: shipped, on a driver's trip, delivered. */
export async function deliver(request: APIRequestContext, orderId: string) {
  await setStatus(request, orderId, 'CONFIRMED', 'PROCESSING', 'SHIPPED')
  const id = tag()
  const driver = await createDriver(request, {
    email: `e2e-driver-${id}@example.com`, firstName: 'E2E', lastName: 'Driver', phoneNumber: phone(), licenseNumber: `L-${id}`,
  })
  const trip = await createTrip(request, `Trip ${id}`, driver.id)
  await patch(request, `/trips/${trip.id}/orders`, { orderIdsToAdd: [orderId], orderIdsToRemove: [] })
  await startTrip(request, trip.id)
  for (const status of ['PICKED_UP', 'IN_TRANSIT', 'DELIVERED']) {
    await patch(request, `/deliveries/${orderId}/status`, { status })
  }
}

export const apiCancel = (request: APIRequestContext, orderId: string) =>
  patch(request, `/orders/${orderId}/cancel`, { refundChoice: 'REFUND' })

export const getOrder = (request: APIRequestContext, id: string) => apiGet(request, `/orders/${id}`)

/** A customer, a product with 100 in stock and a direct order for some of it, at LKR 1,000 each. */
export async function seedOrder(request: APIRequestContext, { quantity = 2, paymentMethod = 'COD' } = {}) {
  const customer = { phone: phone(), firstName: `Buyer ${tag()}` }
  const { id: customerId } = await seedCustomer(request, customer)
  const item = await product(request, 'Ordered')
  const order = await apiPost(request, '/orders', {
    customerPhoneNumber: customer.phone,
    paymentMethod,
    ...(paymentMethod === 'CASH' && { paidAmount: quantity * 1000 }),
    items: [{ productItemCode: item.itemCode, quantity }],
  }) as { id: string; orderNumber: string }
  return { ...order, customer: { ...customer, id: customerId }, product: item }
}

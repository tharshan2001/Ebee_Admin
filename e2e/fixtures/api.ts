import { APIRequestContext } from '@playwright/test'
import { ADMIN, APP_URL } from '../stack/config'

const baseURL = APP_URL
let cachedToken: string | null = null

export async function loginAsAdmin(request: APIRequestContext) {
  if (cachedToken) return cachedToken

  const response = await request.post(`${baseURL}/api/auth/login`, {
    data: { email: ADMIN.email, password: ADMIN.password },
  })
  if (!response.ok()) {
    throw new Error(`Admin login failed: ${response.status()}`)
  }

  cachedToken = (await response.json()).data?.token
  if (!cachedToken) {
    throw new Error('Login response did not include access token')
  }
  return cachedToken
}

function authHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
  }
}

export async function createDriver(request: APIRequestContext, data: {
  email: string
  firstName: string
  lastName: string
  phoneNumber: string
  licenseNumber: string
}) {
  const token = await loginAsAdmin(request)
  const response = await request.post(`${baseURL}/api/drivers`, {
    data,
    headers: authHeaders(token),
  })
  if (!response.ok()) {
    const body = await response.text()
    throw new Error(`Failed to create driver: ${response.status()} ${body}`)
  }
  return (await response.json()).data
}

/** Agents can't be created until a default commission exists, and a new database has none. */
export async function ensureDefaultCommission(request: APIRequestContext) {
  const token = await loginAsAdmin(request)
  const response = await request.put(`${baseURL}/api/commission-configs/default`, {
    // name and appliesTo are needed the first time: without them an empty database can't save it.
    data: { name: 'Default', commissionRate: 5, appliesTo: 'ALL' },
    headers: authHeaders(token),
  })
  if (!response.ok()) {
    throw new Error(`Failed to set default commission: ${response.status()} ${await response.text()}`)
  }
}

export async function createAgent(request: APIRequestContext, data: {
  email: string
  firstName: string
  lastName: string
  addressLine1: string
  addressLine2?: string
  city: string
  postalCode?: string
  district: string
  country?: string
  phoneNumber?: string
}) {
  await ensureDefaultCommission(request)
  const token = await loginAsAdmin(request)
  const formData = new FormData()
  formData.append('email', data.email)
  formData.append('firstName', data.firstName)
  formData.append('lastName', data.lastName)
  formData.append('addressLine1', data.addressLine1)
  if (data.addressLine2) formData.append('addressLine2', data.addressLine2)
  formData.append('city', data.city)
  if (data.postalCode) formData.append('postalCode', data.postalCode)
  formData.append('district', data.district)
  if (data.country) formData.append('country', data.country)
  if (data.phoneNumber) formData.append('phoneNumber', data.phoneNumber)

  const response = await request.post(`${baseURL}/api/agents`, {
    multipart: formData,
    headers: authHeaders(token),
  })
  if (!response.ok()) {
    const body = await response.text()
    throw new Error(`Failed to create agent: ${response.status()} ${body}`)
  }
  return (await response.json()).data
}

export async function getAvailableDrivers(request: APIRequestContext) {
  const token = await loginAsAdmin(request)
  const response = await request.get(`${baseURL}/api/drivers/available`, {
    headers: authHeaders(token),
  })
  if (!response.ok()) {
    throw new Error(`Failed to fetch available drivers: ${response.status()}`)
  }
  return (await response.json()).data || []
}

async function post(request: APIRequestContext, path: string, body: { data?: unknown; multipart?: Record<string, string> }) {
  const token = await loginAsAdmin(request)
  const response = await request.post(`${baseURL}/api${path}`, { ...body, headers: authHeaders(token) })
  if (!response.ok()) {
    throw new Error(`POST ${path} failed: ${response.status()} ${await response.text()}`)
  }
  return (await response.json()).data
}

/** A category and a product in it, with stock: what an order test needs before it starts. */
export async function seedProduct(request: APIRequestContext, data: {
  name: string
  itemCode: string
  category: string
  price: number
  stock?: number
  maxDiscount?: { type: 'PERCENTAGE' | 'FIXED'; value: number }
}) {
  await post(request, '/categories', { data: { name: data.category } })
  const product = await post(request, '/products', {
    multipart: {
      name: data.name,
      itemCode: data.itemCode,
      category: data.category,
      price: String(data.price),
      ...(data.maxDiscount && {
        maxDiscountType: data.maxDiscount.type,
        maxDiscountValue: String(data.maxDiscount.value),
      }),
    },
  })
  await post(request, '/inventory/adjust', {
    data: { productId: product.id, quantityChange: data.stock ?? 100, movementType: 'IN', unitCost: data.price * 0.7, notes: 'E2E opening stock' },
  })
  return product as { id: string; name: string; itemCode: string }
}

export async function seedCustomer(request: APIRequestContext, data: { firstName: string; phone: string }) {
  return post(request, '/customers', {
    data: {
      firstName: data.firstName,
      lastName: 'Test',
      phoneNumber: data.phone,
      address: { street: '123 Main St', city: 'Jaffna City', district: 'Jaffna', postalCode: '40000', country: 'Sri Lanka' },
    },
  }) as Promise<{ id: string }>
}

export async function createTrip(request: APIRequestContext, name: string, driverId: string) {
  const today = new Date().toISOString().slice(0, 10)
  return post(request, '/trips', { data: { name, driverId, startDate: today, endDate: today } })
}

export async function startTrip(request: APIRequestContext, tripId: string) {
  const token = await loginAsAdmin(request)
  const response = await request.patch(`${baseURL}/api/trips/${tripId}/start`, { headers: authHeaders(token) })
  if (!response.ok()) {
    throw new Error(`Failed to start trip: ${response.status()} ${await response.text()}`)
  }
}

export async function apiPost(request: APIRequestContext, path: string, data: unknown) {
  return post(request, path, { data })
}

export async function apiGet(request: APIRequestContext, path: string) {
  const token = await loginAsAdmin(request)
  const response = await request.get(`${baseURL}/api${path}`, { headers: authHeaders(token) })
  if (!response.ok()) {
    throw new Error(`GET ${path} failed: ${response.status()} ${await response.text()}`)
  }
  return (await response.json()).data
}

export async function stockOf(request: APIRequestContext, productId: string): Promise<number> {
  return Number((await apiGet(request, `/products/${productId}`)).inventory?.quantity ?? 0)
}

import { APIRequestContext } from '@playwright/test'

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:5173'
let cachedToken: string | null = null

export async function loginAsAdmin(request: APIRequestContext) {
  const email = process.env.E2E_ADMIN_EMAIL
  const password = process.env.E2E_ADMIN_PASSWORD

  if (!email || !password) {
    throw new Error('E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD must be set')
  }

  if (cachedToken) {
    return cachedToken
  }

  const response = await request.post(`${baseURL}/api/auth/login`, {
    data: { email, password },
  })

  if (!response.ok()) {
    throw new Error(`Admin login failed: ${response.status()}`)
  }

  const body = await response.json()
  cachedToken = body.data?.token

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

export async function cleanupTestData(request: APIRequestContext) {
  const token = await loginAsAdmin(request)

  // Delete categories that match E2E prefix
  const categoriesRes = await request.get(`${baseURL}/api/categories`)
  if (categoriesRes.ok()) {
    const categories = (await categoriesRes.json()).data || []
    for (const category of categories) {
      if (category.name?.startsWith('E2E')) {
        await request.delete(`${baseURL}/api/categories/${category.id}`, {
          headers: authHeaders(token),
        })
      }
    }
  }

  // Delete customers that match E2E prefix
  const customersRes = await request.get(`${baseURL}/api/customers`, {
    headers: authHeaders(token),
  })
  if (customersRes.ok()) {
    const customers = (await customersRes.json()).data?.content || []
    for (const customer of customers) {
      if (customer.firstName?.startsWith('E2E')) {
        await request.delete(`${baseURL}/api/customers/${customer.id}`, {
          headers: authHeaders(token),
        })
      }
    }
  }

  // Delete products that match E2E prefix
  const productsRes = await request.get(`${baseURL}/api/products`, {
    headers: authHeaders(token),
  })
  if (productsRes.ok()) {
    const products = (await productsRes.json()).data?.content || []
    for (const product of products) {
      if (product.name?.startsWith('E2E')) {
        await request.delete(`${baseURL}/api/products/${product.id}`, {
          headers: authHeaders(token),
        })
      }
    }
  }

  // Delete drivers that match E2E prefix
  const driversRes = await request.get(`${baseURL}/api/drivers`, {
    headers: authHeaders(token),
  })
  if (driversRes.ok()) {
    const drivers = (await driversRes.json()).data || []
    for (const driver of drivers) {
      if (driver.firstName?.startsWith('E2E')) {
        await request.delete(`${baseURL}/api/drivers/${driver.id}`, {
          headers: authHeaders(token),
        })
      }
    }
  }

  // Delete agents that match E2E prefix
  const agentsRes = await request.get(`${baseURL}/api/agents?size=100`, {
    headers: authHeaders(token),
  })
  if (agentsRes.ok()) {
    const agents = (await agentsRes.json()).data?.content || []
    for (const agent of agents) {
      if (agent.firstName?.startsWith('E2E')) {
        await request.delete(`${baseURL}/api/agents/${agent.id}`, {
          headers: authHeaders(token),
        })
      }
    }
  }
}

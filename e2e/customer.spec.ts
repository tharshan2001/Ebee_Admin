import { expect } from '@playwright/test'
import { test } from './fixtures/test'
import { CustomersPage } from './pages/CustomersPage'
import { uniqueName } from './utils'

test.describe('customer workflow', () => {
  test.use({ storageState: 'e2e/.auth/admin.json' })

  test('admin can create and search customer', async ({ page }) => {
    const customersPage = new CustomersPage(page)

    const customerPhone = `07${Math.floor(10000000 + Math.random() * 89999999)}`
    const customerName = uniqueName('E2E Customer')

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

    await page.getByTestId('customer-search-input').fill(customerPhone)
    await expect(page.getByText(customerPhone)).toBeVisible()
  })
})

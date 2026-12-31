import { expect } from '@playwright/test'
import { test } from './fixtures/test'
import { apiGet, seedCustomer } from './fixtures/api'
import { phone, seedOrder } from './fixtures/orders'
import { tag } from './fixtures/seed'
import { CustomersPage } from './pages/CustomersPage'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

test('a customer can be added and edited', async ({ page }) => {
  const customer = { firstName: `Nila ${tag()}`, lastName: 'Test', phone: phone() }
  await new CustomersPage(page).createCustomer({ ...customer, email: `nila-${tag()}@example.com`, district: 'Jaffna', street: '1 Main St', city: 'Jaffna', postalCode: '40000' })

  await page.getByTestId('customer-search-input').fill(customer.phone)
  await page.getByRole('row').filter({ hasText: customer.phone }).getByRole('button', { name: 'Open' }).click()
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByTestId('customer-city').fill('Nallur')
  await page.getByTestId('customer-submit').click()
  await expectToast(page, `${customer.firstName} Test updated`)
})

test('a customer can be added without a last name', async ({ page }) => {
  const customer = { firstName: `Solo ${tag()}`, lastName: '', phone: phone() }
  await new CustomersPage(page).createCustomer({ ...customer, email: `solo-${tag()}@example.com`, district: 'Jaffna', street: '1 Main St', city: 'Jaffna', postalCode: '40000' })
})

test('the form needs a 10 digit phone and a district', async ({ page }) => {
  await page.goto('/customers')
  await page.getByTestId('add-customer-button').click()
  await page.getByTestId('customer-first-name').fill('Short')
  await page.getByTestId('customer-last-name').fill('Phone')
  await page.getByTestId('customer-phone').fill('12345')
  await page.getByTestId('customer-submit').click()
  await expectToast(page, 'Phone must be 10 digits')

  await page.getByTestId('customer-phone').fill(phone())
  await page.getByTestId('customer-submit').click()
  await expectToast(page, 'District is required')
})

test('a phone number can belong to one customer only', async ({ page, request }) => {
  const existing = phone()
  await seedCustomer(request, { firstName: `First ${tag()}`, phone: existing })

  await page.goto('/customers')
  await page.getByTestId('add-customer-button').click()
  await page.getByTestId('customer-first-name').fill('Second')
  await page.getByTestId('customer-last-name').fill('Person')
  await page.getByTestId('customer-phone').fill(existing)
  await page.getByTestId('customer-district').click()
  await page.getByRole('option', { name: 'Jaffna' }).click()
  await page.getByTestId('customer-submit').click()
  await expect(page.locator('[data-sonner-toast]').filter({ hasText: /already|exists/i })).toBeVisible()
})

test('a customer page shows what they owe, and a payment clears it', async ({ page, request }) => {
  const order = await seedOrder(request, { quantity: 3 })

  await page.goto(`/customers/${order.customer.id}`)
  await expect(page.getByRole('main')).toContainText('3,000.00')
  await expect(page.getByRole('main')).toContainText(order.orderNumber)

  await page.getByRole('button', { name: 'Pay', exact: true }).first().click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Payment Amount').fill('3000')
  await dialog.getByRole('button', { name: /pay|record/i }).last().click()
  await expectToast(page, /3,000\.00 recorded/)
  expect((await apiGet(request, `/orders/${order.id}`)).paymentStatus).toBe('PAID')
})

test('all of a customer\'s orders are on their orders page', async ({ page, request }) => {
  const order = await seedOrder(request)

  await page.goto(`/customers/${order.customer.id}`)
  await page.getByRole('button', { name: 'View All' }).click()
  await expect(page).toHaveURL(`/customers/${order.customer.id}/orders`)
  await expect(page.getByRole('main')).toContainText(order.orderNumber)
})

test('a customer\'s advance can be adjusted', async ({ page, request }) => {
  const customer = await seedCustomer(request, { firstName: `Advance ${tag()}`, phone: phone() })

  await page.goto(`/customers/${customer.id}`)
  await page.getByRole('button', { name: 'Adjust', exact: true }).click()
  await page.getByLabel('Amount', { exact: true }).fill('750')
  await page.getByLabel('Description').fill('Paid ahead at the shop')
  await page.getByRole('dialog').getByRole('button', { name: /adjust|save/i }).last().click()
  await expectToast(page, 'Advance balance adjusted')
  await expect(page.getByRole('main')).toContainText('750.00')
})

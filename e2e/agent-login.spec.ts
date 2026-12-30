import { expect } from '@playwright/test'
import { test } from './fixtures/test'
import { phone } from './fixtures/orders'
import { product, tag } from './fixtures/seed'
import { CustomersPage } from './pages/CustomersPage'
import { OrdersPage } from './pages/OrdersPage'

test.describe('as agent', () => {
  test.use({ storageState: 'e2e/.auth/agent.json' })

  test('orders, commissions and a new order open without being refused anything', async ({ page }) => {
    const refused: string[] = []
    page.on('response', r => { if (r.status() === 403) refused.push(r.url()) })
    for (const [path, says] of [['/orders', 'Create Order'], ['/commissions', 'Total Paid'], ['/orders/quick', 'Who is it for?'], ['/expenses', 'New Expense'], ['/customers', 'Add Customer']]) {
      await page.goto(path)
      await expect(page.getByRole('main')).toContainText(says, { ignoreCase: true })
      await page.waitForLoadState('networkidle')
    }
    expect(refused).toEqual([])
  })

  test('an order placed by an agent is in their name and on their list', async ({ page, request }) => {
    const refused: string[] = []
    page.on('response', r => { if (r.status() === 403) refused.push(r.url()) })
    const customer = { phone: phone(), firstName: `Buyer ${tag()}` }
    // Agents sell to the customers they added themselves.
    await new CustomersPage(page).createCustomer({ ...customer, lastName: 'Test', email: `buyer-${tag()}@example.com`, district: 'Jaffna', street: '1 Main St', city: 'Jaffna', postalCode: '40000' })
    await page.getByRole('row').filter({ hasText: customer.phone }).getByRole('button', { name: 'Open' }).click()
    await expect(page.getByRole('main')).toContainText('No orders yet')
    const item = await product(request, 'Agent sale')
    const orders = new OrdersPage(page)
    await orders.createOwnOrder({ customerPhone: customer.phone, productName: item.name, quantity: '1', paymentMethod: 'COD' })
    await orders.goto('/orders')
    await expect(orders.row(customer.phone)).toBeVisible()
    // Moving an order on is for admins.
    await expect(page.getByTestId('row-confirm-button')).toHaveCount(0)
    await expect(page.getByTestId('row-cancel-button')).toHaveCount(0)

    await page.getByRole('textbox', { name: 'Search orders' }).fill('no such order')
    await expect(orders.row(customer.phone)).toHaveCount(0)
    await page.getByRole('textbox', { name: 'Search orders' }).fill(customer.phone)
    await expect(orders.row(customer.phone)).toBeVisible()

    await orders.row(customer.phone).getByTestId('view-order-button').click()
    await expect(page.getByRole('main')).toContainText('Agent order')
    await page.waitForLoadState('networkidle')
    expect(refused).toEqual([])
  })
})

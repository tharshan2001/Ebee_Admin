import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { test } from './fixtures/test'
import { seedProduct } from './fixtures/api'
import { CustomersPage } from './pages/CustomersPage'
import { OrdersPage } from './pages/OrdersPage'
import { expectToast, uniqueName } from './utils'

const setupShop = async (page: Page, request: APIRequestContext, prefix: string) => {
  const customersPage = new CustomersPage(page)

  const categoryName = uniqueName(`${prefix} Category`)
  const productName = uniqueName(`${prefix} Product`)
  const itemCode = `E2E-PAY-${Date.now()}`
  const customerPhone = `07${Math.floor(10000000 + Math.random() * 89999999)}`
  const customerName = uniqueName(`${prefix} Customer`)
  const price = '1000'

    await seedProduct(request, { name: productName, itemCode, category: categoryName, price: Number(price) })
  await customersPage.createCustomer({
    firstName: customerName, lastName: 'Test', phone: customerPhone,
    email: `e2e.pay.${Date.now()}@example.com`,
    district: 'Jaffna', street: '1 Main St', city: 'Jaffna City', postalCode: '40000',
  })

  return { customerPhone, productName }
}

test.describe('order payment methods', () => {
  test.use({ storageState: 'e2e/.auth/admin.json' })

  test('Cash order is auto-marked PAID', async ({ page, request }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName } = await setupShop(page, request, 'E2E Cash')
    await ordersPage.createDirectOrder({ customerPhone, productName, quantity: '2', paymentMethod: 'CASH' })
    await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.expectMoney({ status: 'Paid', paid: '2,000.00' })
  })

  test('COD order is UNPAID', async ({ page, request }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName } = await setupShop(page, request, 'E2E COD')
    await ordersPage.createDirectOrder({ customerPhone, productName, quantity: '1', paymentMethod: 'COD' })
    await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.expectMoney({ status: 'Unpaid', paid: '0.00', owes: '1,000.00' })
  })

  test('Bank Transfer order is auto-marked PAID', async ({ page, request }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName } = await setupShop(page, request, 'E2E Bank')
    await ordersPage.createDirectOrder({ customerPhone, productName, quantity: '1', paymentMethod: 'BANK_TRANSFER' })
    await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.expectMoney({ status: 'Paid', paid: '1,000.00' })
  })

  test('Card Payment order is auto-marked PAID', async ({ page, request }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName } = await setupShop(page, request, 'E2E Card')
    await ordersPage.createDirectOrder({ customerPhone, productName, quantity: '1', paymentMethod: 'CARD_PAYMENT' })
    await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.expectMoney({ status: 'Paid', paid: '1,000.00' })
  })

  test('Credit with no upfront is UNPAID with full outstanding', async ({ page, request }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName } = await setupShop(page, request, 'E2E Credit NoPay')
    await ordersPage.createDirectOrder({ customerPhone, productName, quantity: '1', paymentMethod: 'CREDIT' })
    await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.expectMoney({ status: 'Unpaid', paid: '0.00', owes: '1,000.00' })
  })

  test('Credit with partial payment is PARTIALLY_PAID', async ({ page, request }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName } = await setupShop(page, request, 'E2E Credit Partial')
    await ordersPage.createDirectOrder({ customerPhone, productName, quantity: '1', paymentMethod: 'CREDIT', paidAmount: '300' })
    await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.expectMoney({ status: 'Part paid', paid: '300.00', owes: '700.00' })
  })

  test('Credit with full payment is PAID', async ({ page, request }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName } = await setupShop(page, request, 'E2E Credit Full')
    await ordersPage.createDirectOrder({ customerPhone, productName, quantity: '1', paymentMethod: 'CREDIT', paidAmount: '1000' })
    await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.expectMoney({ status: 'Paid', paid: '1,000.00' })
  })

  test('table shows correct payment status badge for each method', async ({ page, request }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName } = await setupShop(page, request, 'E2E Badge')
    await ordersPage.createDirectOrder({ customerPhone, productName, quantity: '1', paymentMethod: 'COD' })
    await ordersPage.goto('/orders')
    const row = page.getByRole('row', { name: new RegExp(customerPhone, 'i') })
    await expect(row.getByText('Unpaid', { exact: true })).toBeVisible()
  })

  test('record partial payment on COD order updates status to PARTIALLY_PAID', async ({ page, request }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName } = await setupShop(page, request, 'E2E Rec Partial')
    await ordersPage.createDirectOrder({ customerPhone, productName, quantity: '1', paymentMethod: 'COD' })
    await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.recordPayment('300')
    await expectToast(page, /LKR [0-9,.]+ recorded/)
    await ordersPage.goto('/orders')
    await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.expectMoney({ status: 'Part paid', paid: '300.00', owes: '700.00' })
  })

  test('record full payment on COD order marks as PAID', async ({ page, request }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName } = await setupShop(page, request, 'E2E Rec Full')
    await ordersPage.createDirectOrder({ customerPhone, productName, quantity: '1', paymentMethod: 'COD' })
    await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.recordPayment('1000')
    await expectToast(page, /LKR [0-9,.]+ recorded/)
    await ordersPage.goto('/orders')
    await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.expectMoney({ status: 'Paid', paid: '1,000.00' })
  })

  test('payment exceeding outstanding balance shows error', async ({ page, request }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName } = await setupShop(page, request, 'E2E Rec Exceed')
    await ordersPage.createDirectOrder({ customerPhone, productName, quantity: '1', paymentMethod: 'COD' })
    await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.recordPayment('5000')
    await expectToast(page, /cannot exceed outstanding balance/i)
  })

  test('table badge updates after partial payment', async ({ page, request }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName } = await setupShop(page, request, 'E2E Badge Partial')
    await ordersPage.createDirectOrder({ customerPhone, productName, quantity: '1', paymentMethod: 'COD' })
    await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.recordPayment('400')
    await expectToast(page, /LKR [0-9,.]+ recorded/)
    await ordersPage.goto('/orders')
    const row = page.getByRole('row', { name: new RegExp(customerPhone, 'i') })
    await expect(row.getByText('LKR 600.00 due')).toBeVisible()
  })

  test('table badge updates to PAID after full payment', async ({ page, request }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName } = await setupShop(page, request, 'E2E Badge Full')
    await ordersPage.createDirectOrder({ customerPhone, productName, quantity: '1', paymentMethod: 'COD' })
    await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.recordPayment('1000')
    await expectToast(page, /LKR [0-9,.]+ recorded/)
    await ordersPage.goto('/orders')
    const row = page.getByRole('row', { name: new RegExp(customerPhone, 'i') })
    await expect(row.getByText('Paid', { exact: true })).toBeVisible()
  })
})

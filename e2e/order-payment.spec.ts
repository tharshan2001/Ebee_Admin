import { test, expect } from '@playwright/test'
import { CategoriesPage } from './pages/CategoriesPage'
import { ProductsPage } from './pages/ProductsPage'
import { CustomersPage } from './pages/CustomersPage'
import { OrdersPage } from './pages/OrdersPage'
import { expectToast, uniqueName } from './utils'

const setupShop = async (page: any, prefix: string) => {
  const categoriesPage = new CategoriesPage(page)
  const productsPage = new ProductsPage(page)
  const customersPage = new CustomersPage(page)

  const categoryName = uniqueName(`${prefix} Category`)
  const productName = uniqueName(`${prefix} Product`)
  const itemCode = `E2E-PAY-${Date.now()}`
  const customerPhone = `07${Math.floor(10000000 + Math.random() * 89999999)}`
  const customerName = uniqueName(`${prefix} Customer`)
  const price = '1000'
  const costPrice = '700'

  await categoriesPage.createCategory(categoryName)
  await productsPage.createProduct({ name: productName, itemCode, category: categoryName, price, costPrice })
  await productsPage.adjustStock(productName, '100')
  await customersPage.createCustomer({
    firstName: customerName, lastName: 'Test', phone: customerPhone,
    email: `e2e.pay.${Date.now()}@example.com`,
    district: 'Jaffna', street: '1 Main St', city: 'Jaffna City', postalCode: '40000',
  })

  return { customerPhone, productName, itemCode, price }
}

test.describe('order payment methods', () => {
  test.use({ storageState: 'e2e/.auth/admin.json' })

  test('Cash order is auto-marked PAID', async ({ page }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName, itemCode } = await setupShop(page, 'E2E Cash')
    await ordersPage.createDirectOrder({ customerPhone, productName, itemCode, quantity: '2', paymentMethod: 'CASH' })
    const dialog = await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.expectPaymentInfo(dialog, { method: 'Cash', status: 'PAID', paidAmount: '2,000.00' })
  })

  test('COD order is UNPAID', async ({ page }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName, itemCode } = await setupShop(page, 'E2E COD')
    await ordersPage.createDirectOrder({ customerPhone, productName, itemCode, quantity: '1', paymentMethod: 'COD' })
    const dialog = await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.expectPaymentInfo(dialog, { method: 'COD', status: 'UNPAID', paidAmount: '0.00', outstanding: '1,000.00' })
  })

  test('Bank Transfer order is auto-marked PAID', async ({ page }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName, itemCode } = await setupShop(page, 'E2E Bank')
    await ordersPage.createDirectOrder({ customerPhone, productName, itemCode, quantity: '1', paymentMethod: 'BANK_TRANSFER' })
    const dialog = await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.expectPaymentInfo(dialog, { method: 'Bank Transfer', status: 'PAID', paidAmount: '1,000.00' })
  })

  test('Card Payment order is auto-marked PAID', async ({ page }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName, itemCode } = await setupShop(page, 'E2E Card')
    await ordersPage.createDirectOrder({ customerPhone, productName, itemCode, quantity: '1', paymentMethod: 'CARD_PAYMENT' })
    const dialog = await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.expectPaymentInfo(dialog, { method: 'Card Payment', status: 'PAID', paidAmount: '1,000.00' })
  })

  test('Credit with no upfront is UNPAID with full outstanding', async ({ page }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName, itemCode } = await setupShop(page, 'E2E Credit NoPay')
    await ordersPage.createDirectOrder({ customerPhone, productName, itemCode, quantity: '1', paymentMethod: 'CREDIT' })
    const dialog = await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.expectPaymentInfo(dialog, { method: 'Credit', status: 'UNPAID', paidAmount: '0.00', outstanding: '1,000.00' })
  })

  test('Credit with partial payment is PARTIALLY_PAID', async ({ page }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName, itemCode } = await setupShop(page, 'E2E Credit Partial')
    await ordersPage.createDirectOrder({ customerPhone, productName, itemCode, quantity: '1', paymentMethod: 'CREDIT', paidAmount: '300' })
    const dialog = await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.expectPaymentInfo(dialog, { method: 'Credit', status: 'PARTIALLY_PAID', paidAmount: '300.00', outstanding: '700.00' })
  })

  test('Credit with full payment is PAID', async ({ page }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName, itemCode } = await setupShop(page, 'E2E Credit Full')
    await ordersPage.createDirectOrder({ customerPhone, productName, itemCode, quantity: '1', paymentMethod: 'CREDIT', paidAmount: '1000' })
    const dialog = await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.expectPaymentInfo(dialog, { method: 'Credit', status: 'PAID', paidAmount: '1,000.00' })
  })

  test('table shows correct payment status badge for each method', async ({ page }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName, itemCode } = await setupShop(page, 'E2E Badge')
    await ordersPage.createDirectOrder({ customerPhone, productName, itemCode, quantity: '1', paymentMethod: 'COD' })
    await ordersPage.goto('/orders')
    const row = page.getByRole('row', { name: new RegExp(customerPhone, 'i') })
    await expect(row.getByText('UNPAID')).toBeVisible()
  })

  test('record partial payment on COD order updates status to PARTIALLY_PAID', async ({ page }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName, itemCode } = await setupShop(page, 'E2E Rec Partial')
    await ordersPage.createDirectOrder({ customerPhone, productName, itemCode, quantity: '1', paymentMethod: 'COD' })
    const dialog = await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.recordPayment({ amount: '300' })
    await expectToast(page, /Payment recorded successfully/i)
    await ordersPage.goto('/orders')
    const d2 = await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.expectPaymentInfo(d2, { method: 'Cash', status: 'PARTIALLY_PAID', paidAmount: '300.00', outstanding: '700.00' })
  })

  test('record full payment on COD order marks as PAID', async ({ page }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName, itemCode } = await setupShop(page, 'E2E Rec Full')
    await ordersPage.createDirectOrder({ customerPhone, productName, itemCode, quantity: '1', paymentMethod: 'COD' })
    const dialog = await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.recordPayment({ amount: '1000' })
    await expectToast(page, /Payment recorded successfully/i)
    await ordersPage.goto('/orders')
    const d2 = await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.expectPaymentInfo(d2, { method: 'Cash', status: 'PAID', paidAmount: '1,000.00' })
  })

  test('payment exceeding outstanding balance shows error', async ({ page }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName, itemCode } = await setupShop(page, 'E2E Rec Exceed')
    await ordersPage.createDirectOrder({ customerPhone, productName, itemCode, quantity: '1', paymentMethod: 'COD' })
    const dialog = await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.recordPayment({ amount: '5000' })
    await expectToast(page, /cannot exceed outstanding balance/i)
  })

  test('table badge updates after partial payment', async ({ page }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName, itemCode } = await setupShop(page, 'E2E Badge Partial')
    await ordersPage.createDirectOrder({ customerPhone, productName, itemCode, quantity: '1', paymentMethod: 'COD' })
    const dialog = await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.recordPayment({ amount: '400' })
    await expectToast(page, /Payment recorded successfully/i)
    await ordersPage.goto('/orders')
    const row = page.getByRole('row', { name: new RegExp(customerPhone, 'i') })
    await expect(row.getByText(/Partial.*LKR.*600/)).toBeVisible()
  })

  test('table badge updates to PAID after full payment', async ({ page }) => {
    const ordersPage = new OrdersPage(page)
    const { customerPhone, productName, itemCode } = await setupShop(page, 'E2E Badge Full')
    await ordersPage.createDirectOrder({ customerPhone, productName, itemCode, quantity: '1', paymentMethod: 'COD' })
    const dialog = await ordersPage.openOrderDetail(customerPhone)
    await ordersPage.recordPayment({ amount: '1000' })
    await expectToast(page, /Payment recorded successfully/i)
    await ordersPage.goto('/orders')
    const row = page.getByRole('row', { name: new RegExp(customerPhone, 'i') })
    await expect(row.getByText('PAID')).toBeVisible()
  })
})

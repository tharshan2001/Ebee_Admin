import { expect, type Page } from '@playwright/test'
import { BasePage } from './BasePage'
import { testFiles } from '../fixtures/files'

type Method = 'CASH' | 'COD' | 'BANK_TRANSFER' | 'CREDIT' | 'CARD_PAYMENT'

const METHOD_LABELS: Record<Method, string> = {
  CASH: 'Cash', COD: 'COD', BANK_TRANSFER: 'Bank Transfer', CREDIT: 'Credit', CARD_PAYMENT: 'Card Payment',
}

interface OrderData {
  customerPhone: string
  productName: string
  quantity: string
  discount?: { type: 'PERCENTAGE' | 'FIXED'; value: string }
  paymentMethod?: Method
  paidAmount?: string
}

/** The test stack has no file storage, so the slip upload is answered here; the order itself is real. */
async function fakeProofUpload(page: Page) {
  await page.route('**/api/uploads/payment-proof', route => route.fulfill({
    json: { success: true, message: 'ok', data: { url: 'https://storage.invalid/e2e-slip.pdf' } },
  }))
}

export class OrdersPage extends BasePage {
  async createDirectOrder(data: OrderData) {
    await this.openOrderForm()
    await this.clickByTestId('direct-order-toggle')
    await this.fillOrder(data)
  }

  /** Signed in as an agent, who is not asked whose order it is. */
  async createOwnOrder(data: OrderData) {
    await this.openOrderForm()
    await this.fillOrder(data)
  }

  async createAgentOrder(data: OrderData & { agentCode: string }) {
    await this.openOrderForm()
    // Agent mode is the default.
    await this.fillByTestId('agent-search-input', data.agentCode)
    await this.page.getByRole('option', { name: new RegExp(data.agentCode) }).click()
    await this.fillOrder(data)
  }

  private async openOrderForm() {
    await this.goto('/orders')
    await this.clickByTestId('create-order-button')
    await expect(this.page).toHaveURL(/\/orders\/quick/)
  }

  private async fillOrder(data: OrderData) {
    await this.fillByTestId('customer-search-input', data.customerPhone)
    await this.page.getByRole('option', { name: new RegExp(data.customerPhone) }).click()

    const method = data.paymentMethod ?? 'CASH'
    await this.clickByTestId('payment-method-select')
    await this.page.getByRole('option', { name: METHOD_LABELS[method], exact: true }).click()
    if (method === 'BANK_TRANSFER' || method === 'CARD_PAYMENT') {
      await fakeProofUpload(this.page)
      await this.page.locator('input[type="file"]').setInputFiles(testFiles.receipt)
    }
    if (data.paidAmount !== undefined) await this.fillByTestId('paid-amount-input', data.paidAmount)
    if (method === 'CREDIT' && data.paidAmount !== undefined) {
      await this.clickByTestId('paid-method-select')
      await this.page.getByRole('option', { name: 'Cash', exact: true }).click()
    }

    await this.page.getByLabel('Search products or combos').fill(data.productName)
    await this.page.getByRole('option', { name: new RegExp(data.productName) }).click()
    await this.page.getByLabel('Quantity', { exact: true }).fill(data.quantity)

    if (data.discount) {
      await this.page.getByRole('button', { name: 'Discount', exact: true }).click()
      const popover = this.page.getByRole('dialog')
      if (data.discount.type === 'FIXED') {
        await popover.getByRole('combobox').click()
        await this.page.getByRole('option', { name: 'Fixed LKR' }).click()
      }
      await popover.getByPlaceholder('Value').fill(data.discount.value)
      await this.page.keyboard.press('Escape')
    }

    await this.clickByTestId('create-order-submit')
    await expect(this.page).toHaveURL(/\/orders(\?|$)/, { timeout: 10_000 })
  }

  row(customerPhone: string) {
    return this.page.getByRole('row', { name: new RegExp(customerPhone) })
  }

  async advanceOrderToShipped(customerPhone: string) {
    await this.goto('/orders')
    for (const step of ['row-confirm-button', 'row-process-button', 'row-ship-button']) {
      await this.row(customerPhone).getByTestId(step).click()
      await this.clickByTestId('order-confirm-status')
      await expect(this.page.getByTestId('order-confirm-status')).toHaveCount(0)
    }
  }

  async orderNumberFor(customerPhone: string) {
    await this.goto('/orders')
    const label = await this.row(customerPhone).getByTestId('view-order-button').getAttribute('aria-label')
    return label!.replace('View order ', '')
  }

  /** Opens the order's page and returns its id. */
  async openOrderDetail(customerPhone: string) {
    await this.goto('/orders')
    await this.row(customerPhone).getByTestId('view-order-button').click()
    await expect(this.page).toHaveURL(/\/orders\/[0-9a-f-]{36}/)
    await expect(this.page.getByTestId('order-payment-summary')).toBeVisible()
    return this.page.url().match(/orders\/([0-9a-f-]{36})/)![1]
  }

  /** The "Money" panel of the open order. */
  async expectMoney(expected: { status: string; paid: string; owes?: string }) {
    const money = this.page.getByTestId('order-payment-summary')
    await expect(money.getByTestId('payment-status')).toHaveText(expected.status)
    await expect(money.getByTestId('amount-paid')).toContainText(`LKR ${expected.paid}`)
    if (expected.owes) await expect(money.getByTestId('amount-owed')).toHaveText(`LKR ${expected.owes}`)
    else await expect(money.getByText('Nothing owed')).toBeVisible()
  }

  async recordPayment(amount: string) {
    await this.clickByTestId('header-record-payment')
    const dialog = this.page.getByRole('dialog')
    await dialog.getByLabel(/^Amount/).fill(amount)
    await dialog.getByRole('button', { name: 'Record Payment' }).click()
  }
}

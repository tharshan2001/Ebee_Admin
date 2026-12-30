import { expect, type Page } from '@playwright/test'
import { BasePage } from './BasePage'
import { testFiles } from '../fixtures/files'

type Method = 'CASH' | 'COD' | 'BANK_TRANSFER' | 'CREDIT' | 'CARD_PAYMENT'

const WAY_LABELS = { CASH: 'Cash', BANK_TRANSFER: 'Bank transfer', CARD_PAYMENT: 'Card' }

interface OrderData {
  customerPhone: string
  productName: string
  quantity: string
  /** The admin's extra discount, in the unit of the product's limit. */
  discount?: string
  billDiscount?: { amount: string; reason: string }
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
    await this.pickAgent('No agent')
    await this.fillOrder(data)
  }

  /** Signed in as an agent, who is not asked whose order it is. */
  async createOwnOrder(data: OrderData) {
    await this.openOrderForm()
    await this.fillOrder(data)
  }

  async createAgentOrder(data: OrderData & { agentCode: string }) {
    await this.openOrderForm()
    await this.pickAgent(data.agentCode)
    await this.fillOrder(data)
  }

  private async pickAgent(text: string) {
    await this.fillByTestId('agent-search-input', text)
    await this.page.getByRole('option', { name: new RegExp(text) }).click()
  }

  private async openOrderForm() {
    await this.goto('/orders')
    await this.clickByTestId('create-order-button')
    await expect(this.page).toHaveURL(/\/orders\/quick/)
  }

  private async fillOrder(data: OrderData) {
    await this.fillByTestId('customer-search-input', data.customerPhone)
    await this.page.getByRole('option', { name: new RegExp(data.customerPhone) }).click()

    await this.page.getByLabel('Search products or combos').fill(data.productName)
    await this.page.getByRole('option', { name: new RegExp(data.productName) }).click()
    await this.page.getByLabel(`Quantity of ${data.productName}`).fill(data.quantity)
    if (data.discount) {
      await this.page.getByRole('button', { name: 'Add discount' }).click()
      await this.page.getByLabel(`Extra discount for ${data.productName}`).fill(data.discount)
      await this.page.getByRole('button', { name: 'Apply', exact: true }).click()
    }
    if (data.billDiscount) {
      await this.page.getByRole('button', { name: 'Add bill discount' }).click()
      await this.page.getByLabel('Bill discount (LKR)').fill(data.billDiscount.amount)
      await this.page.getByLabel('Reason').fill(data.billDiscount.reason)
      await this.page.getByRole('button', { name: 'Apply', exact: true }).click()
    }

    const method = data.paymentMethod ?? 'CASH'
    if (method === 'COD') {
      await this.clickByTestId('pay-delivery')
    } else if (method === 'CREDIT') {
      await this.clickByTestId('pay-credit')
      if (data.paidAmount !== undefined) {
        await this.page.getByRole('button', { name: 'Customer is paying part of it now' }).click()
        await this.page.getByRole('radio', { name: 'Cash', exact: true }).click()
      }
    } else {
      await this.clickByTestId('pay-now')
      await this.page.getByRole('radio', { name: WAY_LABELS[method], exact: true }).click()
      if (method !== 'CASH') {
        await fakeProofUpload(this.page)
        await this.page.locator('input[type="file"]').setInputFiles(testFiles.receipt)
      }
    }
    if (data.paidAmount !== undefined) await this.fillByTestId('paid-amount-input', data.paidAmount)

    const place = this.page.getByTestId('create-order-submit')
    await expect(place).toHaveText('Place order')
    await place.click()
    // The new order opens by itself.
    await expect(this.page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/, { timeout: 10_000 })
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

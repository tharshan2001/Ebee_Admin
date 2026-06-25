import { expect, type Locator } from '@playwright/test'
import { BasePage } from './BasePage'

export class OrdersPage extends BasePage {
  async createDirectOrder(data: {
    customerPhone: string
    productName: string
    itemCode: string
    quantity: string
    discount?: { type: 'PERCENTAGE' | 'FIXED'; value: string }
    paymentMethod?: string
    paidAmount?: string
  }) {
    await this.goto('/orders')
    await this.expectHeading(/orders/i)
    await this.clickByTestId('create-order-button')

    const dialog = this.page.getByRole('dialog', { name: /create order/i })
    await expect(dialog).toBeVisible()

    // Enable direct order toggle
    await this.clickByTestId('direct-order-toggle')

    // Select customer
    await this.fillByTestId('customer-search-input', data.customerPhone)
    await this.page.getByRole('button', { name: new RegExp(data.customerPhone) }).click()

    // Select payment method
    const pmLabel = data.paymentMethod === 'COD' ? 'COD' :
      data.paymentMethod === 'BANK_TRANSFER' ? 'Bank Transfer' :
      data.paymentMethod === 'CREDIT' ? 'Credit' :
      data.paymentMethod === 'CARD_PAYMENT' ? 'Card Payment' : 'Cash'
    await this.clickByTestId('payment-method-select')
    await this.page.getByRole('option', { name: pmLabel }).click()

    // Fill paid amount for Credit
    if (data.paymentMethod === 'CREDIT' && data.paidAmount !== undefined) {
      await this.fillByTestId('paid-amount-input', data.paidAmount)
    }

    // Add product
    await this.clickByTestId('add-product-button')
    await this.fillByTestId('product-search-0', data.productName)
    await this.page.getByRole('button', { name: new RegExp(data.itemCode) }).click()
    await this.fillByTestId('product-quantity-0', data.quantity)

    // Apply optional per-order discount
    if (data.discount) {
      await this.page.getByTestId('apply-discount-0').check()
      await this.page.getByTestId('discount-type-0').click()
      await this.page.getByRole('option', { name: data.discount.type === 'PERCENTAGE' ? 'Percent' : 'Fixed LKR' }).click()
      await this.page.getByTestId('discount-value-0').fill(data.discount.value)
    }

    // Submit
    await this.clickByTestId('create-order-submit')
    await expect(dialog).not.toBeVisible({ timeout: 10_000 })
  }

  async createAgentOrder(data: {
    agentCode: string
    customerPhone: string
    productName: string
    itemCode: string
    quantity: string
    paymentMethod?: string
    paidAmount?: string
  }) {
    await this.goto('/orders')
    await this.expectHeading(/orders/i)
    await this.clickByTestId('create-order-button')

    const dialog = this.page.getByRole('dialog', { name: /create order/i })
    await expect(dialog).toBeVisible()

    // Agent mode is default (toggle off). Search and select agent.
    await this.fillByTestId('agent-search-input', data.agentCode)
    await this.page.getByRole('button', { name: new RegExp(data.agentCode) }).click()

    // Select customer
    await this.fillByTestId('customer-search-input', data.customerPhone)
    await this.page.getByRole('button', { name: new RegExp(data.customerPhone) }).click()

    // Select payment method
    const pmLabel = data.paymentMethod === 'COD' ? 'COD' :
      data.paymentMethod === 'BANK_TRANSFER' ? 'Bank Transfer' :
      data.paymentMethod === 'CREDIT' ? 'Credit' :
      data.paymentMethod === 'CARD_PAYMENT' ? 'Card Payment' : 'Cash'
    await this.clickByTestId('payment-method-select')
    await this.page.getByRole('option', { name: pmLabel }).click()

    // Fill paid amount for Credit
    if (data.paymentMethod === 'CREDIT' && data.paidAmount !== undefined) {
      await this.fillByTestId('paid-amount-input', data.paidAmount)
    }

    // Add product
    await this.clickByTestId('add-product-button')
    await this.fillByTestId('product-search-0', data.productName)
    await this.page.getByRole('button', { name: new RegExp(data.itemCode) }).click()
    await this.fillByTestId('product-quantity-0', data.quantity)

    // Submit
    await this.clickByTestId('create-order-submit')
    await expect(dialog).not.toBeVisible({ timeout: 10_000 })
  }

  async advanceOrderToShipped(customerPhone: string) {
    await this.goto('/orders')
    await this.page
      .getByRole('row', { name: new RegExp(customerPhone, 'i') })
      .getByTestId('view-order-button')
      .click()

    const dialog = this.page.getByRole('dialog')
    await expect(dialog).toBeVisible()

    // PENDING → CONFIRMED
    await this.clickByTestId('order-confirm-button')
    await this.clickByTestId('order-confirm-status')

    // CONFIRMED → PROCESSING
    await this.clickByTestId('order-processing-button')
    await this.clickByTestId('order-confirm-status')

    // PROCESSING → SHIPPED
    await this.clickByTestId('order-ship-button')
    await this.clickByTestId('order-confirm-status')

    await this.page.keyboard.press('Escape')
  }

  async openOrderDetail(customerPhone: string) {
    await this.goto('/orders')
    await this.page
      .getByRole('row', { name: new RegExp(customerPhone, 'i') })
      .getByTestId('view-order-button')
      .click()
    const dialog = this.page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    return dialog
  }

  async expectPaymentInfo(dialog: Locator, expected: {
    method: string
    status: string
    paidAmount: string
    outstanding?: string
  }) {
    await expect(dialog.getByTestId('payment-method-value')).toHaveText(expected.method)
    await expect(dialog.getByTestId('payment-status-value')).toHaveText(expected.status)
    await expect(dialog.getByTestId('paid-amount-value')).toHaveText(`LKR ${expected.paidAmount}`)
    if (expected.outstanding !== undefined) {
      await expect(dialog.getByTestId('outstanding-balance-value')).toHaveText(`LKR ${expected.outstanding}`)
    }
  }

  async recordPayment(data: { amount: string; method?: string }) {
    await this.clickByTestId('record-payment-button')
    const recordDialog = this.page.getByRole('dialog', { name: /record payment/i })
    await expect(recordDialog).toBeVisible()

    if (data.method) {
      const pmLabel = data.method === 'COD' ? 'COD' :
        data.method === 'BANK_TRANSFER' ? 'Bank Transfer' :
        data.method === 'CREDIT' ? 'Credit' :
        data.method === 'CARD_PAYMENT' ? 'Card Payment' : 'Cash'
      await this.clickByTestId('record-payment-method-select')
      await this.page.getByRole('option', { name: pmLabel }).click()
    }

    const input = this.page.getByTestId('record-payment-amount-input')
    await input.fill(data.amount)
    await expect(input).toHaveValue(data.amount)
    await this.clickByTestId('record-payment-submit')
  }
}

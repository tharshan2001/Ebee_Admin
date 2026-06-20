import { Page, expect } from '@playwright/test'
import { BasePage } from './BasePage'

export class ProductsPage extends BasePage {
  async createProduct(data: {
    name: string
    itemCode: string
    category: string
    price: string
    costPrice: string
    maxDiscount?: { type: 'PERCENTAGE' | 'FIXED'; value: string }
  }) {
    await this.goto('/products')
    await this.expectHeading(/products/i)
    await this.clickByTestId('add-product-button')
    await expect(this.page.getByRole('dialog')).toBeVisible()

    await this.fillByTestId('product-name', data.name)
    await this.fillByTestId('product-item-code', data.itemCode)

    await this.page.getByTestId('product-category').click()
    await this.page.getByRole('option', { name: data.category }).click()

    await this.fillByTestId('product-price', data.price)
    await this.fillByTestId('product-cost-price', data.costPrice)

    if (data.maxDiscount) {
      await this.page.getByTestId('product-max-discount-type').click()
      await this.page.getByRole('option', { name: data.maxDiscount.type }).click()
      await this.fillByTestId('product-max-discount-value', data.maxDiscount.value)
    }

    await this.page.getByTestId('product-submit').scrollIntoViewIfNeeded()
    await this.clickByTestId('product-submit')

    await expect(this.page.getByText(data.name)).toBeVisible()
  }

  async adjustStock(productName: string, quantity: string) {
    await this.page
      .getByRole('row', { name: new RegExp(productName, 'i') })
      .getByTestId('manage-stock-button')
      .click()

    await expect(this.page.getByRole('dialog')).toBeVisible()
    await this.fillByTestId('stock-quantity', quantity)
    await this.clickByTestId('stock-apply')
    await this.page.keyboard.press('Escape')
  }
}

import { expect } from '@playwright/test'
import { BasePage } from './BasePage'

export class ProductsPage extends BasePage {
  async createProduct(data: {
    name: string
    itemCode: string
    category: string
    price: string
    maxDiscount?: { type: 'PERCENTAGE' | 'FIXED'; value: string }
  }) {
    await this.goto('/products')
    await this.expectHeading(/products/i)
    await this.clickByTestId('add-product-button')
    await this.expectHeading(/create product/i)

    await this.fillByTestId('product-name', data.name)
    await this.fillByTestId('product-item-code', data.itemCode)

    await this.page.getByTestId('product-category').click()
    await this.page.getByRole('option', { name: data.category }).click()

    await this.fillByTestId('product-price', data.price)

    if (data.maxDiscount) {
      await this.page.getByTestId('product-max-discount-type').click()
      await this.page.getByRole('option', { name: data.maxDiscount.type }).click()
      await this.fillByTestId('product-max-discount-value', data.maxDiscount.value)
    }

    await this.clickByTestId('product-submit')

    await expect(this.page.getByText(data.name)).toBeVisible()
  }

  /** From the product list: open the product and add stock on its page. */
  async adjustStock(productName: string, quantity: string) {
    await this.page.getByText(productName).first().click()
    await this.page.getByRole('button', { name: 'Adjust', exact: true }).click()

    const dialog = this.page.getByRole('dialog')
    await dialog.getByLabel('Qty').fill(quantity)
    await dialog.getByLabel(/^Notes/).fill('E2E opening stock')
    await dialog.getByRole('button', { name: 'Apply' }).click()
    await expect(this.page.getByText('Stock adjusted')).toBeVisible()
  }
}

import { Page, expect } from '@playwright/test'
import { BasePage } from './BasePage'

export class CategoriesPage extends BasePage {
  async createCategory(name: string) {
    await this.goto('/products/categories')
    await this.expectHeading(/categories/i)
    await this.fillByTestId('category-name-input', name)
    await this.clickByTestId('category-create-button')
    await this.searchCategory(name)
    await expect(this.page.getByText(name)).toBeVisible()
  }

  async searchCategory(name: string) {
    await this.page.getByPlaceholder('Search categories...').fill(name)
  }
}

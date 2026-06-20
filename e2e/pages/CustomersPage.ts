import { Page, expect } from '@playwright/test'
import { BasePage } from './BasePage'

export class CustomersPage extends BasePage {
  async createCustomer(data: {
    firstName: string
    lastName: string
    phone: string
    district?: string
  }) {
    await this.goto('/customers')
    await this.expectHeading(/customers/i)
    await this.clickByTestId('add-customer-button')

    await this.fillByTestId('customer-first-name', data.firstName)
    await this.fillByTestId('customer-last-name', data.lastName)
    await this.fillByTestId('customer-phone', data.phone)

    if (data.district) {
      await this.page.getByTestId('customer-district').click()
      await this.page.getByRole('option', { name: data.district }).click()
    }

    await this.clickByTestId('customer-submit')
    await expect(this.page.getByText(data.phone)).toBeVisible()
  }
}

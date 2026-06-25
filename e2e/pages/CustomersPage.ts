import { expect } from '@playwright/test'
import { BasePage } from './BasePage'

export class CustomersPage extends BasePage {
  async createCustomer(data: {
    firstName: string
    lastName: string
    phone: string
    email: string
    district: string
    street: string
    city: string
    postalCode: string
  }) {
    await this.goto('/customers')
    await this.expectHeading(/customers/i)
    await this.clickByTestId('add-customer-button')

    await this.fillByTestId('customer-first-name', data.firstName)
    await this.fillByTestId('customer-last-name', data.lastName)
    await this.fillByTestId('customer-email', data.email)
    await this.fillByTestId('customer-phone', data.phone)

    await this.page.getByTestId('customer-district').click()
    await this.page.getByRole('option', { name: data.district }).click()

    await this.fillByTestId('customer-street', data.street)
    await this.fillByTestId('customer-city', data.city)
    await this.fillByTestId('customer-postal-code', data.postalCode)

    await this.clickByTestId('customer-submit')
    await expect(this.page.getByText(data.phone)).toBeVisible()
  }
}

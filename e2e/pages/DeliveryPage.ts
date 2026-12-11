import { expect } from '@playwright/test'
import { BasePage } from './BasePage'

export class DeliveryPage extends BasePage {
  async goto() {
    await this.page.goto('/delivery')
    await this.expectHeading(/delivery/i)
  }

  async openDeliveryCard(orderNumber: string) {
    await this.page.getByTestId(`delivery-card-${orderNumber}`).click()
    await expect(this.page.getByRole('dialog')).toBeVisible()
  }

  async assignDriver(driverName: string) {
    await this.clickByTestId('assign-driver-button')
    await expect(this.page.getByRole('dialog', { name: /assign driver/i })).toBeVisible()

    await this.page.getByTestId('driver-select').click()
    await this.page.getByRole('option', { name: new RegExp(driverName) }).click()
    await this.clickByTestId('assign-driver-submit')
  }

  async markPickedUp() {
    await this.clickByTestId('mark-picked-up-button')
    await this.clickByTestId('confirm-delivery-action')
  }

  async markInTransit() {
    await this.clickByTestId('mark-in-transit-button')
    await this.clickByTestId('confirm-delivery-action')
  }

  async markDelivered() {
    await this.clickByTestId('mark-delivered-button')
    await this.clickByTestId('confirm-delivery-action')
  }
}

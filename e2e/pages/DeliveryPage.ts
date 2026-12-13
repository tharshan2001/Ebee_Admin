import { expect } from '@playwright/test'
import { BasePage } from './BasePage'

export class DeliveryPage extends BasePage {
  async goto() {
    await this.page.goto('/delivery')
    await this.expectHeading(/delivery/i)
  }

  column(label: string) {
    return this.page.locator('[data-slot="kanban-column"]').filter({ has: this.page.getByText(label, { exact: true }) })
  }

  async openDeliveryCard(orderNumber: string) {
    await this.page.getByTestId(`delivery-card-${orderNumber}`).click()
    await expect(this.page.getByRole('dialog')).toBeVisible()
  }

  async addToTrip(tripName: string) {
    await this.clickByTestId('assign-driver-button')
    await this.clickByTestId('trip-select')
    await this.page.getByRole('option', { name: new RegExp(tripName) }).click()
    await this.clickByTestId('assign-trip-submit')
    await expect(this.page.getByRole('dialog')).toHaveCount(0)
  }

  /** A status button in the open delivery, then its confirmation. */
  async move(testId: string) {
    await this.clickByTestId(testId)
    await this.clickByTestId('confirm-delivery-action')
    await expect(this.page.getByRole('dialog')).toHaveCount(0)
  }
}

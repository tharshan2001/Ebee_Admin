import { Page, type Role } from '@playwright/test'

export abstract class BasePage {
  constructor(protected page: Page) {}

  async goto(path: string) {
    await this.page.goto(path)
  }

  async expectHeading(name: string | RegExp) {
    await this.page.getByRole('heading', { name }).waitFor({ state: 'visible' })
  }

  async fillByTestId(testId: string, value: string) {
    await this.page.getByTestId(testId).fill(value)
  }

  async clickByTestId(testId: string) {
    await this.page.getByTestId(testId).click()
  }

  async clickByRole(role: Role, name: string | RegExp) {
    await this.page.getByRole(role, { name }).click()
  }
}

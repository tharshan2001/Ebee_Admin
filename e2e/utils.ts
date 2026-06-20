import { Page, expect } from '@playwright/test'

export async function expectToast(page: Page, message: string | RegExp) {
  const toast = page.locator('[data-sonner-toast]')
  await expect(toast).toBeVisible()
  if (typeof message === 'string') {
    await expect(toast).toContainText(message)
  } else {
    await expect(toast).toContainText(message)
  }
}

export function uniqueName(prefix: string) {
  return `${prefix} ${Date.now()}`
}

import { Page, expect } from '@playwright/test'

/** One of the toasts on screen says this. */
export async function expectToast(page: Page, message: string | RegExp) {
  await expect(page.locator('[data-sonner-toast]').filter({ hasText: message }).first()).toBeVisible()
}

export function uniqueName(prefix: string) {
  return `${prefix} ${Date.now()}`
}

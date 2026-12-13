import { test, expect } from '@playwright/test'
import { LoginPage } from './pages/LoginPage'
import { requireAdminCredentials } from './fixtures/users'

test.describe('smoke', () => {
  test('login redirects to dashboard and authenticated pages are accessible', async ({ page }) => {
    const { email, password } = requireAdminCredentials()
    const loginPage = new LoginPage(page)

    await loginPage.login(email, password)
    await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible()
    await loginPage.skipTour()

    for (const path of ['/products', '/orders', '/customers', '/categories']) {
      await page.goto(path)
      await expect(page).toHaveURL(new RegExp(`${path.replace('/', '\\/')}$`))
    }
  })
})

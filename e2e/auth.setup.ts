import { test as setup, expect } from '@playwright/test'
import { LoginPage } from './pages/LoginPage'
import { requireAdminCredentials } from './fixtures/users'

const adminFile = 'e2e/.auth/admin.json'

setup('authenticate as admin', async ({ page }) => {
  const { email, password } = requireAdminCredentials()

  const loginPage = new LoginPage(page)
  await loginPage.login(email, password)

  await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible()
  await page.context().storageState({ path: adminFile })
})

import { test as setup, expect } from '@playwright/test'
import { LoginPage } from './pages/LoginPage'
import { users } from './fixtures/users'

const adminFile = 'e2e/.auth/admin.json'

setup('authenticate as admin', async ({ page }) => {
  const loginPage = new LoginPage(page)
  await loginPage.login(users.admin.email, users.admin.password)
  await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible()
  await loginPage.skipTour()
  await page.context().storageState({ path: adminFile })
})

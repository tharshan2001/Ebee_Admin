import { test as setup, expect } from '@playwright/test'
import { createAdmin, createAgentAccount, createDriverAccount, PASSWORD } from './fixtures/accounts'
import { LoginPage } from './pages/LoginPage'

for (const [role, create] of [
  ['manager', createAdmin],
  ['agent', createAgentAccount],
  ['driver', createDriverAccount],
] as const) {
  setup(`sign in as ${role}`, async ({ page, request }) => {
    const { email } = await create(request)
    const loginPage = new LoginPage(page)
    await loginPage.login(email, PASSWORD)
    await expect(page).not.toHaveURL(/\/login/)
    await loginPage.skipTour()
    await page.context().storageState({ path: `e2e/.auth/${role}.json` })
  })
}

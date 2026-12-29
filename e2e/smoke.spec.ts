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

test('the text is in the app’s own font, not the browser’s', async ({ page }) => {
  await page.goto('/login')
  const first = await page.evaluate(() => getComputedStyle(document.body).fontFamily.split(',')[0].replace(/["']/g, ''))
  await expect.poll(() => page.evaluate(name => [...document.fonts].some(f => f.family.replace(/["']/g, '') === name && f.status === 'loaded'), first)).toBe(true)
})

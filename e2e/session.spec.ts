import { test, expect, type Page } from '@playwright/test'
import { createAdmin, plantResetCode, PASSWORD } from './fixtures/accounts'
import { LoginPage } from './pages/LoginPage'

/** A fresh account for each test, so signing out here never ends another test's session. */
async function signIn(page: Page, email: string, password = PASSWORD) {
  await new LoginPage(page).submit(email, password)
}

async function signInFresh(page: Page, email: string) {
  await new LoginPage(page).login(email, PASSWORD)
  await new LoginPage(page).skipTour()
  await page.reload()
}

const signedIn = (page: Page) => expect(page.getByRole('main', { name: 'Page content' })).toBeVisible()

async function spoilAccessToken(page: Page) {
  await page.evaluate(() => {
    const auth = JSON.parse(localStorage.getItem('auth-storage')!)
    auth.state.token = 'expired'
    localStorage.setItem('auth-storage', JSON.stringify(auth))
    sessionStorage.clear()
  })
}

test.describe('signing in and out', () => {
  test('a signed-out visitor is sent to sign in', async ({ page }) => {
    await page.goto('/orders')
    await expect(page).toHaveURL(/\/login/)
  })

  test('a wrong password is refused', async ({ page, request }) => {
    const { email } = await createAdmin(request)
    await signIn(page, email, 'Wrong-Pass!999')
    await expect(page.locator('[data-sonner-toast], [role="alert"]').filter({ hasText: /invalid|incorrect|failed|wrong/i }).first()).toBeVisible()
    await expect(page).toHaveURL(/\/login/)
  })

  test('an admin with no allowed address is kept out', async ({ page, request }) => {
    const { email } = await createAdmin(request, { allowThisMachine: false })
    await signIn(page, email)
    await expect(page).toHaveURL(/\/login/)
  })

  test('signing out ends the session', async ({ page, request }) => {
    const { email } = await createAdmin(request)
    await signInFresh(page, email)
    await page.getByRole('button', { name: 'Open menu panel' }).click()
    await page.getByRole('button', { name: 'Log out' }).click()
    await expect(page).toHaveURL(/\/login/)
    // Signing out can still be reloading the sign-in page, which interrupts a new visit
    await expect(async () => { await page.goto('/orders') }).toPass()
    await expect(page).toHaveURL(/\/login/)
  })

  test('an expired access token is renewed without signing in again', async ({ page, request }) => {
    const { email } = await createAdmin(request)
    await signInFresh(page, email)
    await spoilAccessToken(page)
    await page.goto('/orders')
    await signedIn(page)
    await expect(page).toHaveURL(/\/orders/)
  })

  test('a session that cannot be renewed asks to sign in again', async ({ page, context, request }) => {
    const { email } = await createAdmin(request)
    await signInFresh(page, email)
    await spoilAccessToken(page)
    await context.clearCookies()
    await page.goto('/orders')
    await expect(page).toHaveURL(/\/login/)
  })
})

test.describe('forgotten password', () => {
  test('a new password can be set with the emailed code', async ({ page, request }) => {
    const { email } = await createAdmin(request)
    const newPassword = 'Brand-New!Pass789'

    await page.goto('/forgot-password')
    await page.getByLabel('Email').fill(email)
    await page.getByRole('button', { name: /send|reset|continue/i }).click()
    await expect(page).toHaveURL(/\/verify-otp/)

    plantResetCode(email, '135790')
    await page.getByLabel('OTP Code').fill('135790')
    await page.getByRole('button', { name: /verify/i }).click()
    await expect(page).toHaveURL(/\/reset-password/)

    await page.getByLabel('New Password', { exact: true }).fill(newPassword)
    await page.getByLabel('Confirm New Password').fill(newPassword)
    await page.getByRole('button', { name: /reset password/i }).click()
    await expect(page).toHaveURL(/\/login/)

    await signIn(page, email, newPassword)
    await expect(page).not.toHaveURL(/\/login/, { timeout: 10_000 })
  })

  test('a wrong code is refused', async ({ page, request }) => {
    const { email } = await createAdmin(request)
    await page.goto('/forgot-password')
    await page.getByLabel('Email').fill(email)
    await page.getByRole('button', { name: /send|reset|continue/i }).click()
    await expect(page).toHaveURL(/\/verify-otp/)

    plantResetCode(email, '135790')
    await page.getByLabel('OTP Code').fill('000000')
    await page.getByRole('button', { name: /verify/i }).click()
    await expect(page.locator('[data-sonner-toast]').filter({ hasText: /invalid|expired/i })).toBeVisible()
    await expect(page).toHaveURL(/\/verify-otp/)
  })
})

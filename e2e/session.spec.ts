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
    await signedIn(page)

    // Send the token the page starts with as an expired one, so the server itself refuses it.
    let first: string | undefined
    let renewals = 0
    await page.route('**/api/**', async route => {
      const headers = route.request().headers()
      if (route.request().url().endsWith('/auth/refresh')) renewals++
      first ??= headers.authorization
      await route.continue(headers.authorization && headers.authorization === first
        ? { headers: { ...headers, authorization: 'Bearer expired' } } : {})
    })
    await page.goto('/orders')
    await signedIn(page)
    await expect.poll(() => renewals).toBe(2)
    await expect(page.getByRole('heading', { name: 'Orders' }).first()).toBeVisible()
    await expect(page).toHaveURL(/\/orders/)
    // Every request that was refused shared the one renewal
    expect(renewals).toBe(2)
  })

  test('a session that cannot be renewed asks to sign in again', async ({ page, context, request }) => {
    const { email } = await createAdmin(request)
    await signInFresh(page, email)
    // The reload renews the session. Its answer, still on the way, would bring the cookie back
    await signedIn(page)
    await context.clearCookies()
    await page.goto('/orders')
    await expect(page).toHaveURL(/\/login/)
  })
})

test.describe('where the access token is kept', () => {
  /** Everything page scripts could read from the browser's storage. */
  const stored = (page: Page) => page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]))

  test('it is never stored, and a reload stays signed in', async ({ page, request }) => {
    const { email } = await createAdmin(request)
    const answer = page.waitForResponse(response => response.url().endsWith('/auth/login') && response.ok())
    await new LoginPage(page).login(email, PASSWORD)
    const { token } = (await (await answer).json()).data
    expect(await stored(page)).not.toContain(token)

    const renewal = page.waitForResponse('**/api/auth/refresh')
    await page.goto('/orders')
    await signedIn(page)
    const { data } = await (await renewal).json()
    expect(data.token).toBeTruthy()
    expect(data.refreshToken ?? null).toBeNull()
    const after = await stored(page)
    expect(after).toContain(email)
    expect(after).not.toContain(data.token)
  })

  test('a copy kept by an earlier version is removed without signing out', async ({ page, request }) => {
    const { email } = await createAdmin(request)
    await signInFresh(page, email)
    await signedIn(page)
    await page.evaluate(() => {
      const auth = JSON.parse(localStorage.getItem('auth-storage')!)
      auth.state.token = 'token-from-before'
      auth.version = 0
      localStorage.setItem('auth-storage', JSON.stringify(auth))
    })
    await page.goto('/orders')
    await signedIn(page)
    await expect(page).toHaveURL(/\/orders/)
    expect(await stored(page)).not.toContain('token-from-before')
  })

  test('two tabs opened together both stay signed in', async ({ page, context, request }) => {
    const { email } = await createAdmin(request)
    await signInFresh(page, email)
    await signedIn(page)
    const other = await context.newPage()
    await Promise.all([page.goto('/orders'), other.goto('/customers')])
    await Promise.all([signedIn(page), signedIn(other)])
    await Promise.all([page.reload(), other.reload()])
    await Promise.all([signedIn(page), signedIn(other)])
  })

  test('when the server cannot be reached, opening the app offers another try', async ({ page, request }) => {
    const { email } = await createAdmin(request)
    await signInFresh(page, email)
    await signedIn(page)
    await page.route('**/api/auth/refresh', route => route.abort())
    await page.goto('/orders')
    await expect(page.getByText('You are still signed in')).toBeVisible()
    // An answer without a token is no session either, and must not leave the page waiting
    await page.unroute('**/api/auth/refresh')
    await page.route('**/api/auth/refresh', route => route.fulfill({ json: { success: true, data: null } }))
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByText('You are still signed in')).toBeVisible()
    await page.unroute('**/api/auth/refresh')
    await page.getByRole('button', { name: 'Try again' }).click()
    await signedIn(page)
    await expect(page).toHaveURL(/\/orders/)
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

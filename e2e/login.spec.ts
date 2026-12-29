import { test, expect, type Page } from '@playwright/test'
import { LoginPage } from './pages/LoginPage'
import { users } from './fixtures/users'

const yard = (page: Page) => page.getByTestId('login-yard')
const settled = (page: Page) => expect(yard(page)).not.toHaveAttribute('data-moving', /./, { timeout: 10_000 })
const lamp = (page: Page) => yard(page).locator('[data-lamp].on')
/** How far the door is up, in percent of its own height. */
const door = (page: Page) => yard(page).locator('[data-part="curtain"]').evaluate(e => Math.abs(parseFloat(e.style.translate.split(' ')[1] ?? '0')))
const answer = (page: Page, status: number, message: string) =>
  page.route('**/api/auth/login', route => route.fulfill({ status, json: { success: false, message } }))
const send = async (page: Page) => {
  await page.getByLabel('Email').fill('someone@ebee.test')
  await page.getByLabel('Password', { exact: true }).fill('Some-Pass!123')
  await page.getByRole('button', { name: 'Sign in' }).click()
}

test('the truck turns its lights on once, when the app opens', async ({ page }) => {
  await page.goto('/login')
  await expect(yard(page)).toHaveAttribute('data-moving', 'arrive')
  // A new width while it moves doesn't end it
  await page.setViewportSize({ width: 1100, height: 700 })
  await expect(yard(page)).toHaveAttribute('data-moving', 'arrive')
  await settled(page)
  await expect(yard(page).locator('[data-part="lights"]')).toHaveClass(/\bon\b/)
  expect(await door(page)).toBe(0)
  await expect(lamp(page)).toHaveCount(0)

  await page.getByRole('link', { name: 'Forgot password?' }).click()
  await page.getByRole('link', { name: 'Back to sign in' }).click()
  await expect(yard(page).locator('[data-part="lights"]')).toHaveClass(/\bon\b/)
  await expect(yard(page)).not.toHaveAttribute('data-moving', /./)
})

test('a wrong password leaves the door shut, and typing starts afresh', async ({ page }) => {
  await answer(page, 401, 'Invalid email or password')
  await page.goto('/login')
  await send(page)
  await expect(page.getByRole('alert')).toHaveText('Invalid email or password')
  await expect(lamp(page)).toHaveAttribute('data-lamp', 'red')
  await settled(page)
  expect(await door(page)).toBe(0)
  await expect(page.getByLabel('Email')).toHaveValue('someone@ebee.test')
  await expect(page.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true')

  await page.getByLabel('Password', { exact: true }).fill('Another')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(lamp(page)).toHaveCount(0)
})

test('an unreachable server says so and keeps what was typed', async ({ page }) => {
  await page.route('**/api/auth/login', route => route.abort())
  await page.goto('/login')
  await send(page)
  await expect(page.getByRole('alert')).toHaveText("Couldn't reach the server. Check your connection and try again.")
  await expect(lamp(page)).toHaveAttribute('data-lamp', 'amber')
  await expect(page.getByLabel('Email')).toHaveValue('someone@ebee.test')
  await expect(page.getByLabel('Email')).not.toHaveAttribute('aria-invalid', /./)
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeEnabled()
})

test('an address that is not allowed is refused without blaming the password', async ({ page }) => {
  await answer(page, 403, 'Access denied. IP is not whitelisted.')
  await page.goto('/login')
  await send(page)
  await expect(page.getByRole('alert')).toHaveText('Access denied. IP is not whitelisted.')
  await expect(lamp(page)).toHaveAttribute('data-lamp', 'red')
  await expect(page.getByLabel('Password', { exact: true })).not.toHaveAttribute('aria-invalid', /./)
})

test('an expired session closes the door, and says it once', async ({ page }) => {
  await page.goto('/login?reason=session_expired')
  await expect(yard(page)).toHaveAttribute('data-moving', 'close')
  await expect(page.getByText('Your session expired. Sign in again.')).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)
  await settled(page)
  expect(await door(page)).toBe(0)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Sign in to Ebee' })).toBeVisible()
  await expect(page.getByText('Your session expired')).toHaveCount(0)
})

test('signing in opens the door and goes in', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await new LoginPage(page).submit(users.admin.email, users.admin.password)
  await expect(yard(page)).toHaveAttribute('data-moving', 'enter')
  await expect(lamp(page)).toHaveAttribute('data-lamp', 'green')
  await expect.poll(() => door(page)).toBeGreaterThan(20)
  await expect(page.getByRole('main', { name: 'Page content' })).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
  await expect(yard(page)).toHaveCount(0)
  expect(errors).toEqual([])
})

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })

  test('nothing moves, and signing in goes straight in', async ({ page }) => {
    await page.goto('/login?reason=session_expired')
    await expect(yard(page).locator('[data-part="lights"]')).toHaveClass(/\bon\b/)
    await expect(yard(page)).not.toHaveAttribute('data-moving', /./)
    expect(await door(page)).toBe(0)
    await new LoginPage(page).login(users.admin.email, users.admin.password)
  })
})

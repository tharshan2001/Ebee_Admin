import { expect } from '@playwright/test'
import { test } from './fixtures/test'
import { createAdmin, PASSWORD } from './fixtures/accounts'
import { phone } from './fixtures/orders'
import { tag } from './fixtures/seed'
import { LoginPage } from './pages/LoginPage'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

test('an allowed address can be added for an admin and removed', async ({ page, request }) => {
  const { email } = await createAdmin(request, { allowThisMachine: false })
  await page.goto('/admin/ip-whitelist')
  await page.getByRole('button', { name: 'Add IP', exact: true }).first().click()
  const dialog = page.getByRole('dialog')
  const admin = dialog.locator('select')
  await admin.selectOption((await admin.locator('option', { hasText: email }).getAttribute('value'))!)
  await dialog.getByLabel('IP Address *').fill('203.0.113.9')
  await dialog.getByRole('button', { name: 'Add IP' }).click()
  await expectToast(page, 'IP whitelist entry added')

  await page.getByRole('textbox', { name: 'Search by email or IP' }).fill(email)
  const row = page.getByRole('row').filter({ hasText: email })
  await expect(row).toContainText('203.0.113.9')
  await row.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: /remove|delete/i }).click()
  await expectToast(page, 'IP whitelist entry removed')
})

test.describe('own settings', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('name, phone and login alerts can be changed', async ({ page, request }) => {
    const { email } = await createAdmin(request)
    const login = new LoginPage(page)
    await login.login(email, PASSWORD)
    await login.skipTour()

    await page.goto('/settings')
    await page.getByRole('button', { name: 'Edit', exact: true }).click()
    const fields = page.getByRole('main').locator('input:not([disabled]):not([type="file"])')
    await fields.nth(0).fill('Renamed')
    await fields.nth(2).fill('123')
    await page.getByRole('button', { name: 'Save Changes' }).click()
    await expectToast(page, 'Phone must be 10 digits')
    const number = phone()
    await fields.nth(2).fill(number)
    await page.getByRole('button', { name: 'Save Changes' }).click()
    await expectToast(page, 'Profile updated')
    await page.reload()
    await expect(page.getByRole('main')).toContainText('Renamed')
    await expect(page.getByRole('main')).toContainText(number)

    const alerts = page.getByRole('switch')
    const before = await alerts.getAttribute('aria-checked')
    await alerts.click()
    await expectToast(page, /Login alerts (enabled|disabled)/)
    await expect(alerts).not.toHaveAttribute('aria-checked', before!)
  })
})

test('a message can be sent to a typed-in number and read back', async ({ page }) => {
  // Mail and SMS are off in the test stack, so this checks what is recorded, not delivery
  const subject = `Holiday ${tag()}`
  await page.goto('/messaging')
  await page.getByRole('button', { name: 'New Message' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('combobox').click()
  await page.getByRole('option', { name: 'Manual Entry' }).click()
  await dialog.getByPlaceholder('Message subject').fill(subject)
  await dialog.getByPlaceholder('Message body text').fill('We are closed on Friday.')
  await dialog.getByRole('button', { name: /add recipient/i }).click()
  await dialog.getByPlaceholder('Phone number *').fill(phone())
  await dialog.getByRole('button', { name: /^send/i }).click()
  await expectToast(page, 'Message sent')

  await page.getByText(subject).click()
  await expect(page.getByRole('main')).toContainText('We are closed on Friday.')
})

test('a reminder can be added and completed', async ({ page }) => {
  const title = `Call supplier ${tag()}`
  await page.goto('/calendar')
  await page.getByRole('button', { name: 'New', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: /create|save|add/i }).click()
  await expectToast(page, 'Title required')
  await dialog.getByPlaceholder('Reminder title').fill(title)
  await dialog.getByRole('button', { name: /create|save|add/i }).click()
  await expectToast(page, 'Reminder created')

  // The month view opens the day, and the reminder opens from there
  await page.getByText(title).click()
  await expect(page.getByRole('button', { name: 'Day', exact: true })).toBeVisible()
  await expect(page.getByText('All day')).toBeVisible()
  await page.getByText(title).click()
  await page.getByRole('dialog').getByRole('button', { name: /complete/i }).click()
  await expectToast(page, 'Reminder completed')
})

test('the activity log records what was done and can be searched', async ({ page, request }) => {
  const { email } = await createAdmin(request)
  await page.goto('/activity')
  await page.getByRole('textbox', { name: 'Search' }).fill(email)
  const row = page.getByRole('row').filter({ hasText: email }).first()
  await expect(row).toBeVisible()
  await row.click()
  await expect(page.getByRole('dialog')).toContainText('What happened')
})

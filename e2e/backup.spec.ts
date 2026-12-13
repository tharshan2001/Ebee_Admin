// Making and restoring a backup are left out: they need the machine's pg_dump to match the
// database, and a restore replaces everything the other tests rely on.
import { test, expect } from '@playwright/test'
import { plantResetCode } from './fixtures/accounts'
import { ADMIN } from './stack/config'
import { tag } from './fixtures/seed'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

test('an uploaded file is listed, and flagged when it is not a real backup', async ({ page }) => {
  const name = `e2e-${tag()}.dump`
  await page.goto('/database-backup')

  const enterCode = async (code: string) => {
    const dialog = page.getByRole('dialog', { name: 'Enter OTP' })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('textbox').fill(code)
    await dialog.getByRole('button', { name: /verify|confirm|submit/i }).click()
  }

  await page.locator('input[type="file"]').setInputFiles({ name, mimeType: 'application/octet-stream', buffer: Buffer.from('not a dump') })
  await expect(page.getByRole('dialog', { name: 'Enter OTP' })).toBeVisible()
  plantResetCode(ADMIN.email, '246810')
  await enterCode('246810')
  await expectToast(page, 'not a valid dump')
  await expect(page.getByRole('row').filter({ hasText: name })).toBeVisible()

  await page.getByRole('row').filter({ hasText: name }).getByRole('button', { name: 'Download' }).click()
  plantResetCode(ADMIN.email, '246810')
  const [download] = await Promise.all([page.waitForEvent('download'), enterCode('246810')])
  expect(download.suggestedFilename()).toBe(name)
})

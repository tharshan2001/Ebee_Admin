// Making and restoring a backup are left out: they need the machine's pg_dump to match the
// database, and a restore replaces everything the other tests rely on.
import { expect } from '@playwright/test'
import { test } from './fixtures/test'
import { plantBackupCode } from './fixtures/accounts'
import { ADMIN } from './stack/config'
import { tag } from './fixtures/seed'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

test('an uploaded file that is not a real backup is refused and not kept', async ({ page }) => {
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
  plantBackupCode(ADMIN.email, '246810')
  await enterCode('246810')
  await expectToast(page, 'not a valid database backup')
  await expect(page.getByRole('row').filter({ hasText: name })).toHaveCount(0)
})

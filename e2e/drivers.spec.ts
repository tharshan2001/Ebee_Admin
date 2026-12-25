import { expect } from '@playwright/test'
import { test } from './fixtures/test'
import { apiGet } from './fixtures/api'
import { phone, seedDriver } from './fixtures/orders'
import { tag } from './fixtures/seed'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

test('a driver can be added and edited', async ({ page }) => {
  const id = tag()
  await page.goto('/drivers')
  await page.getByRole('button', { name: 'Add Driver' }).click()
  await page.getByLabel('Email *').fill(`new-driver-${id}@example.com`)
  await page.getByLabel('First Name *').fill('Kumar')
  await page.getByLabel('Last Name *').fill(id)
  await page.getByLabel('Phone Number').fill('123')
  await page.getByRole('button', { name: 'Create Driver' }).click()
  await expectToast(page, 'Phone must be 10 digits')

  await page.getByLabel('Phone Number').fill(phone())
  await page.getByRole('button', { name: 'Create Driver' }).click()
  await expectToast(page, 'Driver created')

  await page.goto('/drivers')
  await page.getByRole('textbox', { name: 'Search drivers' }).fill(id)
  await page.getByRole('row').filter({ hasText: id }).getByRole('button', { name: 'Open' }).click()
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByLabel('Licence number').fill(`B-${id}`)
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expectToast(page, 'Driver updated')
  await expect(page.getByRole('main')).toContainText(`B-${id}`)
})

test('a driver can be taken offline, suspended and brought back', async ({ page, request }) => {
  const driver = await seedDriver(request)
  const availability = async () => (await apiGet(request, `/drivers/${driver.id}`)).availability

  await page.goto(`/drivers/${driver.id}`)
  await page.getByRole('button', { name: /offline/i }).click()
  await expectToast(page, 'is now offline')
  expect(await availability()).toBe('OFFLINE')

  await page.getByRole('button', { name: /suspend/i }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Suspend' }).click()
  await expectToast(page, 'is now suspended')
  expect(await availability()).toBe('SUSPENDED')

  await page.getByRole('button', { name: /available/i }).click()
  await expectToast(page, 'is now available')
  expect(await availability()).toBe('AVAILABLE')
})

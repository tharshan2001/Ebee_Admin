import { test, expect, type Page } from '@playwright/test'
import { apiGet, apiPost } from './fixtures/api'
import { phone } from './fixtures/orders'
import { tag } from './fixtures/seed'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

async function fillAddress(page: Page) {
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Address Line 1 *').fill('12 Temple Road')
  await dialog.getByLabel('City *').fill('Jaffna')
  await dialog.getByLabel('Postal Code *').fill('40000')
  await dialog.getByRole('combobox').first().click()
  await page.getByRole('option', { name: /^Jaffna/ }).click()
}

test('an agent can be added, edited, deactivated and reactivated', async ({ page }) => {
  const id = tag()
  await page.goto('/agents?mode=create')
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('First Name *').fill('Nila')
  await dialog.getByLabel('Last Name *').fill(id)
  await dialog.getByLabel('Phone Number *').fill(phone())
  await dialog.getByLabel('Email *').fill(`new-agent-${id}@example.com`)
  await fillAddress(page)
  await dialog.getByRole('button', { name: 'Create Agent' }).click()
  await expectToast(page, 'created successfully')

  await page.goto('/agents')
  await page.getByRole('textbox', { name: 'Search agents' }).fill(id)
  await page.getByRole('button', { name: `Open Nila ${id}` }).click()
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByLabel('City *').fill('Nallur')
  await page.getByRole('button', { name: 'Save Changes' }).click()
  await expectToast(page, 'updated')
  await expect(page.getByRole('main')).toContainText('Nallur')

  for (const [action, done] of [['Deactivate', 'deactivated'], ['Activate', 'activated']]) {
    await page.getByRole('button', { name: action, exact: true }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: action, exact: true }).click()
    await expectToast(page, done)
  }
})

test('an agent can be made from an application, which is then removed', async ({ page, request }) => {
  const id = tag()
  await apiPost(request, '/agent-applications', {
    firstName: 'Applicant', lastName: id, email: `applicant-${id}@example.com`, phoneNumber: phone(),
    addressLine1: '3 Lake Road', city: 'Jaffna', district: 'Jaffna', postalCode: '40000',
  })
  await page.goto('/agent-applications')
  await page.getByRole('textbox', { name: /search by name/i }).fill(id)
  await page.getByRole('row').filter({ hasText: id }).getByRole('button', { name: 'Open' }).click()
  await page.getByRole('button', { name: 'Create Agent from Application' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel('Last Name *')).toHaveValue(id)
  await fillAddress(page)
  await dialog.getByRole('button', { name: 'Create Agent' }).click()
  await expectToast(page, 'Agent created from application')
  await expect(page.getByRole('row').filter({ hasText: id })).toHaveCount(0)
  expect(JSON.stringify(await apiGet(request, '/agents'))).toContain(id)
})

test('the applicant’s address is carried into the new agent', async ({ page, request }) => {
  test.fail(true, 'Bug: only name, email and phone are pre-filled, though the screen says their details are')
  const id = tag()
  await apiPost(request, '/agent-applications', {
    firstName: 'Prefill', lastName: id, email: `prefill-${id}@example.com`, phoneNumber: phone(),
    addressLine1: '3 Lake Road', city: 'Jaffna', district: 'Jaffna', postalCode: '40000',
  })
  await page.goto('/agent-applications')
  await page.getByRole('row').filter({ hasText: id }).getByRole('button', { name: 'Open' }).click()
  await page.getByRole('button', { name: 'Create Agent from Application' }).click()
  await expect(page.getByRole('dialog').getByLabel('City *')).toHaveValue('Jaffna')
})

test('an application can be deleted', async ({ page, request }) => {
  const id = tag()
  await apiPost(request, '/agent-applications', {
    firstName: 'Rejected', lastName: id, email: `rejected-${id}@example.com`, phoneNumber: phone(),
    addressLine1: '3 Lake Road', city: 'Jaffna', district: 'Jaffna', postalCode: '40000',
  })
  await page.goto('/agent-applications')
  await page.getByRole('row').filter({ hasText: id }).getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await expectToast(page, 'Application deleted')
})

async function addAdmin(page: Page) {
  const id = tag()
  await page.goto('/admin/users')
  await page.getByRole('button', { name: /create admin|add admin|new admin/i }).first().click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('First Name *').fill('Office')
  await dialog.getByLabel('Last Name *').fill(id)
  await dialog.getByLabel('Email *').fill(`office-${id}@example.com`)
  await dialog.getByLabel('Password *').fill('E2e-Office!Pass789')
  await dialog.getByRole('button', { name: 'Create Admin' }).click()
  await expectToast(page, 'Admin created successfully')

  await page.getByRole('textbox', { name: 'Search admins' }).fill(id)
  return page.getByRole('row').filter({ hasText: id })
}

test('an admin user can be added and edited', async ({ page }) => {
  const row = await addAdmin(page)
  await row.getByRole('button', { name: 'Edit' }).click()
  await page.getByRole('dialog').getByLabel('First Name *').fill('Front Office')
  await page.getByRole('button', { name: 'Save Changes' }).click()
  await expectToast(page, 'Admin updated successfully')
  await expect(row).toContainText('Front Office')
})

test('an admin can be deactivated', async ({ page }) => {
  test.fail(true, 'Bug: the backend refuses to deactivate any ADMIN (403), so the button never works')
  const row = await addAdmin(page)
  await row.getByRole('button').last().click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Deactivate' }).click()
  await expectToast(page, 'Admin deactivated successfully')
})

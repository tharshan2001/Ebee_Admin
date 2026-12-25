import { expect, type APIRequestContext } from '@playwright/test'
import { test } from './fixtures/test'
import { apiGet, createAgent } from './fixtures/api'
import { deliver, seedOrder } from './fixtures/orders'
import { tag } from './fixtures/seed'
import { expectToast } from './utils'

test.use({ storageState: 'e2e/.auth/admin.json' })

async function agentOrder(request: APIRequestContext) {
  const id = tag()
  const agent = await createAgent(request, {
    email: `commission-${id}@example.com`, firstName: 'Meena', lastName: id,
    addressLine1: '1 Agent Road', city: 'Jaffna', district: 'Jaffna',
  }) as { agentId: string; agentCode: string }
  const order = await seedOrder(request, { quantity: 5, agentCode: agent.agentCode })
  const commission = async () => (await apiGet(request, `/commissions/agent/${agent.agentId}`))[0]
  return { agent, order, commission }
}

test('a commission is counted on the order and approved on delivery', async ({ page, request }) => {
  const { agent, order, commission } = await agentOrder(request)
  expect((await commission()).status).toBe('CALCULATED')

  await page.goto('/commissions?view=waiting')
  await expect(page.getByTestId('stage-waiting').getByRole('row').filter({ hasText: order.orderNumber })).toContainText(agent.agentCode)

  await deliver(request, order.id)
  expect((await commission()).status).toBe('APPROVED')
  await page.goto('/commissions?view=hold')
  const held = page.getByTestId('stage-hold').getByRole('row').filter({ hasText: order.orderNumber })
  await expect(held).toContainText('in 10 days')
  // Not payable until the hold is over
  await expect(held.getByRole('button', { name: 'Release now' })).toHaveCount(0)
})

test('a commission can be rejected with a reason', async ({ page, request }) => {
  const { order, commission } = await agentOrder(request)
  await page.goto('/commissions?view=waiting')
  await page.getByRole('row').filter({ hasText: order.orderNumber }).getByRole('button', { name: 'Reject' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('button', { name: 'Reject' })).toBeDisabled()
  await dialog.getByPlaceholder('e.g. Order was a duplicate').fill('Duplicate order')
  await dialog.getByRole('button', { name: 'Reject' }).click()
  await expectToast(page, 'Commission rejected')
  expect((await commission()).status).toBe('REJECTED')
})

test('the default rate can be changed', async ({ page, request }) => {
  const rate = async () => Number((await apiGet(request, '/commission-configs/default')).commissionRate)
  await page.goto('/admin/commission-config')
  const input = page.locator('#rate')
  await expect(input).not.toHaveValue('')
  const before = await input.inputValue()
  await input.fill('7.5')
  await page.locator('button[form="commission-form"]').click()
  await expectToast(page, 'Default commission config updated')
  expect(await rate()).toBe(7.5)

  await input.fill(before)
  await page.locator('button[form="commission-form"]').click()
  await expect.poll(rate).toBe(Number(before))
})

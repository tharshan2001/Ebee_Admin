import { expect } from '@playwright/test'
import { test } from './fixtures/test'
import { apiGet, apiPost } from './fixtures/api'
import { getOrder, seedOrder } from './fixtures/orders'
import { tag } from './fixtures/seed'

test.use({ storageState: 'e2e/.auth/admin.json' })

test('a cheque that came back is crossed out and the customer owes it again', async ({ page, request }) => {
  const order = await seedOrder(request)
  const bank = await apiPost(request, '/finance/accounts', { name: `Peoples Bank ${tag()}`, type: 'BANK' }) as { id: string; name: string }
  await apiPost(request, `/orders/${order.id}/payment`, { amount: 1500, paymentMethod: 'CHEQUE', chequeNumber: '004512', accountId: bank.id })
  await apiPost(request, `/orders/${order.id}/payment`, { amount: 500, paymentMethod: 'CASH' })

  await page.goto(`/orders/${order.id}`)
  const bounced = page.getByRole('button', { name: 'Cheque 004512 bounced' })
  await expect(bounced).toHaveCount(1)
  await bounced.click()

  const dialog = page.getByRole('dialog', { name: 'Cheque 004512 came back?' })
  await expect(dialog).toContainText(`1,500.00 leaves ${bank.name}, and ${order.customer.firstName}`)
  await dialog.getByLabel('Bank charge').fill('350')
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-window.png` })
  await dialog.getByRole('button', { name: 'Record as bounced' }).click()

  await expect(dialog).toHaveCount(0)
  await expect(page.getByText(/^Bounced \w+ \d+, \d{4}$/)).toBeVisible()
  await expect(bounced).toHaveCount(0)
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-after.png`, fullPage: true })
  expect(await getOrder(request, order.id)).toMatchObject({ paidAmount: 500, outstandingBalance: 1500, paymentStatus: 'PARTIALLY_PAID' })
  const accounts = await apiGet(request, '/finance/accounts') as { id: string; balance: number }[]
  expect(accounts.find(a => a.id === bank.id)?.balance).toBe(-350)
})

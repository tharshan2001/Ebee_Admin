import { expect, type Page } from '@playwright/test'
import { test } from './fixtures/test'

test.use({ storageState: 'e2e/.auth/admin.json' })

const START = { customerReceivables: 412000, totalCashAndBank: 685400, supplierPayables: 268000, vatPayable: 54300 }
type Figures = typeof START

/** Answers with these figures, and says over the live connection that money has moved. */
async function serve(page: Page, first: Figures, vatRegistered = true) {
  let figures = first
  let send = (_: string) => {}
  let subscription = ''
  await page.route('**/api/finance/balance-sheet*', route => route.fulfill({ json: { success: true, data: { ...figures, cashAndBank: [], customerAdvances: 0, supplierAdvances: 0 } } }))
  await page.route('**/api/tax/settings', async route => {
    const response = await route.fetch()
    const json = await response.json()
    await route.fulfill({ json: { ...json, data: { ...json.data, vatRegistered } } })
  })
  await page.routeWebSocket(/\/ws\/.+\/websocket/, ws => {
    const server = ws.connectToServer()
    ws.onMessage(message => {
      const frames = String(message).startsWith('[') ? JSON.parse(String(message)) as string[] : []
      const frame = frames.find(f => f.startsWith('SUBSCRIBE') && f.includes('destination:/topic/customer-dues'))
      if (frame) subscription = /\nid:(.+)/.exec(frame)![1]
      server.send(message)
    })
    server.onMessage(message => ws.send(message))
    send = text => ws.send(text)
  })
  return async (change: Partial<Figures>) => {
    figures = { ...figures, ...change }
    await expect.poll(() => subscription).not.toBe('')
    send(`a${JSON.stringify([`MESSAGE\nsubscription:${subscription}\nmessage-id:test\ndestination:/topic/customer-dues\n\n{}\0`])}`)
  }
}

const vault = (page: Page) => page.getByTestId('finance-position')
const figure = (page: Page, name: string) => vault(page).getByRole('link', { name })
const pile = (page: Page, name: string) => vault(page).locator(`[data-pile="${name}"] .bundle`)
const settled = (page: Page) => expect(vault(page)).not.toHaveAttribute('data-moving', /./, { timeout: 10_000 })

test('the safe opens with the app, shows the four figures and links to their pages', async ({ page }) => {
  await serve(page, START)
  await page.goto('/finance')
  await expect(vault(page)).toHaveAttribute('data-moving', 'open')
  await settled(page)
  for (const [name, amount, to] of [
    ['Customers owe us', 'LKR 412,000.00', '/customer-money'], ['Cash and bank', 'LKR 685,400.00', '/finance/accounts'],
    ['We owe suppliers', 'LKR 268,000.00', '/supplier-dues'], ['VAT due', 'LKR 54,300.00', '/finance/vat'],
  ]) {
    await expect(figure(page, name)).toContainText(amount)
    await expect(figure(page, name)).toHaveAttribute('href', to)
  }
  await expect(vault(page)).toContainText('1 bundle = LKR 50,000')
  await expect(pile(page, 'cash')).toHaveCount(14)
  await expect(pile(page, 'owedToUs')).toHaveCount(9)

  // Only once: coming back just shows it
  await figure(page, 'Cash and bank').click()
  await expect(page).toHaveURL(/\/finance\/accounts$/)
  await page.goBack()
  await expect(figure(page, 'Cash and bank')).toContainText('LKR 685,400.00')
  await expect(vault(page)).not.toHaveAttribute('data-moving', /./)
})

test('money moves between the piles as it is paid', async ({ page }) => {
  const change = await serve(page, START)
  await page.goto('/finance')
  await expect(figure(page, 'Cash and bank')).toContainText('LKR 685,400.00', { timeout: 10_000 })
  await settled(page)

  await change({ customerReceivables: 337000, totalCashAndBank: 760400 })
  await expect(vault(page)).toHaveAttribute('data-moving', 'pay')
  await expect(vault(page).getByRole('status')).toHaveText('Customers paid LKR 75,000.00')
  await settled(page)
  await expect(figure(page, 'Customers owe us')).toContainText('LKR 337,000.00')
  await expect(figure(page, 'Cash and bank')).toContainText('LKR 760,400.00')
  await expect(pile(page, 'cash')).toHaveCount(16)
  await expect(pile(page, 'owedToUs')).toHaveCount(7)

  await change({ supplierPayables: 208000, totalCashAndBank: 700400 })
  await expect(vault(page).getByRole('status')).toHaveText('Paid suppliers LKR 60,000.00')
  await settled(page)
  await expect(pile(page, 'suppliers')).toHaveCount(5)

  await change({ totalCashAndBank: 687900 })
  await expect(vault(page).getByRole('status')).toHaveText('Paid out LKR 12,500.00')
  await settled(page)
  await expect(figure(page, 'Cash and bank')).toContainText('LKR 687,900.00')
  await expect(vault(page).locator('[data-part="air"] > *')).toHaveCount(0)
})

test('an empty or overdrawn safe says so', async ({ page }) => {
  const change = await serve(page, { ...START, totalCashAndBank: 0, vatPayable: 0 }, false)
  await page.goto('/finance')
  await expect(figure(page, 'Cash and bank')).toContainText('The safe is empty')
  await expect(figure(page, 'VAT due')).toHaveCount(0)
  await expect(vault(page).locator('.moth')).toHaveCount(1, { timeout: 5_000 })
  await change({ totalCashAndBank: -23500 })
  await expect(figure(page, 'Cash and bank')).toContainText('−LKR 23,500.00Overdrawn')
})

test('with reduced motion the figures simply change', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const change = await serve(page, START)
  await page.goto('/finance')
  await expect(figure(page, 'Cash and bank')).toContainText('LKR 685,400.00')
  await expect(vault(page)).not.toHaveAttribute('data-moving', /./)
  await change({ customerReceivables: 337000, totalCashAndBank: 760400 })
  await expect(figure(page, 'Cash and bank')).toContainText('LKR 760,400.00')
  await expect(vault(page)).not.toHaveAttribute('data-moving', /./)
})

test('the page never scrolls: on a short screen the list scrolls inside its card', async ({ page }) => {
  await serve(page, START)
  await page.route('**/api/accounting/periods*', route => route.fulfill({ status: 500, json: { success: false } }))
  const overflow = (target: string) => page.locator(target).evaluate(e => {
    for (let at: Element | null = e; at; at = at.parentElement) if (at.scrollHeight > at.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(at).overflowY)) return true
    return false
  })
  for (const height of [900, 780, 600]) {
    await page.setViewportSize({ width: 1280, height })
    await page.goto('/finance')
    await expect(page.getByTestId('finance-tasks').getByRole('listitem').first()).toBeVisible({ timeout: 10_000 })
    expect(await overflow('[data-testid="finance-position"]')).toBe(false)
    await expect(page.getByRole('link', { name: 'Statements', exact: true }).last()).toBeInViewport({ ratio: 1 })
  }
  expect(await overflow('[data-testid="finance-tasks"]')).toBe(true)
  await page.getByTestId('finance-tasks').getByRole('listitem').last().scrollIntoViewIfNeeded()
  await expect(page.getByTestId('finance-tasks').getByRole('listitem').last()).toBeInViewport({ ratio: 1 })
})

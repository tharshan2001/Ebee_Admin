import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const baseSettings = {
  vatRegistered: true,
  vatRegistrationNumber: '123456789-7000',
  pricesIncludeTax: false,
}

const baseRates = [
  { id: 'rate-1', name: 'VAT 18%', rate: 18, active: true },
]

const baseReport = {
  from: '2026-10-01',
  to: '2026-10-31',
  salesTaxable: 100000,
  salesTax: 18000,
  creditNotesTaxable: -10000,
  creditNotesTax: -1800,
  outputTax: 16200,
  purchasesTaxable: 40000,
  purchasesTax: 7200,
  purchaseReturnsTaxable: -2000,
  purchaseReturnsTax: -360,
  inputTax: 6840,
  vatPayable: -9360,
}

const ok = (data: unknown) => ({
  status: 200,
  contentType: 'application/json',
  body: JSON.stringify({ success: true, message: 'ok', data }),
})

async function mockApi(page: Page) {
  // The page opens on last month, so the date is fixed to match the mocked October return.
  await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'))
  await page.addInitScript(() => {
    localStorage.setItem('auth-storage', JSON.stringify({
      state: {
        user: {
          id: 'e2e-admin',
          name: 'E2E Admin',
          email: 'e2e.admin@example.com',
          role: 'SUPER_ADMIN',
          status: 'active',
          createdAt: new Date().toISOString(),
        },
        isAuthenticated: true,
      },
      version: 1,
    }))
    localStorage.setItem('ebee-tour-completed:e2e-admin', 'true')
  })

  const writes: Record<string, unknown>[] = []
  let settings = { ...baseSettings }
  let failReports = false

  await page.route('**/api/**', async route => {
    const request = route.request()
    const url = request.url()

    if (url.includes('/api/auth/refresh')) {
      await route.fulfill(ok({ token: 'e2e-token', userId: 'e2e-admin', role: 'SUPER_ADMIN' }))
      return
    }
    if (url.includes('/api/tax/settings')) {
      if (request.method() === 'PUT') {
        const patch = request.postDataJSON() as Record<string, unknown>
        writes.push(patch)
        settings = { ...settings, ...patch }
      }
      await route.fulfill(ok(settings))
      return
    }
    if (url.includes('/api/tax/rates')) {
      await route.fulfill(ok(baseRates))
      return
    }
    if (url.includes('/api/tax/vat-report')) {
      if (failReports) {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ success: false, message: 'Report unavailable', data: null }),
        })
        return
      }
      await route.fulfill(ok(baseReport))
      return
    }
    if (url.includes('/auth/refresh')) {
      await route.fulfill(ok({ token: 'e2e-token' }))
      return
    }
    if (url.includes('/users/me')) {
      await route.fulfill(ok({
        id: 'e2e-admin',
        name: 'E2E Admin',
        email: 'e2e.admin@example.com',
        role: 'SUPER_ADMIN',
        status: 'active',
        createdAt: new Date().toISOString(),
      }))
      return
    }
    await route.fulfill(ok(null))
  })

  return {
    writes,
    setFailReports: (value: boolean) => { failReports = value },
  }
}

test.describe('VAT settings workflow', () => {
  test('guards VAT changes and saves pricing mode explicitly', async ({ page }) => {
    const { writes } = await mockApi(page)
    await page.goto('/finance/vat')
    await expect(page.getByTestId('vat-status')).toHaveText('VAT on')

    await page.getByTestId('vat-toggle').click()
    await expect(page.getByRole('dialog', { name: /turn vat off/i })).toBeVisible()
    await page.getByTestId('vat-confirm-off').click()
    await expect.poll(() => writes.at(-1)).toMatchObject({ vatRegistered: false })
    await expect(page.getByTestId('vat-status')).toHaveText('VAT off')

    await page.getByTestId('prices-include').check()
    await expect(page.getByTestId('pricing-actions')).toBeVisible()
    await page.getByTestId('prices-save').click()
    await expect(page.getByRole('dialog', { name: /change how prices are taxed/i })).toBeVisible()
    await page.getByTestId('vat-confirm-pricing').click()
    await expect.poll(() => writes.at(-1)).toMatchObject({ pricesIncludeTax: true })
  })

  test('clears stale report data when the period is invalid or the reload fails', async ({ page }) => {
    const { setFailReports } = await mockApi(page)
    await page.goto('/finance/vat')
    await expect(page.getByTestId('vat-report')).toBeVisible()
    setFailReports(true)

    await page.getByTestId('vat-report-from').fill('2026-10-31')
    await page.getByTestId('vat-report-to').fill('2026-10-01')
    await page.getByTestId('vat-report-show').click()
    await expect(page.getByTestId('vat-report-error')).toHaveText(/start date must be on or before end date/i)
    await expect(page.getByTestId('vat-report')).toHaveCount(0)

    await page.getByTestId('vat-report-from').fill('2026-10-01')
    await page.getByTestId('vat-report-to').fill('2026-10-31')
    await page.getByTestId('vat-report-show').click()
    await expect(page.getByTestId('vat-report-error')).toHaveText(/report unavailable/i)
    await expect(page.getByTestId('vat-report')).toHaveCount(0)
  })

  test('exports the loaded return with its period and credit balance', async ({ page }) => {
    await mockApi(page)
    await page.goto('/finance/vat')
    await expect(page.getByTestId('vat-report-period')).toContainText('2026-10-01 to 2026-10-31')
    await expect(page.getByText('VAT to claim back')).toBeVisible()
    await expect(page.getByTestId('vat-payable')).toHaveText('LKR 9,360.00')

    const downloadPromise = page.waitForEvent('download')
    await page.getByTestId('vat-report-export').click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toBe('vat-return-2026-10-01-to-2026-10-31.csv')
    const path = await download.path()
    expect(path).not.toBeNull()
    const csv = await readFile(path!, 'utf8')
    expect(csv).toContain('"Period","2026-10-01 to 2026-10-31"')
    expect(csv).toContain('"VAT to claim back","9360"')
  })

  test('fits the VAT page inside the app shell without a long scroll', async ({ page }) => {
    await mockApi(page)
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/finance/vat')

    await expect(page.getByTestId('vat-report')).toBeVisible()
    await expect(page.getByTestId('vat-payable')).toBeInViewport()
    await expect(page.getByTestId('vat-toggle')).toBeInViewport()
  })
})

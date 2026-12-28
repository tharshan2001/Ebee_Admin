import type { BalanceSheet } from '@/services/financeService'

export type Pile = 'owedToUs' | 'cash' | 'suppliers' | 'vat'
export type Money = Record<Pile, number>

export const moneyOf = (sheet: BalanceSheet): Money => ({
  owedToUs: sheet.customerReceivables, cash: sheet.totalCashAndBank, suppliers: sheet.supplierPayables, vat: sheet.vatPayable,
})

export const lkr = (n: number) =>
  `${n < 0 ? '−' : ''}LKR ${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/** The most bundles a pile can have: two shelves of the safe, three across and three high. */
export const FULL = 18
const NICE = [1, 2, 2.5, 5]

/** What one bundle stands for. It is the same in every pile, so the piles can be compared. */
export function bundleOf(money: Money) {
  const most = Math.max(...Object.values(money))
  for (let size = 1000; ; size *= 10) {
    const nice = NICE.find(n => most <= n * size * FULL)
    if (nice) return nice * size
  }
}

export const bundles = (amount: number, bundle: number) => Math.min(FULL, Math.max(0, Math.ceil(amount / bundle)))

export interface Change {
  /** The pile it leaves; none when the money is new. */
  from: Pile | null
  /** The pile it reaches; none when it has left the business. */
  to: Pile | null
  says: string
}

/** What happened between two balance sheets, as far as the figures tell. Null when no money moved. */
export function changeBetween(was: Money, now: Money): Change | null {
  const by = (pile: Pile) => Math.round((now[pile] - was[pile]) * 100) / 100
  const cash = by('cash')
  if (cash > 0) {
    return by('owedToUs') < 0
      ? { from: 'owedToUs', to: 'cash', says: `Customers paid ${lkr(cash)}` }
      : { from: null, to: 'cash', says: `Received ${lkr(cash)}` }
  }
  if (cash < 0) {
    if (by('suppliers') < 0) return { from: 'cash', to: 'suppliers', says: `Paid suppliers ${lkr(-cash)}` }
    if (by('vat') < 0) return { from: 'cash', to: 'vat', says: `Paid VAT ${lkr(-cash)}` }
    return { from: 'cash', to: null, says: `Paid out ${lkr(-cash)}` }
  }
  if (by('owedToUs') > 0) return { from: null, to: 'owedToUs', says: `Customers owe ${lkr(by('owedToUs'))} more` }
  if (by('suppliers') > 0) return { from: null, to: 'suppliers', says: `We owe suppliers ${lkr(by('suppliers'))} more` }
  return null
}

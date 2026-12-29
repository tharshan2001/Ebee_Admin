import type { Figures } from '@/hooks/useDashboardData'

/** How full a card is when a period opens: the same for every period, just under the words. */
const START = 0.132
/** New orders lift it by up to this much, which ends below the number. */
const RISE = 0.3

/** Rises a little for every order's worth added since the period was opened. */
function level(now: number | undefined, opened: number | undefined, orders: number) {
  if (now === undefined || now <= 0) return 0
  const added = Math.max(0, now - (opened ?? now)) / (now / Math.max(orders, 1))
  return START + RISE * (1 - Math.exp(-added * 0.14))
}

/** How full each card is, 0 to 1, in the order of the cards. Nothing to show or couldn't load: empty. */
export function fills({ sales, profit, owed, commission }: Figures, opened: Figures) {
  const orders = sales?.totalOrders ?? 0
  const ready = commission ? commission.readyToPay ?? commission.processingAmount : 0
  return [
    level(sales?.totalRevenue, opened.sales?.totalRevenue, orders),
    level(sales?.totalOrders, opened.sales?.totalOrders, orders),
    level(profit?.netProfit, opened.profit?.netProfit, orders),
    // These two are about right now, so they only show that there is something.
    (owed?.summary.totalOutstanding ?? 0) > 0 ? START : 0,
    ready > 0 ? START : 0,
  ]
}

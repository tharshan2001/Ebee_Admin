import { useCallback, useEffect, useRef, useState } from 'react'
import { oneDay, type PeriodKey } from '@/components/dashboard/periods'
import { useLiveSignal } from '@/hooks/useLiveSignal'
import { isoDay } from '@/lib/date'
import { periodRange } from '@/lib/periodDays'
import { previousDays } from '@/lib/previousDays'
import { onConnectionChange } from '@/lib/websocket/stompClient'
import { accountingService } from '@/services/accountingService'
import { reportService, type PeriodRange } from '@/services/reportService'

/** Changes come in bursts (an order moves its stock, dues and commission), so they are fetched together. */
const SETTLE_MS = 2000

/** The days the sales chart draws: the period, or the week up to a single day. Null is all time. */
export function chartRange(period: PeriodKey, now = new Date()): [Date, Date] | null {
  const range = periodRange(period, now)
  if (!range || !oneDay(period)) return range
  const [day] = range
  return [new Date(day.getFullYear(), day.getMonth(), day.getDate() - 6), day]
}
const asDays = (range: [Date, Date] | null): PeriodRange | undefined =>
  range ? { startDate: isoDay(range[0]), endDate: isoDay(range[1]) } : undefined

/** Every figure on the page and where it comes from. */
const LOADERS = {
  sales: (p: PeriodKey) => reportService.getSalesSummary(p),
  before: async (p: PeriodKey) => {
    const days = previousDays(p)
    return days && reportService.getSalesSummary(p, days)
  },
  profit: (p: PeriodKey) => reportService.getProfitLoss(p),
  owed: () => accountingService.getAgingReport(),
  commission: () => reportService.getCommissionLiability(),
  trend: (p: PeriodKey) => reportService.getSalesTrend(p, 'daily', asDays(chartRange(p))),
  trendBefore: async (p: PeriodKey) => {
    const days = oneDay(p) ? null : previousDays(p)
    return days ? reportService.getSalesTrend(p, 'daily', days) : []
  },
  source: (p: PeriodKey) => reportService.getSalesBySource(p),
  statuses: (p: PeriodKey) => reportService.getSalesByStatus(p),
  products: (p: PeriodKey) => reportService.getTopSellers(p, 5),
  categories: (p: PeriodKey) => reportService.getProductsByCategory(p),
  customers: (p: PeriodKey) => reportService.getTopCustomers(p, 5),
  agents: (p: PeriodKey) => reportService.getLeaderboard('revenue', 5, asDays(periodRange(p))),
  drivers: (p: PeriodKey) => reportService.getDriverPerformance(p),
  failures: (p: PeriodKey) => reportService.getDeliveryFailureReasons(p),
}
export type Part = keyof typeof LOADERS
/** A part that isn't there could not be loaded: it is never shown as zero. */
export type Figures = { [K in Part]?: Awaited<ReturnType<typeof LOADERS[K]>> }
const PARTS = Object.keys(LOADERS) as Part[]

/** The dashboard's figures for a period, kept up to date. `figures` is null until they arrive. */
export function useDashboardData(period: PeriodKey) {
  const [state, setState] = useState<{ period: PeriodKey; figures: Figures } | null>(null)
  // Goes up with every load, so a slow one never replaces something newer.
  const latest = useRef(0)

  const load = useCallback(async () => {
    const mine = ++latest.current
    const results = await Promise.allSettled(PARTS.map(part => LOADERS[part](period)))
    if (mine !== latest.current) return
    const fresh = Object.fromEntries(results.flatMap((r, i) => r.status === 'fulfilled' ? [[PARTS[i], r.value]] : [])) as Figures
    // What fails to refresh keeps its last figures, but never those of another period.
    setState(had => ({ period, figures: had?.period === period ? { ...had.figures, ...fresh } : fresh }))
  }, [period])

  const wait = useRef<number | undefined>(undefined)
  const soon = useCallback(() => {
    window.clearTimeout(wait.current)
    wait.current = window.setTimeout(() => void load(), SETTLE_MS)
  }, [load])

  useEffect(() => {
    const newest = latest
    void load()
    return () => {
      newest.current++
      window.clearTimeout(wait.current)
    }
  }, [load])

  useLiveSignal('/topic/order-changes', soon)
  useLiveSignal('/topic/deliveries', soon)
  useLiveSignal('/topic/customer-dues', soon)
  useLiveSignal('/topic/expenses', soon)
  useLiveSignal('/topic/commissions', soon)

  // Changes made while the connection was down are never sent again.
  useEffect(() => {
    let dropped = false
    return onConnectionChange(connected => {
      if (!connected) dropped = true
      else if (dropped) {
        dropped = false
        soon()
      }
    })
  }, [soon])

  const figures = state?.period === period ? state.figures : null
  return { figures, missing: figures ? PARTS.filter(part => !(part in figures)) : [], reload: load }
}

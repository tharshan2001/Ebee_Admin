import { chartRange } from '@/hooks/useDashboardData'
import { daysBetween, periodDays } from '@/lib/periodDays'
import { previousDays } from '@/lib/previousDays'
import type { SalesTrend } from '@/services/reportService'
import { oneDay, type PeriodKey } from './periods'

export type Step = 'day' | 'week' | 'month'
export interface Bar {
  day: string
  label: string
  amount: number
  orders: number
  /** The bar of the period before that this one stands beside. */
  before: { amount: number; orders: number } | null
  /** Drawn quietly: a day around the one that was asked for. */
  around: boolean
}

const at = (iso: string) => new Date(`${iso}T00:00:00`)
const dayName = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short' })
const monthName = new Intl.DateTimeFormat('en-US', { month: 'short' })
const monthYear = new Intl.DateTimeFormat('en-US', { month: 'short', year: '2-digit' })

/** Days in weeks from the first one, or in calendar months. */
function group(days: string[], step: Step): string[][] {
  if (step === 'day') return days.map(day => [day])
  const groups: string[][] = []
  days.forEach((day, i) => {
    if (step === 'week' ? i % 7 === 0 : i === 0 || day.slice(0, 7) !== days[i - 1].slice(0, 7)) groups.push([])
    groups[groups.length - 1].push(day)
  })
  return groups
}

/** The bars of the sales chart: every day, week or month of the period, quiet ones too. */
export function salesBars(period: PeriodKey, trend: SalesTrend[], trendBefore: SalesTrend[] | undefined, now = new Date()): { step: Step; bars: Bar[] } {
  const range = chartRange(period, now)
  const days = oneDay(period) && range ? daysBetween(...range) : periodDays(period, trend.map(t => t.period), now)
  const step: Step = days.length > 95 ? 'month' : days.length > 31 ? 'week' : 'day'
  const total = (list: SalesTrend[]) => {
    const byDay = new Map(list.map(t => [t.period, t]))
    return (group: string[]) => group.reduce((sum, day) => ({
      amount: sum.amount + (byDay.get(day)?.totalRevenue ?? 0),
      orders: sum.orders + (byDay.get(day)?.totalOrders ?? 0),
    }), { amount: 0, orders: 0 })
  }
  const was = previousDays(period, now)
  const earlier = was && trendBefore && !oneDay(period) ? group(daysBetween(at(was.startDate), at(was.endDate)), step) : []
  const [now_, then] = [total(trend), total(trendBefore ?? [])]
  const groups = group(days, step)
  const years = new Set(days.map(day => day.slice(0, 4))).size
  return {
    step,
    bars: groups.map((g, i) => ({
      day: g[0],
      label: (step !== 'month' ? dayName : years > 1 ? monthYear : monthName).format(at(g[0])),
      ...now_(g),
      before: earlier[i] ? then(earlier[i]) : null,
      around: oneDay(period) && i < groups.length - 1,
    })),
  }
}

/** The top of the scale: a round number no bar goes over, and never less than 2 so half orders aren't marked. */
export function roundUp(peak: number) {
  const size = 10 ** Math.floor(Math.log10(Math.max(peak, 1)))
  return Math.max(2, [1, 2, 4, 5, 10].map(k => k * size).find(k => k >= peak) ?? peak)
}

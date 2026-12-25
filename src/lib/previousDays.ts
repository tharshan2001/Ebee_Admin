import { isoDay } from './date'

/**
 * The same stretch of the period before: on 10 December, "this month" is compared with 1 to 10 November,
 * not with all of November. Null when the period has nothing to compare with.
 */
export function previousDays(period: string, now = new Date()): { startDate: string; endDate: string } | null {
  const y = now.getFullYear(), m = now.getMonth(), d = now.getDate()
  const days = (start: Date, end: Date) => ({ startDate: isoDay(start), endDate: isoDay(end) })
  // The same date in an earlier month, or that month's last day when it is shorter.
  const sameDate = (year: number, month: number) => new Date(year, month, Math.min(d, new Date(year, month + 1, 0).getDate()))
  switch (period) {
    case 'today': return days(new Date(y, m, d - 1), new Date(y, m, d - 1))
    case 'this_week': {
      const sinceMonday = (now.getDay() + 6) % 7
      return days(new Date(y, m, d - sinceMonday - 7), new Date(y, m, d - 7))
    }
    case 'this_month': return days(new Date(y, m - 1, 1), sameDate(y, m - 1))
    case 'this_quarter': return days(new Date(y, m - (m % 3) - 3, 1), sameDate(y, m - 3))
    case 'this_year': return days(new Date(y - 1, 0, 1), sameDate(y - 1, m))
    default: return null
  }
}

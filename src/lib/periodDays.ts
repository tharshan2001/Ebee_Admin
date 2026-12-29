import { isoDay } from './date'

/** First and last day of a dashboard period, never past today. Null for "all time", which has no fixed start. */
export function periodRange(period: string, now = new Date()): [Date, Date] | null {
  const y = now.getFullYear(), m = now.getMonth(), d = now.getDate()
  const quarter = m - (m % 3)
  const monday = d - ((now.getDay() + 6) % 7)
  const today = new Date(y, m, d)
  switch (period) {
    case 'today': return [today, today]
    case 'yesterday': return [new Date(y, m, d - 1), new Date(y, m, d - 1)]
    case 'this_week': return [new Date(y, m, monday), today]
    case 'last_week': return [new Date(y, m, monday - 7), new Date(y, m, monday - 1)]
    case 'this_month': return [new Date(y, m, 1), today]
    case 'last_month': return [new Date(y, m - 1, 1), new Date(y, m, 0)]
    case 'this_quarter': return [new Date(y, quarter, 1), today]
    case 'last_quarter': return [new Date(y, quarter - 3, 1), new Date(y, quarter, 0)]
    case 'this_year': return [new Date(y, 0, 1), today]
    case 'last_year': return [new Date(y - 1, 0, 1), new Date(y - 1, 11, 31)]
    default: return null
  }
}

/** Every day from one to the other, both included. */
export function daysBetween(start: Date, end: Date): string[] {
  const days: string[] = []
  for (const day = new Date(start); day <= end; day.setDate(day.getDate() + 1)) days.push(isoDay(day))
  return days
}

/**
 * Every day of the period, not only the ones with sales: the server leaves quiet days out, and a chart
 * drawn from the rest joins the busy days as if nothing lay between them.
 * `known` are the days the server sent; "all time" runs from the first to the last of them.
 */
export function periodDays(period: string, known: string[], now = new Date()): string[] {
  const sorted = [...known].sort()
  const range = periodRange(period, now)
  if (!range && sorted.length === 0) return []
  const at = (iso: string) => new Date(`${iso}T00:00:00`)
  const days = daysBetween(...range ?? [at(sorted[0]), at(sorted[sorted.length - 1])] as [Date, Date])
  // A sale the server dates outside the range (its clock is ahead) is still shown.
  return [...new Set([...days, ...sorted])].sort()
}

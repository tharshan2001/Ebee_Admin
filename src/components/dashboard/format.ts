/** Whole rupees, for figures read at a glance. */
export const lkr = (n: number) => `${Math.round(n) < 0 ? '-' : ''}LKR ${Math.abs(Math.round(n)).toLocaleString('en-US')}`
/** To the cent, for sums that have to add up. */
export const cents = (n: number) => `${n < 0 ? '-' : ''}LKR ${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
export const count = (n: number) => n.toLocaleString('en-US')
/** "1.5M", for the side of a chart. */
export const short = (n: number) => n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)}K` : String(n)

/** "today", "yesterday" or "3 days ago", by the calendar. */
export function ago(iso: string, now = new Date()) {
  const midnight = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
  const days = Math.round((midnight(now) - midnight(new Date(iso))) / 864e5)
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${count(days)} days ago`
}

const fmt = (n: number | undefined | null) => (n ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const fmtCompact = (n: number | undefined | null) => {
  n = n ?? 0
  if (n >= 1000000) return `LKR ${(n / 1000000).toFixed(1)}M`
  if (n >= 1000) return `LKR ${(n / 1000).toFixed(1)}K`
  return `LKR ${fmt(n)}`
}
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const fmtPct = (n: number) => `${n.toFixed(1)}%`

/** What the figure beside a headline number is: the same days of the period before, except that yesterday is a whole day. */
const PREVIOUS_LABEL: Record<string, string> = {
  today: 'all of yesterday',
  this_week: 'by this day last week',
  this_month: 'by this day last month',
  this_quarter: 'by this point last quarter',
  this_year: 'by this day last year',
}
const previousLabel = (period: string) => PREVIOUS_LABEL[period] ?? 'last period'

export { previousLabel, fmt, fmtCompact, fmtDate, fmtPct }

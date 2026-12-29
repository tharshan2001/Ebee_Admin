/** `name` is on the menu, `than` is what its figures are compared with. The first four are always shown. */
export const PERIODS = [
  { key: 'today', name: 'Today', than: 'yesterday' },
  { key: 'this_week', name: 'This week', than: 'these days last week' },
  { key: 'this_month', name: 'This month', than: 'these days last month' },
  { key: 'last_month', name: 'Last month', than: 'the month before' },
  { key: 'yesterday', name: 'Yesterday', than: 'the day before' },
  { key: 'last_week', name: 'Last week', than: 'the week before' },
  { key: 'this_quarter', name: 'This quarter', than: 'these days last quarter' },
  { key: 'last_quarter', name: 'Last quarter', than: 'the quarter before' },
  { key: 'this_year', name: 'This year', than: 'these days last year' },
  { key: 'last_year', name: 'Last year', than: 'the year before' },
  { key: 'all', name: 'All time', than: '' },
] as const
export type PeriodKey = typeof PERIODS[number]['key']

export const periodOf = (key: string | null) => PERIODS.find(p => p.key === key) ?? PERIODS[2]
export const oneDay = (key: PeriodKey) => key === 'today' || key === 'yesterday'

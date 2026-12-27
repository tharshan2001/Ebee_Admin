import type { SalesByStatus, StatusTrendPoint } from '@/services/reportService'

const STATUS_COLORS: Record<string, string> = {
  DELIVERED: '#00b36b',
  PENDING: '#ff8a00',
  SHIPPED: '#1d6bff',
  PROCESSING: '#22c55e',
  CANCELLED: '#ff2d55',
  RETURNED: '#a233ff',
  CONFIRMED: '#00b8d9',
}

export const statusColor = (status: string) => STATUS_COLORS[status] ?? '#6b7280'
export const statusLabel = (status: string) => status.charAt(0) + status.slice(1).toLowerCase()

export interface StatusLayer {
  status: string
  color: string
  total: number
  /** Share of all orders in the period, 0 to 100. */
  percent: number
  /** Orders per day, one value for each day in `days`. */
  values: number[]
}

export interface StatusChartData {
  /** ISO dates, every day of the period, so quiet days show as zero. */
  days: string[]
  /** Biggest status first. */
  layers: StatusLayer[]
  total: number
  revenue: number
  max: number
  peak: { day: string; count: number } | null
}

const DAY_MS = 86_400_000
const iso = (d: Date) => d.toISOString().slice(0, 10)

/** Turns the per-day, per-status rows into one series per status over a continuous run of days. */
export function buildStatusChart(points: StatusTrendPoint[], byStatus: SalesByStatus[], period: string[] = []): StatusChartData | null {
  if (points.length === 0) return null
  const times = [...points.map(p => p.day), ...period].map(d => Date.parse(d))
  const first = Math.min(...times)
  const last = Math.max(...times)
  const days: string[] = []
  for (let t = first; t <= last; t += DAY_MS) days.push(iso(new Date(t)))
  const index = new Map(days.map((d, i) => [d, i]))

  const byName = new Map<string, number[]>()
  for (const p of points) {
    const row = byName.get(p.status) ?? new Array<number>(days.length).fill(0)
    row[index.get(p.day) ?? 0] += p.count
    byName.set(p.status, row)
  }

  const total = points.reduce((n, p) => n + p.count, 0)
  const layers: StatusLayer[] = [...byName.entries()]
    .map(([status, values]) => {
      const sum = values.reduce((a, b) => a + b, 0)
      return { status, color: statusColor(status), total: sum, percent: total ? (sum / total) * 100 : 0, values }
    })
    .sort((a, b) => b.total - a.total)

  const perDay = days.map((_, i) => layers.reduce((n, l) => n + l.values[i], 0))
  const peakAt = perDay.indexOf(Math.max(...perDay))
  return {
    days,
    layers,
    total,
    revenue: byStatus.reduce((n, s) => n + s.totalRevenue, 0),
    max: Math.max(1, ...layers.flatMap(l => l.values)),
    peak: peakAt >= 0 ? { day: days[peakAt], count: perDay[peakAt] } : null,
  }
}

/** A round top for the y axis: 7 becomes 8, 148 becomes 150. */
export function niceMax(n: number) {
  const pow = 10 ** Math.floor(Math.log10(n))
  const step = [1, 2, 2.5, 5, 10].find(s => n <= s * pow) ?? 10
  return step * pow
}

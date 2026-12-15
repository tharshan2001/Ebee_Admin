import { Archive, Cookie } from 'lucide-react'
import { WalletIcon, ShoppingCartIcon } from '@animateicons/react/lucide'
import KpiPanels, { type KpiPanel } from './KpiPanels'
import { fmtCompact } from './dashboard-utils'
import type { SalesSummary, InventorySummary, SalesTrend } from '@/services/reportService'

type Change = Pick<KpiPanel, 'change' | 'changeTone' | 'note'>

/** A plain comparison with the previous period. An empty period shows what the last one was instead of -100%. */
function compare(current: number, previous: number | undefined, format: (n: number) => string): Change {
  if (!previous) return {}
  const note = `${format(previous)} last period`
  if (current === previous || current === 0) return { note }
  const pct = ((current - previous) / previous) * 100
  return { change: `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`, changeTone: pct >= 0 ? 'up' : 'down', note }
}

/** The last few days of a daily series, for the small bars. */
const recent = (days: SalesTrend[], pick: (d: SalesTrend) => number | null) => days.slice(-8).map(d => pick(d) ?? 0)

interface DashboardKpiGridProps {
  salesSummary: SalesSummary | null
  prevSalesSummary: SalesSummary | null
  inventorySummary: InventorySummary | null
  /** The daily sales series, for the bars. Empty while it loads. */
  trendData: SalesTrend[]
  /** Products at or below their reorder level; null while the list loads. */
  lowStockCount: number | null
}

export default function DashboardKpiGrid({ salesSummary: s, prevSalesSummary: prev, inventorySummary: inv, trendData, lowStockCount }: DashboardKpiGridProps) {
  const count = (n: number) => String(Math.round(n))
  const stockNote = lowStockCount === null ? undefined : lowStockCount === 0 ? 'All above reorder level' : `${lowStockCount} below reorder level`
  return (
    <KpiPanels items={[
      { label: 'Revenue', value: s ? s.totalRevenue : null, format: fmtCompact, icon: WalletIcon, color: '#2563eb',
        trend: recent(trendData, d => d.totalRevenue), ...(s ? compare(s.totalRevenue, prev?.totalRevenue, fmtCompact) : {}) },
      { label: 'Orders', value: s ? s.totalOrders : null, format: count, icon: ShoppingCartIcon, color: '#059669',
        trend: recent(trendData, d => d.totalOrders), ...(s ? compare(s.totalOrders, prev?.totalOrders, count) : {}) },
      { label: 'Stock value', value: inv ? inv.totalStockValue : null, format: fmtCompact, icon: Archive, color: '#d97706', note: stockNote },
      { label: 'Commission', value: s ? s.totalCommission : null, format: fmtCompact, icon: Cookie, color: '#dc2626',
        trend: recent(trendData, d => d.totalCommission), ...(s ? compare(s.totalCommission, prev?.totalCommission, fmtCompact) : {}) },
    ]} />
  )
}

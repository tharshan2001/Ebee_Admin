import { Archive, Cookie } from 'lucide-react'
import { WalletIcon, ShoppingCartIcon } from '@animateicons/react/lucide'
import KpiPanels, { type KpiPanel } from './KpiPanels'
import { fmtCompact, previousLabel } from './dashboard-utils'
import type { SalesSummary, InventorySummary } from '@/services/reportService'

type Change = Pick<KpiPanel, 'change' | 'changeTone' | 'note'>

/**
 * A plain comparison with the same days of the previous period. An empty period shows what the last one was instead
 * of -100%, and today, which is not over yet, gets no percentage against the whole of yesterday.
 */
function compare(current: number, previous: number | undefined, format: (n: number) => string, period: string): Change {
  if (!previous) return {}
  const note = `${format(previous)} ${previousLabel(period)}`
  if (current === previous || current === 0 || period === 'today') return { note }
  const pct = ((current - previous) / previous) * 100
  return { change: `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`, changeTone: pct >= 0 ? 'up' : 'down', note }
}

interface DashboardKpiGridProps {
  salesSummary: SalesSummary | null
  prevSalesSummary: SalesSummary | null
  period: string
  inventorySummary: InventorySummary | null
  /** Products at or below their reorder level; null while the list loads. */
  lowStockCount: number | null
}

export default function DashboardKpiGrid({ salesSummary: s, prevSalesSummary: prev, period, inventorySummary: inv, lowStockCount }: DashboardKpiGridProps) {
  const count = (n: number) => String(Math.round(n))
  const stockNote = lowStockCount === null ? undefined : lowStockCount === 0 ? 'All above reorder level' : `${lowStockCount} below reorder level`
  return (
    <KpiPanels items={[
      { label: 'Sales', value: s ? s.totalRevenue : null, format: fmtCompact, icon: WalletIcon, color: '#0a5cff',
        ...(s ? compare(s.totalRevenue, prev?.totalRevenue, fmtCompact, period) : {}) },
      { label: 'Number of sales', value: s ? s.totalOrders : null, format: count, icon: ShoppingCartIcon, color: '#00a86b',
        ...(s ? compare(s.totalOrders, prev?.totalOrders, count, period) : {}) },
      { label: 'Stock value', value: inv ? inv.totalStockValue : null, format: fmtCompact, icon: Archive, color: '#ff8a00', note: stockNote },
      { label: 'Commission', value: s ? s.totalCommission : null, format: fmtCompact, icon: Cookie, color: '#ff1744',
        ...(s ? compare(s.totalCommission, prev?.totalCommission, fmtCompact, period) : {}) },
    ]} />
  )
}

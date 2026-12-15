import { Archive, Cookie } from 'lucide-react'
import { WalletIcon, ShoppingCartIcon } from '@animateicons/react/lucide'
import KpiPanels, { type KpiPanel } from './KpiPanels'
import { fmtCompact } from './dashboard-utils'
import type { SalesSummary, InventorySummary } from '@/services/reportService'

type Change = Pick<KpiPanel, 'change' | 'changeTone' | 'note'>

/** A plain comparison with the previous period. An empty period shows what the last one was instead of -100%. */
function compare(current: number, previous: number | undefined, format: (n: number) => string): Change {
  if (!previous || current === previous) return {}
  if (current === 0) return { note: `${format(previous)} in the previous period` }
  const pct = ((current - previous) / previous) * 100
  return { change: `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`, changeTone: pct >= 0 ? 'up' : 'down', note: 'vs last period' }
}

interface DashboardKpiGridProps {
  salesSummary: SalesSummary | null
  prevSalesSummary: SalesSummary | null
  inventorySummary: InventorySummary | null
}

export default function DashboardKpiGrid({ salesSummary: s, prevSalesSummary: prev, inventorySummary: inv }: DashboardKpiGridProps) {
  const count = (n: number) => String(Math.round(n))
  return (
    <KpiPanels items={[
      { label: 'Total Revenue', value: s ? s.totalRevenue : null, format: fmtCompact, icon: WalletIcon, color: '#2563eb',
        ...(s ? compare(s.totalRevenue, prev?.totalRevenue, fmtCompact) : {}) },
      { label: 'Total Orders', value: s ? s.totalOrders : null, format: count, icon: ShoppingCartIcon, color: '#059669',
        ...(s ? compare(s.totalOrders, prev?.totalOrders, count) : {}) },
      { label: 'Stock Value', value: inv ? inv.totalStockValue : null, format: fmtCompact, icon: Archive, color: '#d97706' },
      { label: 'Commission', value: s ? s.totalCommission : null, format: fmtCompact, icon: Cookie, color: '#7c3aed',
        ...(s ? compare(s.totalCommission, prev?.totalCommission, fmtCompact) : {}) },
    ]} />
  )
}

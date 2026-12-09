import { KpiStrip } from '@/components/ui/kpi-strip'
import { Archive, Cookie } from 'lucide-react'
import { WalletIcon, ShoppingCartIcon } from '@animateicons/react/lucide'
import { fmtCompact } from './dashboard-utils'
import type { SalesSummary, InventorySummary } from '@/services/reportService'

type Hint = { hint?: string; hintTone?: 'up' | 'down' }

/** A plain comparison with the previous period. An empty period shows what the last one was instead of -100%. */
function compare(current: number, previous: number | undefined, format: (n: number) => string): Hint {
  if (!previous || current === previous) return {}
  if (current === 0) return { hint: `${format(previous)} in the previous period` }
  const pct = ((current - previous) / previous) * 100
  return { hint: `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}% vs previous period`, hintTone: pct >= 0 ? 'up' : 'down' }
}

interface DashboardKpiGridProps {
  salesSummary: SalesSummary | null
  prevSalesSummary: SalesSummary | null
  inventorySummary: InventorySummary | null
}

export default function DashboardKpiGrid({ salesSummary: s, prevSalesSummary: prev, inventorySummary: inv }: DashboardKpiGridProps) {
  const count = (n: number) => String(n)
  return (
    <KpiStrip items={[
      { label: 'Total Revenue', value: s ? fmtCompact(s.totalRevenue) : '—', icon: WalletIcon, tone: 'success',
        ...(s ? compare(s.totalRevenue, prev?.totalRevenue, fmtCompact) : {}) },
      { label: 'Total Orders', value: s ? String(s.totalOrders) : '—', icon: ShoppingCartIcon, tone: 'info',
        ...(s ? compare(s.totalOrders, prev?.totalOrders, count) : {}) },
      { label: 'Stock Value', value: inv ? fmtCompact(inv.totalStockValue) : '—', icon: Archive, tone: 'warning' },
      { label: 'Commission', value: s ? fmtCompact(s.totalCommission) : '—', icon: Cookie, tone: 'purple',
        ...(s ? compare(s.totalCommission, prev?.totalCommission, fmtCompact) : {}) },
    ]} />
  )
}

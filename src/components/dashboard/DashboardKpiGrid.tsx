import { KpiStrip } from '@/components/ui/kpi-strip'
import { Archive, Cookie } from 'lucide-react'
import { WalletIcon, ShoppingCartIcon } from '@animateicons/react/lucide'
import { fmtCompact } from './dashboard-utils'
import type { SalesSummary, InventorySummary } from '@/services/reportService'

function pctChange(current: number, previous: number) {
  if (!previous || current === previous) return undefined
  const pct = ((current - previous) / previous) * 100
  return {
    change: `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`,
    trend: pct >= 0 ? 'up' as const : 'down' as const,
  }
}

interface DashboardKpiGridProps {
  salesSummary: SalesSummary | null
  prevSalesSummary: SalesSummary | null
  inventorySummary: InventorySummary | null
}

export default function DashboardKpiGrid({ salesSummary: s, prevSalesSummary, inventorySummary: inv }: DashboardKpiGridProps) {
  const hintOf = (change: ReturnType<typeof pctChange>) =>
    change ? { hint: `${change.change} vs previous period`, hintTone: change.trend } : {}
  return (
    <KpiStrip items={[
      { label: 'Total Revenue', value: s ? fmtCompact(s.totalRevenue) : 'LKR 0', icon: WalletIcon, tone: 'success',
        ...hintOf(s ? pctChange(s.totalRevenue, prevSalesSummary?.totalRevenue ?? 0) : undefined) },
      { label: 'Total Orders', value: s ? String(s.totalOrders) : '0', icon: ShoppingCartIcon, tone: 'info',
        ...hintOf(s ? pctChange(s.totalOrders, prevSalesSummary?.totalOrders ?? 0) : undefined) },
      { label: 'Stock Value', value: inv ? fmtCompact(inv.totalStockValue) : '0', icon: Archive, tone: 'warning' },
      { label: 'Commission', value: s ? fmtCompact(s.totalCommission) : 'LKR 0', icon: Cookie, tone: 'purple',
        ...hintOf(s ? pctChange(s.totalCommission, prevSalesSummary?.totalCommission ?? 0) : undefined) },
    ]} />
  )
}

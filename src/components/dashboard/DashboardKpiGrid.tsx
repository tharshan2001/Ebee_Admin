import { motion } from 'motion/react'
import { staggerItem } from '@/lib/animation'
import { MetricCard } from '@/components/ui/metric-card'
import { Wallet, ShoppingCart, Archive, Cookie } from 'lucide-react'
import { fmtCompact } from './dashboard-utils'
import type { SalesSummary, InventorySummary, ProfitLoss } from '@/services/reportService'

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
  profitLoss: ProfitLoss | null
}

export default function DashboardKpiGrid({ salesSummary: s, prevSalesSummary, inventorySummary: inv, profitLoss: pl }: DashboardKpiGridProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {[{
        title: 'Total Revenue', value: s ? fmtCompact(s.totalRevenue) : 'LKR 0',
        subtitle: pl && pl.collectedRevenue != null ? `Collected: ${fmtCompact(pl.collectedRevenue)} | Outstanding: ${fmtCompact(pl.outstandingRevenue)}` : undefined,
        icon: Wallet, color: 'bg-emerald-500/60',
        change: s ? pctChange(s.totalRevenue, prevSalesSummary?.totalRevenue ?? 0) : undefined,
      }, {
        title: 'Total Orders', value: s ? String(s.totalOrders) : '0',
        icon: ShoppingCart, color: 'bg-blue-500/60',
        change: s ? pctChange(s.totalOrders, prevSalesSummary?.totalOrders ?? 0) : undefined,
      }, {
        title: 'Stock Value', value: inv ? fmtCompact(inv.totalStockValue) : '0',
        icon: Archive, color: 'bg-rose-500',
      }, {
        title: 'Commission', value: s ? fmtCompact(s.totalCommission) : 'LKR 0',
        icon: Cookie, color: 'bg-yellow-400/60',
        change: s ? pctChange(s.totalCommission, prevSalesSummary?.totalCommission ?? 0) : undefined,
      }].map((kpi) => (
        <motion.div key={kpi.title} variants={staggerItem}>
          <MetricCard
            icon={kpi.icon}
            iconColor={kpi.color}
            label={kpi.title}
            value={kpi.value}
            subtitle={kpi.subtitle}
            trend={kpi.change?.change ? { value: kpi.change.change, direction: kpi.change.trend } : undefined}
          />
        </motion.div>
      ))}
    </div>
  )
}

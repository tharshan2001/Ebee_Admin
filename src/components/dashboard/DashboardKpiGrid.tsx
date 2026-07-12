import { motion } from 'motion/react'
import { staggerItem } from '@/lib/animation'
import { MetricCard } from '@/components/ui/metric-card'
import { KpiSquircleIcon } from './KpiSquircleIcon'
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
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {[{
        title: 'Total Revenue', value: s ? fmtCompact(s.totalRevenue) : 'LKR 0',
        icon: () => <KpiSquircleIcon icon={WalletIcon} gradient="from-emerald-400 to-emerald-600" />,
        change: s ? pctChange(s.totalRevenue, prevSalesSummary?.totalRevenue ?? 0) : undefined,
      }, {
        title: 'Total Orders', value: s ? String(s.totalOrders) : '0',
        icon: () => <KpiSquircleIcon icon={ShoppingCartIcon} gradient="from-blue-400 to-blue-600" />,
        change: s ? pctChange(s.totalOrders, prevSalesSummary?.totalOrders ?? 0) : undefined,
      }, {
        title: 'Stock Value', value: inv ? fmtCompact(inv.totalStockValue) : '0',
        icon: () => <KpiSquircleIcon icon={Archive} gradient="from-rose-400 to-rose-600" />,
      }, {
        title: 'Commission', value: s ? fmtCompact(s.totalCommission) : 'LKR 0',
        icon: () => <KpiSquircleIcon icon={Cookie} gradient="from-yellow-400 to-amber-500" />,
        change: s ? pctChange(s.totalCommission, prevSalesSummary?.totalCommission ?? 0) : undefined,
      }].map((kpi) => (
        <motion.div key={kpi.title} variants={staggerItem}>
          <MetricCard
            icon={kpi.icon}
            variant="squircle"
            label={kpi.title}
            value={kpi.value}
            trend={kpi.change?.change ? { value: kpi.change.change, direction: kpi.change.trend } : undefined}
          />
        </motion.div>
      ))}
    </div>
  )
}

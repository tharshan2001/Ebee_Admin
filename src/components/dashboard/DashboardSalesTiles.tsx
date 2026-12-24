import { CalendarCheck, Clock, Receipt, Undo2 } from 'lucide-react'
import KpiPanels from './KpiPanels'
import { fmtCompact, fmtDate, previousLabel } from './dashboard-utils'
import type { SalesSummary, SalesTrend, SalesByStatus, ProfitLoss } from '@/services/reportService'

interface DashboardSalesTilesProps {
  salesSummary: SalesSummary | null
  prevSalesSummary: SalesSummary | null
  period: string
  profitLoss: ProfitLoss | null
  /** Null while the lists load, so those tiles show a dash instead of zero. */
  salesTrend: SalesTrend[] | null
  salesByStatus: SalesByStatus[] | null
}

const count = (n: number) => String(Math.round(n))

/** The sales figures that sit under the headline cards: average sale, what is still owed, returns, and the best day. */
export default function DashboardSalesTiles({ salesSummary: s, prevSalesSummary: prev, period, profitLoss, salesTrend, salesByStatus }: DashboardSalesTilesProps) {
  const returned = salesByStatus ? salesByStatus.find(r => r.status === 'RETURNED') : null
  const best = salesTrend ? salesTrend.reduce<SalesTrend | null>((top, d) => (d.totalRevenue > (top?.totalRevenue ?? 0) ? d : top), null) : null

  let change: { change?: string; changeTone?: 'up' | 'down' } = {}
  if (s && prev?.averageOrderValue && s.averageOrderValue && s.averageOrderValue !== prev.averageOrderValue) {
    const pct = ((s.averageOrderValue - prev.averageOrderValue) / prev.averageOrderValue) * 100
    change = { change: `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`, changeTone: pct >= 0 ? 'up' : 'down' }
  }

  return (
    <KpiPanels items={[
      { label: 'Average sale', value: s ? s.averageOrderValue : null, format: fmtCompact, icon: Receipt, color: '#0a5cff',
        note: prev?.averageOrderValue ? `${fmtCompact(prev.averageOrderValue)} ${previousLabel(period)}` : undefined, ...change },
      { label: 'Outstanding', value: profitLoss ? profitLoss.outstandingRevenue : null, format: fmtCompact, icon: Clock, color: '#ff8a00',
        note: profitLoss ? `of ${fmtCompact(profitLoss.totalRevenue)} sales` : undefined },
      { label: 'Returned sales', value: salesByStatus ? (returned?.count ?? 0) : null, format: count, icon: Undo2, color: '#7c3aed',
        note: returned ? `${fmtCompact(returned.totalRevenue)} returned` : salesByStatus ? 'None this period' : undefined },
      { label: 'Best day', value: best ? best.totalRevenue : salesTrend ? 0 : null, format: fmtCompact, icon: CalendarCheck, color: '#00a86b',
        note: best ? `${fmtDate(best.period)}, ${best.totalOrders} ${best.totalOrders === 1 ? 'sale' : 'sales'}` : salesTrend ? 'No sales yet' : undefined },
    ]} />
  )
}

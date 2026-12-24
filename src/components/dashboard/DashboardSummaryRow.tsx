import { Truck, Archive, CircleDollarSign } from 'lucide-react'
import { WalletIcon } from '@animateicons/react/lucide'
import { Card, CardContent } from '@/components/ui/card'
import { fmt, fmtCompact, fmtPct } from './dashboard-utils'
import type { DeliverySummary, InventorySummary, ProfitLoss, CommissionLiability } from '@/services/reportService'

interface DashboardSummaryRowProps {
  deliverySummary: DeliverySummary | null
  inventorySummary: InventorySummary | null
  profitLoss: ProfitLoss | null
  commissionLiability: CommissionLiability | null
}

export default function DashboardSummaryRow({ deliverySummary: ds, inventorySummary: inv, profitLoss: pl, commissionLiability: cl }: DashboardSummaryRowProps) {
  return (
    <div className="grid grid-cols-4 gap-4">
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-muted">
              <Truck className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
            <span className="text-xs font-medium text-foreground">Deliveries</span>
          </div>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between"><span className="text-muted-foreground">Total</span><span className="tabular-nums font-medium">{ds?.totalDeliveries ?? '—'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Success</span><span className="tabular-nums font-medium text-success-foreground">{ds?.successCount ?? '—'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Failed</span><span className="tabular-nums font-medium text-destructive">{ds?.failCount ?? '—'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Rate</span><span className="tabular-nums font-medium">{ds ? fmtPct(ds.successRate) : '—'}</span></div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-muted">
              <Archive className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
            <span className="text-xs font-medium text-foreground">Inventory</span>
          </div>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between"><span className="text-muted-foreground">Stock Qty</span><span className="tabular-nums font-medium">{inv?.totalStockQty ?? '—'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Low Stock</span><span className="tabular-nums font-medium text-warning-foreground">{inv?.lowStockCount ?? '—'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Out of Stock</span><span className="tabular-nums font-medium text-destructive">{inv?.outOfStockCount ?? '—'}</span></div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-muted">
              <CircleDollarSign className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
            <span className="text-xs font-medium text-foreground">Profit & Loss</span>
          </div>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between"><span className="text-muted-foreground">Sales</span><span className="tabular-nums font-medium text-success-foreground">{pl ? fmtCompact(pl.totalRevenue) : '—'}</span></div>
            <div className="flex justify-between pl-3"><span className="text-muted-foreground">Collected</span><span className="tabular-nums font-medium text-success-foreground">{pl ? fmtCompact(pl.collectedRevenue) : '—'}</span></div>
            <div className="flex justify-between pl-3"><span className="text-muted-foreground">Outstanding</span><span className="tabular-nums font-medium">{pl ? fmtCompact(pl.outstandingRevenue) : '—'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">COGS</span><span className="tabular-nums font-medium text-destructive">{pl ? fmtCompact(pl.totalCostPrice) : '—'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Gross Margin</span><span className="tabular-nums font-medium">{pl ? fmtPct(pl.grossMargin) : '—'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Commissions</span><span className="tabular-nums font-medium text-destructive">{pl ? `-${fmtCompact(pl.totalCommissions)}` : '—'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Expenses</span><span className="tabular-nums font-medium text-destructive">{pl ? `-${fmtCompact(pl.totalExpenses)}` : '—'}</span></div>
            {pl && (pl.stockLosses ?? 0) > 0 && (
              <div className="flex justify-between"><span className="text-muted-foreground">Stock losses</span><span className="tabular-nums font-medium text-destructive">{`-${fmtCompact(pl.stockLosses ?? 0)}`}</span></div>
            )}
            <div className="flex justify-between"><span className="text-muted-foreground">Net Profit</span><span className="tabular-nums font-medium">{pl ? fmtCompact(pl.netProfit) : '—'}</span></div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-muted">
              <WalletIcon className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
            <span className="text-xs font-medium text-foreground">Commission</span>
          </div>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between"><span className="text-muted-foreground">Unpaid</span><span className="tabular-nums font-medium text-foreground">{cl ? `LKR ${fmt(cl.totalUnpaid)}` : '—'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Approved</span><span className="tabular-nums font-medium text-success-foreground">{cl ? `LKR ${fmt(cl.approvedAmount)}` : '—'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Processing</span><span className="tabular-nums font-medium text-warning-foreground">{cl ? `LKR ${fmt(cl.processingAmount)}` : '—'}</span></div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

import { Truck, Archive, CircleDollarSign } from 'lucide-react'
import { WalletIcon } from '@animateicons/react/lucide'
import { Card, CardContent } from '@/components/ui/card'
import { fmt, fmtCompact, fmtPct } from './dashboard-utils'
import type { DeliverySummary, InventorySummary, ProfitLoss, CommissionLiability, SalesSummary } from '@/services/reportService'

interface DashboardSummaryRowProps {
  deliverySummary: DeliverySummary | null
  inventorySummary: InventorySummary | null
  profitLoss: ProfitLoss | null
  commissionLiability: CommissionLiability | null
  salesSummary: SalesSummary | null
}

export default function DashboardSummaryRow({ deliverySummary: ds, inventorySummary: inv, profitLoss: pl, commissionLiability: cl, salesSummary: s }: DashboardSummaryRowProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-100">
              <Truck className="h-3.5 w-3.5 text-blue-600" />
            </div>
            <span className="text-xs font-medium text-foreground">Deliveries</span>
          </div>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between"><span className="text-muted-foreground">Total</span><span className="tabular-nums font-medium">{ds?.totalDeliveries ?? 0}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Success</span><span className="tabular-nums font-medium text-emerald-600">{ds?.successCount ?? 0}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Failed</span><span className="tabular-nums font-medium text-destructive">{ds?.failCount ?? 0}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Rate</span><span className="tabular-nums font-medium">{ds ? fmtPct(ds.successRate) : '0%'}</span></div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-100">
              <Archive className="h-3.5 w-3.5 text-slate-600" />
            </div>
            <span className="text-xs font-medium text-foreground">Inventory</span>
          </div>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between"><span className="text-muted-foreground">Stock Qty</span><span className="tabular-nums font-medium">{inv?.totalStockQty ?? 0}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Stock Value</span><span className="tabular-nums font-medium">{inv ? fmtCompact(inv.totalStockValue) : '0'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Low Stock</span><span className="tabular-nums font-medium text-yellow-500">{inv?.lowStockCount ?? 0}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Out of Stock</span><span className="tabular-nums font-medium text-destructive">{inv?.outOfStockCount ?? 0}</span></div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-100">
              <CircleDollarSign className="h-3.5 w-3.5 text-emerald-600" />
            </div>
            <span className="text-xs font-medium text-foreground">Profit & Loss</span>
          </div>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between"><span className="text-muted-foreground">Revenue</span><span className="tabular-nums font-medium text-emerald-600">{pl ? fmtCompact(pl.totalRevenue) : '0'}</span></div>
            <div className="flex justify-between pl-3"><span className="text-muted-foreground">├ Collected</span><span className="tabular-nums font-medium text-emerald-600">{pl ? fmtCompact(pl.collectedRevenue) : '0'}</span></div>
            <div className="flex justify-between pl-3"><span className="text-muted-foreground">└ Outstanding</span><span className="tabular-nums font-medium">{pl ? fmtCompact(pl.outstandingRevenue) : '0'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">COGS</span><span className="tabular-nums font-medium text-destructive">{pl ? fmtCompact(pl.totalCostPrice) : '0'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Gross Margin</span><span className="tabular-nums font-medium">{pl ? fmtPct(pl.grossMargin) : '0%'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Commissions</span><span className="tabular-nums font-medium text-destructive">{pl ? `-${fmtCompact(pl.totalCommissions)}` : '0'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Expenses</span><span className="tabular-nums font-medium text-destructive">{pl ? `-${fmtCompact(pl.totalExpenses)}` : '0'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Net Profit</span><span className="tabular-nums font-medium">{pl ? fmtCompact(pl.netProfit) : '0'}</span></div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-yellow-100">
              <WalletIcon className="h-3.5 w-3.5 text-yellow-500" />
            </div>
            <span className="text-xs font-medium text-foreground">Commission</span>
          </div>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between"><span className="text-muted-foreground">Unpaid</span><span className="tabular-nums font-medium text-foreground">{cl ? `LKR ${fmt(cl.totalUnpaid)}` : '0'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Approved</span><span className="tabular-nums font-medium text-emerald-600">{cl ? `LKR ${fmt(cl.approvedAmount)}` : '0'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Processing</span><span className="tabular-nums font-medium text-yellow-500">{cl ? `LKR ${fmt(cl.processingAmount)}` : '0'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Total Commissions</span><span className="tabular-nums font-medium">{s ? fmtCompact(s.totalCommission) : '0'}</span></div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

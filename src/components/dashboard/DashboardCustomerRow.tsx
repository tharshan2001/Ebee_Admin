import { XCircle, Receipt } from 'lucide-react'
import { UsersIcon, UserCheckIcon, ShoppingCartIcon } from '@animateicons/react/lucide'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { fmt, fmtPct } from './dashboard-utils'
import type { CustomerSummary, OrderSummary, SalesSummary } from '@/services/reportService'
import type { OrderResponse } from '@/services/orderService'

function MiniStat({ title, value, icon: Icon, color }: { title: string; value: string; icon: React.ElementType; color: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${color}`}>
        <Icon className="h-4 w-4 text-white" />
      </div>
      <div>
        <p className="text-sm text-muted-foreground">{title}</p>
        <p className="text-sm font-semibold tabular-nums text-foreground">{value}</p>
      </div>
    </div>
  )
}

interface DashboardCustomerRowProps {
  customerSummary: CustomerSummary | null
  orderSummary: OrderSummary | null
  salesSummary: SalesSummary | null
  todayOrders: OrderResponse[]
}

export default function DashboardCustomerRow({ customerSummary: cs, orderSummary: os, salesSummary: s, todayOrders }: DashboardCustomerRowProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card>
        <CardHeader><CardTitle>Customer</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <MiniStat title="Customers" value={String(cs?.totalCustomers ?? 0)} icon={UsersIcon} color="bg-indigo-500" />
            <MiniStat title="Repeat Rate" value={cs ? fmtPct(cs.repeatRate) : '0%'} icon={UserCheckIcon} color="bg-teal-500" />
            <MiniStat title="Cancellation" value={os ? fmtPct(os.cancellationRate) : '0%'} icon={XCircle} color="bg-slate-600" />
            <MiniStat title="Avg Order Value" value={s ? `LKR ${fmt(s.averageOrderValue)}` : 'LKR 0'} icon={Receipt} color="bg-violet-500" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Today{'’'}s Orders</CardTitle></CardHeader>
        <CardContent className="p-0">
          {todayOrders.length === 0 ? (
            <div className="p-6"><EmptyState icon={ShoppingCartIcon} title="No orders today" /></div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order #</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {todayOrders.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="text-xs font-medium">{o.orderNumber}</TableCell>
                    <TableCell className="text-xs text-right tabular-nums">LKR {fmt(o.totalAmount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

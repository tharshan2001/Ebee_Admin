import { ShoppingCartIcon } from '@animateicons/react/lucide'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { fmt } from './dashboard-utils'
import type { OrderResponse } from '@/services/orderService'

interface DashboardTodayOrdersProps {
  todayOrders: OrderResponse[]
}

export default function DashboardTodayOrders({ todayOrders }: DashboardTodayOrdersProps) {
  return (
    <Card className="h-[340px]">
      <CardHeader className="shrink-0"><CardTitle>Today{'’'}s Orders</CardTitle></CardHeader>
      <CardContent className="p-0 flex min-h-0 flex-1 overflow-y-auto scrollbar-hide">
        {todayOrders.length === 0 ? (
          <div className="w-full p-6"><EmptyState icon={ShoppingCartIcon} title="No orders today" /></div>
        ) : (
          <Table className="w-full">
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
  )
}

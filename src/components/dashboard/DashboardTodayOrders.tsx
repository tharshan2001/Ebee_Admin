import { ShoppingCartIcon } from '@animateicons/react/lucide'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { DataTable } from '@/components/ui/data-table'
import { fmt } from './dashboard-utils'
import type { OrderResponse } from '@/services/orderService'

interface DashboardTodayOrdersProps {
  todayOrders: OrderResponse[]
  failed?: boolean
}

export default function DashboardTodayOrders({ todayOrders, failed }: DashboardTodayOrdersProps) {
  return (
    <Card className="h-[400px]">
      <CardHeader className="shrink-0"><CardTitle>Today{'’'}s Orders</CardTitle></CardHeader>
      <CardContent className="p-0 flex min-h-0 flex-1 overflow-y-auto scrollbar-hide">
        {todayOrders.length === 0 ? (
          <div className="w-full p-6"><EmptyState icon={ShoppingCartIcon} title={failed ? 'Couldn’t load today’s orders' : 'No orders today'} /></div>
        ) : (
          <DataTable
            rows={todayOrders}
            getRowKey={(o) => o.id}
            frame={false}
            className="w-full"
            tableClassName="w-full"
            columns={[
              { id: 'order', header: 'Order #', className: 'text-xs font-medium',
                cell: (o) => (
                  <>
                    {o.orderNumber}
                  </>
                ) },
              { id: 'amount', header: 'Amount', align: 'right', className: 'text-xs tabular-nums',
                cell: (o) => (
                  <>
                    LKR {fmt(o.totalAmount)}
                  </>
                ) },
            ]}
          />
        )}
      </CardContent>
    </Card>
  )
}

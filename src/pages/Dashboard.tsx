import {
  ShoppingCart,
  Users,
  DollarSign,
  Truck,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { NumberTicker } from '@/components/ui/number-ticker'
import { BlurFade } from '@/components/ui/blur-fade'

const kpis = [
  { name: 'Orders Today', value: 47, change: '+12%', trend: 'up', icon: ShoppingCart, prefix: '' },
  { name: 'Active Agents', value: 128, change: '+5%', trend: 'up', icon: Users, prefix: '' },
  { name: 'Commission Locked', value: 12450, change: '+$2,100', trend: 'up', icon: DollarSign, prefix: '$' },
  { name: 'Deliveries Today', value: 34, change: '-3%', trend: 'down', icon: Truck, prefix: '' },
]

const statusBadges: Record<string, { className: string; label: string }> = {
  processing: { className: 'border-brand-green/30 text-brand-green', label: 'Processing' },
  out_for_delivery: { className: 'border-blue-300 text-blue-600', label: 'Out for Delivery' },
  delivered: { className: 'border-emerald-200 text-emerald-600', label: 'Delivered' },
  locked: { className: 'border-amber-200 text-amber-600', label: 'Commission Locked' },
}

export default function Dashboard() {
  return (
    <div>
      <BlurFade>
        <div className="md:flex md:items-center md:justify-between">

          <div className="mt-4 flex md:ml-auto md:mt-0">
            <Button variant="outline" size="sm">Export Report</Button>
          </div>
        </div>
      </BlurFade>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi, idx) => (
          <BlurFade key={kpi.name} delay={idx * 0.05}>
            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-steel">{kpi.name}</p>
                    <p className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                      {kpi.prefix && <span className="text-base font-normal text-steel">{kpi.prefix}</span>}
                      <NumberTicker value={kpi.value} />
                    </p>
                  </div>
                  <div className="rounded-lg bg-surface p-2.5">
                    <kpi.icon className="h-5 w-5 text-ink" aria-hidden="true" />
                  </div>
                </div>
                <div className="mt-3 flex items-center text-sm">
                  {kpi.trend === 'up' ? (
                    <ArrowUpRight className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <ArrowDownRight className="h-4 w-4 text-destructive" />
                  )}
                  <span className={`ml-1 font-medium tabular-nums ${kpi.trend === 'up' ? 'text-emerald-500' : 'text-destructive'}`}>
                    {kpi.change}
                  </span>
                  <span className="ml-2 text-steel">vs last week</span>
                </div>
              </CardContent>
            </Card>
          </BlurFade>
        ))}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <BlurFade>
          <Card>
            <CardContent className="p-6">
              <h3 className="text-base font-medium text-foreground">Sales Overview</h3>
              <p className="mt-1 text-sm text-steel">
                30-day performance comparison
              </p>
              <div className="mt-6 flex h-64 items-center justify-center rounded-lg border border-dashed border-border bg-surface">
                <div className="text-center">
                  <TrendingUp className="mx-auto h-10 w-10 text-ink" />
                  <p className="mt-2 text-sm text-steel">
                    Chart visualization will render here
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </BlurFade>

        <BlurFade delay={0.1}>
          <Card>
            <CardContent className="p-6">
              <h3 className="text-base font-medium text-foreground">Top Agents</h3>
              <p className="mt-1 text-sm text-steel">
                Current month performance
              </p>
              <div className="mt-6 space-y-4">
                {[
                  { rank: 1, name: 'Sarah K.', commissions: 'LKR 3,450', orders: 28 },
                  { rank: 2, name: 'Mike R.', commissions: 'LKR 2,890', orders: 24 },
                  { rank: 3, name: 'Lisa M.', commissions: 'LKR 2,340', orders: 19 },
                  { rank: 4, name: 'John D.', commissions: 'LKR 1,980', orders: 16 },
                  { rank: 5, name: 'Amy S.', commissions: 'LKR 1,650', orders: 14 },
                ].map((agent) => (
                  <div key={agent.rank} className="flex items-center justify-between border-b border-hairline-soft pb-4 last:border-0 last:pb-0">
                    <div className="flex items-center gap-3">
                      <Badge
                        variant={agent.rank <= 3 ? 'default' : 'outline'}
                        className={`flex h-7 w-7 items-center justify-center rounded-full p-0 text-xs ${
                          agent.rank === 1
                            ? 'bg-ink text-white'
                            : agent.rank === 2
                              ? 'bg-surface text-steel border-border'
                              : agent.rank === 3
                                ? 'bg-surface text-steel border-border'
                                : 'bg-surface text-steel border-border'
                        }`}
                      >
                        {agent.rank}
                      </Badge>
                      <div>
                        <p className="text-sm font-medium text-foreground">{agent.name}</p>
                        <p className="text-xs text-steel">{agent.orders} orders</p>
                      </div>
                    </div>
                    <p className="text-sm font-medium tabular-nums text-foreground">{agent.commissions}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </BlurFade>
      </div>

      <BlurFade delay={0.15}>
        <div className="mt-8">
          <Card>
            <CardContent className="p-6">
              <h3 className="text-base font-medium text-foreground">Recent Orders</h3>
              <div className="mt-4">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order ID</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Agent</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[
                      { id: 'ORD-1042', customer: 'James Wilson', agent: 'Sarah K.', amount: 'LKR 875.00', status: 'delivered' },
                      { id: 'ORD-1041', customer: 'Maria Garcia', agent: 'Mike R.', amount: 'LKR 1,240.00', status: 'out_for_delivery' },
                      { id: 'ORD-1040', customer: 'David Lee', agent: 'Lisa M.', amount: 'LKR 650.00', status: 'processing' },
                      { id: 'ORD-1039', customer: 'Sarah Ahmed', agent: 'John D.', amount: 'LKR 2,100.00', status: 'delivered' },
                      { id: 'ORD-1038', customer: 'Tom Brown', agent: 'Amy S.', amount: 'LKR 430.00', status: 'locked' },
                    ].map((order) => {
                      const badge = statusBadges[order.status] || { className: '', label: order.status }
                      return (
                        <TableRow key={order.id}>
                          <TableCell className="font-medium tabular-nums text-foreground">{order.id}</TableCell>
                          <TableCell className="text-charcoal">{order.customer}</TableCell>
                          <TableCell className="text-steel">{order.agent}</TableCell>
                          <TableCell className="tabular-nums text-foreground">{order.amount}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className={badge.className}>
                              {badge.label}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      </BlurFade>
    </div>
  )
}

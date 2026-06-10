import { useState, useEffect } from 'react';
import { motion } from 'motion/react'
import { staggerContainer, staggerItem } from '../lib/animation'
import {
  ShoppingCart,
  Truck,
  ArrowUpRight,
  ArrowDownRight,
  Banknote,
  Cookie,
  TrendingUp,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { NumberTicker } from '@/components/ui/number-ticker';
import { BlurFade } from '@/components/ui/blur-fade';
import { Skeleton } from '@/components/ui/skeleton';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { salesService, type DashboardResponse, type SalesByAgent, type SalesTrend } from '../services/salesService';
import { orderService, type OrderResponse } from '../services/orderService';

const fmt = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtCompact = (n: number) => {
  if (n >= 1000000) return `LKR ${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `LKR ${(n / 1000).toFixed(1)}K`;
  return `LKR ${fmt(n)}`;
};
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

function pctChange(current: number, previous: number): { change: string; trend: 'up' | 'down' } {
  if (!previous) return { change: '', trend: 'up' };
  const pct = ((current - previous) / previous) * 100;
  return {
    change: `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`,
    trend: pct >= 0 ? 'up' : 'down',
  };
}

const statusBadges: Record<string, { className: string; label: string }> = {
  PENDING: { className: 'border-amber-200 text-amber-600', label: 'Pending' },
  CONFIRMED: { className: 'border-blue-300 text-blue-600', label: 'Confirmed' },
  PROCESSING: { className: 'border-brand-green/30 text-brand-green', label: 'Processing' },
  SHIPPED: { className: 'border-blue-300 text-blue-600', label: 'Shipped' },
  DELIVERED: { className: 'border-emerald-200 text-emerald-600', label: 'Delivered' },
  CANCELLED: { className: 'border-destructive/30 text-destructive', label: 'Cancelled' },
  RETURNED: { className: 'border-destructive/30 text-destructive', label: 'Returned' },
};

export default function Dashboard() {
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [agents, setAgents] = useState<SalesByAgent[]>([]);
  const [trend, setTrend] = useState<SalesTrend[]>([]);
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const end = new Date();
    const start = new Date(Date.now() - 30 * 86400000);
    const startStr = start.toISOString().split('T')[0];
    const endStr = end.toISOString().split('T')[0];

    Promise.all([
      salesService.getDashboard(startStr, endStr),
      salesService.getByAgent(startStr, endStr),
      salesService.getDailyTrend(startStr, endStr),
      orderService.getAllOrders(),
    ])
      .then(([d, a, t, o]) => {
        setDashboard(d);
        setAgents(a);
        setTrend(t);
        setOrders(o.slice(-5).reverse());
      })
      .finally(() => setLoading(false));
  }, []);

  const topAgents = [...agents].sort((a, b) => b.totalRevenue - a.totalRevenue).slice(0, 5);

  const kpis = dashboard ? [
    {
      name: 'Total Revenue',
      value: dashboard.summary.totalRevenue,
      icon: Banknote,
      prefix: 'LKR ',
      isCurrency: true,
      ...pctChange(dashboard.summary.totalRevenue, dashboard.previousPeriod.totalRevenue),
    },
    {
      name: 'Total Orders',
      value: dashboard.summary.totalOrders,
      icon: ShoppingCart,
      prefix: '',
      ...pctChange(dashboard.summary.totalOrders, dashboard.previousPeriod.totalOrders),
    },
    {
      name: 'Commission Locked',
      value: dashboard.summary.totalCommission,
      icon: Cookie,
      prefix: 'LKR ',
      isCurrency: true,
      ...pctChange(dashboard.summary.totalCommission, dashboard.previousPeriod.totalCommission),
    },
    {
      name: 'Orders Today',
      value: dashboard.today.ordersToday,
      icon: Truck,
      prefix: '',
      ...pctChange(dashboard.today.ordersToday, dashboard.today.ordersYesterday),
    },
  ] : [];

  return (
    <div>
      <BlurFade>
        <div className="md:flex md:items-center md:justify-between">
          {dashboard && (
            <p className="text-sm text-muted-foreground">
              {dashboard.period.start} — {dashboard.period.end}
            </p>
          )}
          <div className="mt-4 flex md:ml-auto md:mt-0">
            <Button variant="outline" size="sm">Export Report</Button>
          </div>
        </div>
      </BlurFade>

      <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {loading
          ? Array.from({ length: 4 }).map((_, i) => (
              <BlurFade key={i} delay={i * 0.05}>
                <Card><CardContent className="p-5"><Skeleton className="h-20 w-full" /></CardContent></Card>
              </BlurFade>
            ))
          : kpis.map((kpi, idx) => (
              <BlurFade key={kpi.name} delay={idx * 0.05}>
                <Card>
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">{kpi.name}</p>
                        <p className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                          {kpi.isCurrency ? (
                            <>{kpi.prefix}{fmt(kpi.value as number)}</>
                          ) : (
                            <NumberTicker value={kpi.value as number} />
                          )}
                        </p>
                      </div>
                      <div className="rounded-lg bg-surface p-2.5">
                        <kpi.icon className="h-5 w-5 text-ink" aria-hidden="true" />
                      </div>
                    </div>
                    {kpi.change && (
                      <div className="mt-3 flex items-center text-sm">
                        {kpi.trend === 'up' ? (
                          <ArrowUpRight className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <ArrowDownRight className="h-4 w-4 text-destructive" />
                        )}
                        <span className={`ml-1 font-medium tabular-nums ${kpi.trend === 'up' ? 'text-emerald-500' : 'text-destructive'}`}>
                          {kpi.change}
                        </span>
                        <span className="ml-2 text-muted-foreground">vs previous period</span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </BlurFade>
            ))}
      </motion.div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <BlurFade>
          <Card>
            <CardContent className="p-6">
              <h3 className="text-base font-medium text-foreground">Revenue Trend</h3>
              <p className="mt-1 text-sm text-muted-foreground">Daily revenue over the last 30 days</p>
              <div className="mt-6 h-64">
                {loading ? (
                  <Skeleton className="h-full w-full" />
                ) : trend.length === 0 ? (
                  <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-border bg-surface">
                    <div className="text-center">
                      <TrendingUp className="mx-auto h-10 w-10 text-ink" />
                      <p className="mt-2 text-sm text-muted-foreground">No sales data for this period</p>
                    </div>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trend} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#059669" stopOpacity={0.15} />
                          <stop offset="100%" stopColor="#059669" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis
                        dataKey="period"
                        tickFormatter={fmtDate}
                        tick={{ fontSize: 11, fill: '#6b7280' }}
                        axisLine={false}
                        tickLine={false}
                        interval="preserveStartEnd"
                      />
                      <YAxis
                        tickFormatter={fmtCompact}
                        tick={{ fontSize: 11, fill: '#6b7280' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(value: number) => [`LKR ${fmt(value)}`, 'Revenue']}
                        labelFormatter={(label: string) => fmtDate(label)}
                        contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }}
                      />
                      <Area
                        type="monotone"
                        dataKey="totalRevenue"
                        stroke="#059669"
                        strokeWidth={2}
                        fill="url(#revenueGradient)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </CardContent>
          </Card>
        </BlurFade>

        <BlurFade delay={0.1}>
          <Card>
            <CardContent className="p-6">
              <h3 className="text-base font-medium text-foreground">Top Agents</h3>
              <p className="mt-1 text-sm text-muted-foreground">By revenue this period</p>
              <div className="mt-6 space-y-4">
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="flex items-center justify-between border-b border-hairline-soft pb-4 last:border-0 last:pb-0">
                      <div className="flex items-center gap-3">
                        <Skeleton className="h-7 w-7 rounded-full" />
                        <div><Skeleton className="h-4 w-24" /><Skeleton className="mt-1 h-3 w-16" /></div>
                      </div>
                      <Skeleton className="h-4 w-20" />
                    </div>
                  ))
                ) : topAgents.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">No agent sales data</p>
                ) : (
                  topAgents.map((agent, idx) => (
                    <div key={agent.agentId} className="flex items-center justify-between border-b border-hairline-soft pb-4 last:border-0 last:pb-0">
                      <div className="flex items-center gap-3">
                        <Badge
                          variant={idx < 3 ? 'default' : 'outline'}
                          className={`flex h-7 w-7 items-center justify-center rounded-full p-0 text-xs ${
                            idx === 0 ? 'bg-ink text-white' : 'bg-surface text-muted-foreground border-border'
                          }`}
                        >
                          {idx + 1}
                        </Badge>
                        <div>
                          <p className="text-sm font-medium text-foreground">{agent.agentName}</p>
                          <p className="text-xs text-muted-foreground">{agent.totalOrders} orders</p>
                        </div>
                      </div>
                      <p className="text-sm font-medium tabular-nums text-foreground">LKR {fmt(agent.totalRevenue)}</p>
                    </div>
                  ))
                )}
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
                {loading ? (
                  <div className="space-y-3">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Skeleton key={i} className="h-10 w-full" />
                    ))}
                  </div>
                ) : (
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
                    <motion.tbody variants={staggerContainer} initial="hidden" animate="visible" className="[&_tr:last-child]:border-0">
                      {orders.length === 0 ? (
                        <motion.tr variants={staggerItem}>
                          <TableCell colSpan={5} className="text-center text-sm text-muted-foreground py-8">No orders found</TableCell>
                        </motion.tr>
                      ) : (
                        orders.map((order) => {
                          const badge = statusBadges[order.status] || { className: 'border-border text-muted-foreground', label: order.status };
                          return (
                            <motion.tr key={order.id} variants={staggerItem} className="border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                              <TableCell className="font-medium tabular-nums text-foreground">{order.orderNumber}</TableCell>
                              <TableCell className="text-charcoal">{order.customerName || order.customerPhone || '—'}</TableCell>
                              <TableCell className="text-muted-foreground">{order.agentName}</TableCell>
                              <TableCell className="tabular-nums text-foreground">LKR {fmt(order.totalAmount)}</TableCell>
                              <TableCell>
                                <Badge variant="outline" className={badge.className}>{badge.label}</Badge>
                              </TableCell>
                            </motion.tr>
                          );
                        })
                      )}
                    </motion.tbody>
                  </Table>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </BlurFade>
    </div>
  );
}

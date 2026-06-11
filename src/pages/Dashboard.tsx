import { useState, useEffect } from 'react';
import { motion } from 'motion/react'
import { staggerContainer, staggerItem } from '../lib/animation'
import {
  ShoppingCart,
  Banknote,
  TrendingUp,
  BarChart3,
  Users,
  Wallet,
  CalendarClock,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MetricCard } from '@/components/ui/metric-card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { NumberTicker } from '@/components/ui/number-ticker';
import { BlurFade } from '@/components/ui/blur-fade';
import { EmptyState } from '@/components/ui/empty-state';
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

const statusBadges: Record<string, { variant: "success" | "warning" | "error" | "info" | "neutral"; label: string }> = {
  PENDING: { variant: 'warning', label: 'Pending' },
  CONFIRMED: { variant: 'info', label: 'Confirmed' },
  PROCESSING: { variant: 'info', label: 'Processing' },
  SHIPPED: { variant: 'info', label: 'Shipped' },
  DELIVERED: { variant: 'success', label: 'Delivered' },
  CANCELLED: { variant: 'error', label: 'Cancelled' },
  RETURNED: { variant: 'neutral', label: 'Returned' },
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
      isCurrency: false,
      ...pctChange(dashboard.summary.totalOrders, dashboard.previousPeriod.totalOrders),
    },
    {
      name: 'Commission Locked',
      value: dashboard.summary.totalCommission,
      icon: Wallet,
      prefix: 'LKR ',
      isCurrency: true,
      ...pctChange(dashboard.summary.totalCommission, dashboard.previousPeriod.totalCommission),
    },
    {
      name: 'Orders Today',
      value: dashboard.today.ordersToday,
      icon: CalendarClock,
      prefix: '',
      isCurrency: false,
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
                <MetricCard
                  icon={kpi.icon}
                  iconColor="bg-blue-500/60 text-blue-600"
                  label={kpi.name}
                  value={kpi.isCurrency ? `${kpi.prefix}${fmt(kpi.value as number)}` : `${kpi.value}`}
                  trend={kpi.change ? { value: kpi.change, direction: kpi.trend } : undefined}
                />
              </BlurFade>
            ))}
      </motion.div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <BlurFade>
          <Card>
            <CardHeader>
              <CardTitle>Revenue Trend</CardTitle>
            </CardHeader>
            <CardContent className="p-5">
              <div className="h-64">
                {loading ? (
                  <Skeleton className="h-full w-full" />
                ) : trend.length === 0 ? (
                  <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-border bg-surface">
                    <div className="text-center">
                      <TrendingUp className="mx-auto h-10 w-10 text-ink" />
                      <EmptyState icon={BarChart3} title="No sales data for this period" size="sm" />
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
            <CardHeader>
              <CardTitle>Top Agents</CardTitle>
            </CardHeader>
            <CardContent className="p-5">
              <div className="space-y-4">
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
                  <EmptyState icon={Users} title="No agent sales data" size="sm" />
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
            <CardHeader>
              <CardTitle>Recent Orders</CardTitle>
            </CardHeader>
            <CardContent className="p-5">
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
                          <TableCell colSpan={5}><EmptyState icon={ShoppingCart} title="No orders found" size="sm" /></TableCell>
                        </motion.tr>
                      ) : (
                        orders.map((order) => {
                          const badge = statusBadges[order.status] || { variant: 'neutral' as const, label: order.status };
                          return (
                            <motion.tr key={order.id} variants={staggerItem} className="border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                              <TableCell className="font-medium tabular-nums text-foreground">{order.orderNumber}</TableCell>
                              <TableCell className="text-charcoal">{order.customerName || order.customerPhone || '—'}</TableCell>
                              <TableCell className="text-muted-foreground">{order.agentName}</TableCell>
                              <TableCell className="tabular-nums text-foreground">LKR {fmt(order.totalAmount)}</TableCell>
                              <TableCell>
                                <Badge variant={badge.variant}>{badge.label}</Badge>
                              </TableCell>
                            </motion.tr>
                          );
                        })
                      )}
                    </motion.tbody>
                  </Table>
                )}
            </CardContent>
          </Card>
        </div>
      </BlurFade>
    </div>
  );
}

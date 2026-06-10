import { useState, useEffect } from 'react'
import { motion } from 'motion/react'
import { staggerContainer, staggerItem } from '@/lib/animation'
import {
  TrendingUp, ShoppingCart, Banknote, Cookie, Users, Truck, Package,
  Activity, BarChart3, ArrowUpRight, ArrowDownRight, Loader2,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell, BarChart, Bar, Legend } from 'recharts'
import { reportService, type SalesSummary, type SalesTrend, type SalesBySource, type SalesByStatus, type OrderSummary, type TopCustomer, type AvgDeliveryTime, type DeliverySummary, type DeliveryByDriver, type FailureReason, type CommissionSummary, type CommissionByAgent, type PendingAging, type AgentSummary, type AgentByDistrict, type DriverSummary, type DriverPerformance, type CustomerSummary, type CustomerByDistrict, type ProductSummary, type TopSeller, type ProductByCategory, type InventorySummary, type LowStockItem, type ProfitLoss, type CommissionLiability, type ActivityAuditSummary } from '@/services/reportService'

const fmt = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const fmtCompact = (n: number) => {
  if (n >= 1000000) return `LKR ${(n / 1000000).toFixed(1)}M`
  if (n >= 1000) return `LKR ${(n / 1000).toFixed(1)}K`
  return `LKR ${fmt(n)}`
}
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const fmtPct = (n: number) => `${n.toFixed(1)}%`

const PERIOD_OPTIONS = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'this_week', label: 'This Week' },
  { value: 'last_week', label: 'Last Week' },
  { value: 'this_month', label: 'This Month' },
  { value: 'last_month', label: 'Last Month' },
  { value: 'this_quarter', label: 'This Quarter' },
  { value: 'last_quarter', label: 'Last Quarter' },
  { value: 'this_year', label: 'This Year' },
  { value: 'last_year', label: 'Last Year' },
  { value: 'all', label: 'All Time' },
]

const STATUS_COLORS: Record<string, string> = {
  DELIVERED: '#059669',
  PENDING: '#d97706',
  SHIPPED: '#2563eb',
  PROCESSING: '#16a34a',
  CANCELLED: '#dc2626',
  RETURNED: '#9333ea',
  CONFIRMED: '#0891b2',
}

function pctChange(current: number, previous: number) {
  if (!previous) return { change: '', trend: 'up' as const }
  const pct = ((current - previous) / previous) * 100
  return {
    change: `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`,
    trend: pct >= 0 ? 'up' as const : 'down' as const,
  }
}

function SkeletonCard({ rows = 1 }: { rows?: number }) {
  return (
    <Card>
      <CardContent className="p-6">
        <Skeleton className="h-4 w-24 mb-2" />
        <Skeleton className="h-8 w-32 mb-2" />
        {Array.from({ length: rows }).map((_, i) => (
          <Skeleton key={i} className="h-3 w-48 mt-2" />
        ))}
      </CardContent>
    </Card>
  )
}

function EmptyState({ icon: Icon, text }: { icon: React.ElementType; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <Icon className="mb-3 h-8 w-8 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">{text}</p>
    </div>
  )
}

function StatCard({ title, value, prefix = '', subtitle, change, trend, loading }: {
  title: string
  value: number | string
  prefix?: string
  subtitle?: string
  change?: string
  trend?: 'up' | 'down'
  loading?: boolean
}) {
  if (loading) return <SkeletonCard />
  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-xs text-muted-foreground">{title}</p>
        <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
          {prefix}{typeof value === 'number' ? fmt(value) : value}
        </p>
        {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
        {change && (
          <div className="mt-2 flex items-center gap-1 text-xs">
            {trend === 'up' ? (
              <ArrowUpRight className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <ArrowDownRight className="h-3.5 w-3.5 text-destructive" />
            )}
            <span className={`font-medium tabular-nums ${trend === 'up' ? 'text-emerald-500' : 'text-destructive'}`}>
              {change}
            </span>
            <span className="text-muted-foreground">vs previous</span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default function Reports() {
  const [period, setPeriod] = useState('this_month')
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('overview')

  // — state bags —
  const [salesSummary, setSalesSummary] = useState<SalesSummary | null>(null)
  const [salesTrend, setSalesTrend] = useState<SalesTrend[]>([])
  const [salesBySource, setSalesBySource] = useState<SalesBySource | null>(null)
  const [salesByStatus, setSalesByStatus] = useState<SalesByStatus[]>([])
  const [orderSummary, setOrderSummary] = useState<OrderSummary | null>(null)
  const [topCustomers, setTopCustomers] = useState<TopCustomer[]>([])
  const [avgDeliveryTime, setAvgDeliveryTime] = useState<AvgDeliveryTime | null>(null)
  const [deliverySummary, setDeliverySummary] = useState<DeliverySummary | null>(null)
  const [deliveriesByDriver, setDeliveriesByDriver] = useState<DeliveryByDriver[]>([])
  const [failureReasons, setFailureReasons] = useState<FailureReason[]>([])
  const [commissionSummary, setCommissionSummary] = useState<CommissionSummary | null>(null)
  const [commissionsByAgent, setCommissionsByAgent] = useState<CommissionByAgent[]>([])
  const [pendingAging, setPendingAging] = useState<PendingAging[]>([])
  const [agentSummary, setAgentSummary] = useState<AgentSummary | null>(null)
  const [agentsByDistrict, setAgentsByDistrict] = useState<AgentByDistrict[]>([])
  const [driverSummary, setDriverSummary] = useState<DriverSummary | null>(null)
  const [driverPerformance, setDriverPerformance] = useState<DriverPerformance[]>([])
  const [customerSummary, setCustomerSummary] = useState<CustomerSummary | null>(null)
  const [customersByDistrict, setCustomersByDistrict] = useState<CustomerByDistrict[]>([])
  const [productSummary, setProductSummary] = useState<ProductSummary | null>(null)
  const [topSellers, setTopSellers] = useState<TopSeller[]>([])
  const [productsByCategory, setProductsByCategory] = useState<ProductByCategory[]>([])
  const [inventorySummary, setInventorySummary] = useState<InventorySummary | null>(null)
  const [lowStockItems, setLowStockItems] = useState<LowStockItem[]>([])
  const [profitLoss, setProfitLoss] = useState<ProfitLoss | null>(null)
  const [commissionLiability, setCommissionLiability] = useState<CommissionLiability | null>(null)
  const [activityAudit, setActivityAudit] = useState<ActivityAuditSummary | null>(null)

  useEffect(() => {
    setLoading(true)
    Promise.allSettled([
      reportService.getSalesSummary(period),
      reportService.getSalesTrend(period),
      reportService.getSalesBySource(period),
      reportService.getSalesByStatus(period),
      reportService.getOrderSummary(period),
      reportService.getTopCustomers(period, 5),
      reportService.getAvgDeliveryTime(period),
      reportService.getDeliverySummary(period),
      reportService.getDeliveriesByDriver(period),
      reportService.getDeliveryFailureReasons(period),
      reportService.getCommissionSummary(period),
      reportService.getCommissionsByAgent(period),
      reportService.getCommissionPendingAging(period),
      reportService.getAgentSummary(period),
      reportService.getAgentsByDistrict(),
      reportService.getDriverSummary(),
      reportService.getDriverPerformance(period),
      reportService.getCustomerSummary(period),
      reportService.getCustomersByDistrict(),
      reportService.getProductSummary(),
      reportService.getTopSellers(period, 5),
      reportService.getProductsByCategory(period),
      reportService.getInventorySummary(),
      reportService.getLowStockItems(5),
      reportService.getProfitLoss(period),
      reportService.getCommissionLiability(),
      reportService.getActivityAuditSummary(period),
    ]).then((results) => {
      const [r0, r1, r2, r3, r4, r5, r6, r7, r8, r9, r10, r11, r12, r13, r14, r15, r16, r17, r18, r19, r20, r21, r22, r23, r24, r25, r26] = results
      if (r0.status === 'fulfilled') setSalesSummary(r0.value)
      if (r1.status === 'fulfilled') setSalesTrend(r1.value)
      if (r2.status === 'fulfilled') setSalesBySource(r2.value)
      if (r3.status === 'fulfilled') setSalesByStatus(r3.value)
      if (r4.status === 'fulfilled') setOrderSummary(r4.value)
      if (r5.status === 'fulfilled') setTopCustomers(r5.value)
      if (r6.status === 'fulfilled') setAvgDeliveryTime(r6.value)
      if (r7.status === 'fulfilled') setDeliverySummary(r7.value)
      if (r8.status === 'fulfilled') setDeliveriesByDriver(r8.value)
      if (r9.status === 'fulfilled') setFailureReasons(r9.value)
      if (r10.status === 'fulfilled') setCommissionSummary(r10.value)
      if (r11.status === 'fulfilled') setCommissionsByAgent(r11.value)
      if (r12.status === 'fulfilled') setPendingAging(r12.value)
      if (r13.status === 'fulfilled') setAgentSummary(r13.value)
      if (r14.status === 'fulfilled') setAgentsByDistrict(r14.value)
      if (r15.status === 'fulfilled') setDriverSummary(r15.value)
      if (r16.status === 'fulfilled') setDriverPerformance(r16.value)
      if (r17.status === 'fulfilled') setCustomerSummary(r17.value)
      if (r18.status === 'fulfilled') setCustomersByDistrict(r18.value)
      if (r19.status === 'fulfilled') setProductSummary(r19.value)
      if (r20.status === 'fulfilled') setTopSellers(r20.value)
      if (r21.status === 'fulfilled') setProductsByCategory(r21.value)
      if (r22.status === 'fulfilled') setInventorySummary(r22.value)
      if (r23.status === 'fulfilled') setLowStockItems(r23.value)
      if (r24.status === 'fulfilled') setProfitLoss(r24.value)
      if (r25.status === 'fulfilled') setCommissionLiability(r25.value)
      if (r26.status === 'fulfilled') setActivityAudit(r26.value)
    }).finally(() => setLoading(false))
  }, [period])

  // — Overview tab —
  function OverviewTab() {
    const s = salesSummary
    const os = orderSummary
    const cs = customerSummary
    const inv = inventorySummary
    return (
      <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Revenue" value={s?.totalRevenue ?? 0} prefix="LKR " loading={loading}
            change={s ? pctChange(s.totalRevenue, s.previousPeriod.totalRevenue).change : undefined}
            trend={s ? pctChange(s.totalRevenue, s.previousPeriod.totalRevenue).trend : undefined} />
          <StatCard title="Total Orders" value={s?.totalOrders ?? 0} loading={loading}
            change={s ? pctChange(s.totalOrders, s.previousPeriod.totalOrders).change : undefined}
            trend={s ? pctChange(s.totalOrders, s.previousPeriod.totalOrders).trend : undefined} />
          <StatCard title="Avg Order Value" value={s?.averageOrderValue ?? 0} prefix="LKR " loading={loading} />
          <StatCard title="Commission" value={s?.totalCommission ?? 0} prefix="LKR " loading={loading}
            change={s ? pctChange(s.totalCommission, s.previousPeriod.totalCommission).change : undefined}
            trend={s ? pctChange(s.totalCommission, s.previousPeriod.totalCommission).trend : undefined} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Customers" value={cs?.totalCustomers ?? 0} loading={loading}
            subtitle={cs ? `${cs.newCustomersThisPeriod} new this period` : undefined} />
          <StatCard title="Repeat Rate" value={cs ? fmtPct(cs.repeatRate) : '0%'} loading={loading} />
          <StatCard title="Order Cancellation" value={os ? fmtPct(os.cancellationRate) : '0%'} loading={loading} />
          <StatCard title="Stock Value" value={inv?.totalStockValue ?? 0} prefix="LKR " loading={loading}
            subtitle={inv ? `${inv.totalStockQty} units` : undefined} />
        </div>
      </motion.div>
    )
  }

  // — Sales tab —
  function SalesTab() {
    if (loading) return <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">{Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} rows={4} />)}</div>
    return (
      <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardContent className="p-6">
              <h3 className="text-sm font-medium text-foreground">Revenue Trend</h3>
              {salesTrend.length === 0 ? (
                <EmptyState icon={TrendingUp} text="No sales trend data" />
              ) : (
                <div className="mt-4 h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={salesTrend} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#059669" stopOpacity={0.15} />
                          <stop offset="100%" stopColor="#059669" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis dataKey="period" tickFormatter={fmtDate} tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                      <YAxis tickFormatter={fmtCompact} tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                      <Tooltip formatter={(value: number) => [`LKR ${fmt(value)}`, 'Revenue']} labelFormatter={(l: string) => fmtDate(l)} contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }} />
                      <Area type="monotone" dataKey="totalRevenue" stroke="#059669" strokeWidth={2} fill="url(#trendGrad)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <h3 className="text-sm font-medium text-foreground">Sales by Source</h3>
              {!salesBySource ? (
                <EmptyState icon={BarChart3} text="No source data" />
              ) : (
                <div className="mt-4 h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={[
                        { name: 'Agent', value: salesBySource.agent.totalRevenue },
                        { name: 'Direct', value: salesBySource.direct.totalRevenue },
                      ]} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={4} dataKey="value" label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}>
                        <Cell fill="#059669" />
                        <Cell fill="#94a3b8" />
                      </Pie>
                      <Tooltip formatter={(value: number) => [`LKR ${fmt(value)}`, 'Revenue']} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="mt-2 flex justify-center gap-6 text-xs">
                    <div className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />Agent: LKR {fmt(salesBySource.agent.totalRevenue)} ({fmtPct(salesBySource.agent.percentageOfRevenue)})</div>
                    <div className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-slate-400" />Direct: LKR {fmt(salesBySource.direct.totalRevenue)} ({fmtPct(salesBySource.direct.percentageOfRevenue)})</div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardContent className="p-6">
            <h3 className="text-sm font-medium text-foreground mb-4">Sales by Status</h3>
            {salesByStatus.length === 0 ? (
              <EmptyState icon={BarChart3} text="No status data" />
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={salesByStatus} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="status" tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={(v: number) => `LKR ${fmt(v)}`} tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(value: number) => [`LKR ${fmt(value)}`, 'Revenue']} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                    <Bar dataKey="totalRevenue" radius={[4, 4, 0, 0]}>
                      {salesByStatus.map((e, i) => (
                        <Cell key={i} fill={STATUS_COLORS[e.status] || '#6b7280'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    )
  }

  // — Orders tab —
  function OrdersTab() {
    if (loading) return <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">{Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} rows={4} />)}</div>
    const os = orderSummary
    const adt = avgDeliveryTime
    return (
      <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Orders" value={os?.totalOrders ?? 0} loading={loading} />
          <StatCard title="Delivered" value={os?.deliveredCount ?? 0} loading={loading} />
          <StatCard title="Pending" value={os?.pendingCount ?? 0} loading={loading} />
          <StatCard title="Cancelled" value={os?.cancelledCount ?? 0} loading={loading}
            subtitle={os ? `${fmtPct(os.cancellationRate)} cancellation rate` : undefined} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard title="Avg Delivery Time" value={adt ? `${adt.avgHours.toFixed(1)} hrs` : 'N/A'} loading={loading} />
          <StatCard title="Fastest" value={adt ? `${adt.minHours.toFixed(1)} hrs` : 'N/A'} loading={loading} />
          <StatCard title="Slowest" value={adt ? `${adt.maxHours.toFixed(1)} hrs` : 'N/A'} loading={loading} />
        </div>

        <Card>
          <CardHeader><CardTitle>Top Customers</CardTitle></CardHeader>
          <CardContent className="p-0">
            {topCustomers.length === 0 ? (
              <EmptyState icon={Users} text="No customer data" />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead className="text-right">Orders</TableHead>
                    <TableHead className="text-right">Total Spent</TableHead>
                    <TableHead className="text-right">Avg Order</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {topCustomers.map((c) => (
                    <TableRow key={c.customerId}>
                      <TableCell className="text-xs text-muted-foreground">{c.rank}</TableCell>
                      <TableCell className="text-xs font-medium">{c.customerName}</TableCell>
                      <TableCell className="text-xs">{c.phoneNumber}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{c.orderCount}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">LKR {fmt(c.totalSpent)}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">LKR {fmt(c.avgOrderValue)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </motion.div>
    )
  }

  // — Deliveries tab —
  function DeliveriesTab() {
    if (loading) return <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">{Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} rows={4} />)}</div>
    const ds = deliverySummary
    return (
      <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Deliveries" value={ds?.totalDeliveries ?? 0} loading={loading} />
          <StatCard title="Successful" value={ds?.successCount ?? 0} loading={loading} />
          <StatCard title="Failed" value={ds?.failCount ?? 0} loading={loading} />
          <StatCard title="Success Rate" value={ds ? fmtPct(ds.successRate) : '0%'} loading={loading} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle>By Driver</CardTitle></CardHeader>
            <CardContent className="p-0">
              {deliveriesByDriver.length === 0 ? (
                <div className="p-6"><EmptyState icon={Truck} text="No driver data" /></div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Driver</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="text-right">Success</TableHead>
                      <TableHead className="text-right">Failed</TableHead>
                      <TableHead className="text-right">Rate</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {deliveriesByDriver.map((d) => (
                      <TableRow key={d.driverId}>
                        <TableCell className="text-xs font-medium">{d.driverName}</TableCell>
                        <TableCell className="text-xs text-right tabular-nums">{d.totalDeliveries}</TableCell>
                        <TableCell className="text-xs text-right tabular-nums text-emerald-600">{d.successCount}</TableCell>
                        <TableCell className="text-xs text-right tabular-nums text-destructive">{d.failCount}</TableCell>
                        <TableCell className="text-xs text-right tabular-nums">{fmtPct(d.successRate)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Failure Reasons</CardTitle></CardHeader>
            <CardContent className="p-0">
              {failureReasons.length === 0 ? (
                <div className="p-6"><EmptyState icon={BarChart3} text="No failure data" /></div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Reason</TableHead>
                      <TableHead className="text-right">Count</TableHead>
                      <TableHead className="text-right">%</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {failureReasons.map((r, i) => (
                      <TableRow key={i}>
                        <TableCell className="text-xs">{r.reason}</TableCell>
                        <TableCell className="text-xs text-right tabular-nums">{r.count}</TableCell>
                        <TableCell className="text-xs text-right tabular-nums">{fmtPct(r.percentage)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </motion.div>
    )
  }

  // — Commissions tab —
  function CommissionsTab() {
    if (loading) return <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">{Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} rows={4} />)}</div>
    const cs = commissionSummary
    return (
      <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Approved" value={cs?.totalApproved ?? 0} prefix="LKR " loading={loading} />
          <StatCard title="Paid" value={cs?.totalPaid ?? 0} prefix="LKR " loading={loading} />
          <StatCard title="Processing" value={cs?.totalProcessing ?? 0} prefix="LKR " loading={loading} />
          <StatCard title="Outstanding Liability" value={cs?.outstandingLiability ?? 0} prefix="LKR " loading={loading} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle>By Agent</CardTitle></CardHeader>
            <CardContent className="p-0">
              {commissionsByAgent.length === 0 ? (
                <div className="p-6"><EmptyState icon={Users} text="No commission data by agent" /></div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Agent</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="text-right">Paid</TableHead>
                      <TableHead className="text-right">Pending</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {commissionsByAgent.map((a) => (
                      <TableRow key={a.agentId}>
                        <TableCell className="text-xs font-medium">{a.agentName}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{a.agentCode}</TableCell>
                        <TableCell className="text-xs text-right tabular-nums">LKR {fmt(a.totalCommission)}</TableCell>
                        <TableCell className="text-xs text-right tabular-nums text-emerald-600">LKR {fmt(a.paidAmount)}</TableCell>
                        <TableCell className="text-xs text-right tabular-nums text-amber-600">LKR {fmt(a.pendingAmount)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Pending Aging</CardTitle></CardHeader>
            <CardContent className="p-0">
              {pendingAging.length === 0 ? (
                <div className="p-6"><EmptyState icon={Activity} text="No pending aging data" /></div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Age Bucket</TableHead>
                      <TableHead className="text-right">Count</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pendingAging.map((a, i) => (
                      <TableRow key={i}>
                        <TableCell className="text-xs">{a.ageBucket}</TableCell>
                        <TableCell className="text-xs text-right tabular-nums">{a.count}</TableCell>
                        <TableCell className="text-xs text-right tabular-nums">LKR {fmt(a.totalAmount)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </motion.div>
    )
  }

  // — Agents / Drivers tab —
  function AgentsDriversTab() {
    if (loading) return <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">{Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} rows={4} />)}</div>
    const as = agentSummary
    const ds = driverSummary
    return (
      <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Active Agents" value={as?.totalActive ?? 0} loading={loading} />
          <StatCard title="Inactive Agents" value={as?.totalInactive ?? 0} loading={loading} />
          <StatCard title="New Registrations" value={as?.newRegistrations ?? 0} loading={loading} />
          <StatCard title="Total Agents" value={as?.totalAgents ?? 0} loading={loading} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard title="Total Drivers" value={ds?.totalDrivers ?? 0} loading={loading} />
          <StatCard title="Active" value={ds?.activeCount ?? 0} loading={loading} />
          <StatCard title="On Trip" value={ds?.onTripCount ?? 0} loading={loading} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle>Agents by District</CardTitle></CardHeader>
            <CardContent className="p-0">
              {agentsByDistrict.length === 0 ? (
                <div className="p-6"><EmptyState icon={Users} text="No district data" /></div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>District</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="text-right">Active</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {agentsByDistrict.map((a) => (
                      <TableRow key={a.district}>
                        <TableCell className="text-xs font-medium">{a.district}</TableCell>
                        <TableCell className="text-xs text-right tabular-nums">{a.agentCount}</TableCell>
                        <TableCell className="text-xs text-right tabular-nums text-emerald-600">{a.activeCount}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Driver Performance</CardTitle></CardHeader>
            <CardContent className="p-0">
              {driverPerformance.length === 0 ? (
                <div className="p-6"><EmptyState icon={Truck} text="No driver performance data" /></div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Driver</TableHead>
                      <TableHead className="text-right">Assigned</TableHead>
                      <TableHead className="text-right">Completed</TableHead>
                      <TableHead className="text-right">Failed</TableHead>
                      <TableHead className="text-right">Rate</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {driverPerformance.map((d) => (
                      <TableRow key={d.driverId}>
                        <TableCell className="text-xs font-medium">{d.driverName}</TableCell>
                        <TableCell className="text-xs text-right tabular-nums">{d.deliveriesAssigned}</TableCell>
                        <TableCell className="text-xs text-right tabular-nums text-emerald-600">{d.deliveriesCompleted}</TableCell>
                        <TableCell className="text-xs text-right tabular-nums text-destructive">{d.deliveriesFailed}</TableCell>
                        <TableCell className="text-xs text-right tabular-nums">{fmtPct(d.successRate)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </motion.div>
    )
  }

  // — Customers tab —
  function CustomersTab() {
    if (loading) return <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">{Array.from({ length: 2 }).map((_, i) => <SkeletonCard key={i} rows={4} />)}</div>
    const cs = customerSummary
    return (
      <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Customers" value={cs?.totalCustomers ?? 0} loading={loading} />
          <StatCard title="New (Period)" value={cs?.newCustomersThisPeriod ?? 0} loading={loading} />
          <StatCard title="Repeat Orders" value={cs?.repeatOrderCount ?? 0} loading={loading} />
          <StatCard title="Repeat Rate" value={cs ? fmtPct(cs.repeatRate) : '0%'} loading={loading} />
        </div>

        <Card>
          <CardHeader><CardTitle>Customers by District</CardTitle></CardHeader>
          <CardContent className="p-0">
            {customersByDistrict.length === 0 ? (
              <div className="p-6"><EmptyState icon={Users} text="No district data" /></div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>District</TableHead>
                    <TableHead className="text-right">Customers</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customersByDistrict.map((c) => (
                    <TableRow key={c.district}>
                      <TableCell className="text-xs font-medium">{c.district}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{c.customerCount}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </motion.div>
    )
  }

  // — Products tab —
  function ProductsTab() {
    if (loading) return <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">{Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} rows={4} />)}</div>
    const ps = productSummary
    return (
      <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Products" value={ps?.totalProducts ?? 0} loading={loading} />
          <StatCard title="Active" value={ps?.activeCount ?? 0} loading={loading} />
          <StatCard title="Inactive" value={ps?.inactiveCount ?? 0} loading={loading} />
          <StatCard title="Categories" value={ps?.categoryCount ?? 0} loading={loading} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle>Top Sellers</CardTitle></CardHeader>
            <CardContent className="p-0">
              {topSellers.length === 0 ? (
                <div className="p-6"><EmptyState icon={Package} text="No top seller data" /></div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>#</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead className="text-right">Sold</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {topSellers.map((p) => (
                      <TableRow key={p.productId}>
                        <TableCell className="text-xs text-muted-foreground">{p.rank}</TableCell>
                        <TableCell className="text-xs font-medium">{p.productName}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{p.itemCode}</TableCell>
                        <TableCell className="text-xs text-right tabular-nums">{p.quantitySold}</TableCell>
                        <TableCell className="text-xs text-right tabular-nums">LKR {fmt(p.revenue)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>By Category</CardTitle></CardHeader>
            <CardContent className="p-0">
              {productsByCategory.length === 0 ? (
                <div className="p-6"><EmptyState icon={BarChart3} text="No category data" /></div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Products</TableHead>
                      <TableHead className="text-right">Sold</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {productsByCategory.map((c) => (
                      <TableRow key={c.category}>
                        <TableCell className="text-xs font-medium">{c.category}</TableCell>
                        <TableCell className="text-xs text-right tabular-nums">{c.productCount}</TableCell>
                        <TableCell className="text-xs text-right tabular-nums">{c.quantitySold}</TableCell>
                        <TableCell className="text-xs text-right tabular-nums">LKR {fmt(c.revenue)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </motion.div>
    )
  }

  // — Inventory tab —
  function InventoryTab() {
    if (loading) return <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">{Array.from({ length: 2 }).map((_, i) => <SkeletonCard key={i} rows={4} />)}</div>
    const inv = inventorySummary
    return (
      <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Stock Qty" value={inv?.totalStockQty ?? 0} loading={loading} />
          <StatCard title="Total Stock Value" value={inv?.totalStockValue ?? 0} prefix="LKR " loading={loading} />
          <StatCard title="Low Stock Items" value={inv?.lowStockCount ?? 0} loading={loading} />
          <StatCard title="Out of Stock" value={inv?.outOfStockCount ?? 0} loading={loading} />
        </div>

        <Card>
          <CardHeader><CardTitle>Low Stock Items</CardTitle></CardHeader>
          <CardContent className="p-0">
            {lowStockItems.length === 0 ? (
              <div className="p-6"><EmptyState icon={Package} text="No low stock items" /></div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead className="text-right">Stock</TableHead>
                    <TableHead className="text-right">Reorder Level</TableHead>
                    <TableHead className="text-right">Shortfall</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lowStockItems.map((item) => (
                    <TableRow key={item.productId}>
                      <TableCell className="text-xs font-medium">{item.productName}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{item.itemCode}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums text-destructive">{item.currentStock}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{item.reorderLevel}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums font-medium text-amber-600">{item.shortfall}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </motion.div>
    )
  }

  // — Financial tab —
  function FinancialTab() {
    if (loading) return <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">{Array.from({ length: 2 }).map((_, i) => <SkeletonCard key={i} rows={4} />)}</div>
    const pl = profitLoss
    const cl = commissionLiability
    return (
      <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Revenue" value={pl?.totalRevenue ?? 0} prefix="LKR " loading={loading} />
          <StatCard title="Cost of Goods" value={pl?.totalCostPrice ?? 0} prefix="LKR " loading={loading} />
          <StatCard title="Gross Profit" value={pl?.grossProfit ?? 0} prefix="LKR " loading={loading}
            subtitle={pl ? `${fmtPct(pl.grossMargin)} margin` : undefined} />
          <StatCard title="Net Profit" value={pl?.netProfit ?? 0} prefix="LKR " loading={loading} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle>Profit & Loss Summary</CardTitle></CardHeader>
            <CardContent className="p-6">
              {!pl ? (
                <EmptyState icon={TrendingUp} text="No P&L data" />
              ) : (
                <div className="space-y-3">
                  {[
                    { label: 'Revenue', value: pl.totalRevenue, color: 'text-emerald-600' },
                    { label: 'Cost of Goods Sold', value: -pl.totalCostPrice, color: 'text-destructive' },
                    { label: 'Gross Profit', value: pl.grossProfit, color: 'text-foreground', bold: true },
                    { label: 'Commissions', value: -pl.totalCommissions, color: 'text-amber-600' },
                    { label: 'Net Profit', value: pl.netProfit, color: 'text-foreground', bold: true },
                  ].map((row) => (
                    <div key={row.label} className="flex items-center justify-between border-b border-border pb-2 last:border-0">
                      <span className={`text-sm ${row.bold ? 'font-medium' : ''}`}>{row.label}</span>
                      <span className={`text-sm tabular-nums ${row.color} ${row.bold ? 'font-medium' : ''}`}>
                        {row.value >= 0 ? '' : '- '}LKR {fmt(Math.abs(row.value))}
                      </span>
                    </div>
                  ))}
                  <div className="pt-2 text-xs text-muted-foreground">
                    Gross Margin: {fmtPct(pl.grossMargin)}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Commission Liability</CardTitle></CardHeader>
            <CardContent className="p-6">
              {!cl ? (
                <EmptyState icon={Cookie} text="No liability data" />
              ) : (
                <div className="space-y-4">
                  <div>
                    <p className="text-2xl font-semibold tabular-nums text-foreground">LKR {fmt(cl.totalUnpaid)}</p>
                    <p className="text-xs text-muted-foreground">Total unpaid commissions</p>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Approved</span>
                      <span className="tabular-nums font-medium text-foreground">LKR {fmt(cl.approvedAmount)} ({cl.approvedCount} items)</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Processing</span>
                      <span className="tabular-nums font-medium text-foreground">LKR {fmt(cl.processingAmount)} ({cl.processingCount} items)</span>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </motion.div>
    )
  }

  // — Activity tab —
  function ActivityTab() {
    if (loading) return <div className="grid grid-cols-1 gap-6"><SkeletonCard rows={6} /></div>
    const aa = activityAudit
    return (
      <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Actions" value={aa?.totalActions ?? 0} loading={loading} />
        </div>

        <Card>
          <CardHeader><CardTitle>Action Breakdown</CardTitle></CardHeader>
          <CardContent className="p-0">
            {!aa || aa.actionBreakdown.length === 0 ? (
              <div className="p-6"><EmptyState icon={Activity} text="No activity data" /></div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Action</TableHead>
                    <TableHead className="text-right">Count</TableHead>
                    <TableHead className="text-right">Unique Users</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {aa.actionBreakdown.map((a, i) => (
                    <TableRow key={i}>
                      <TableCell className="text-xs font-medium">{a.action}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{a.count}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{a.uniqueUsers}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </motion.div>
    )
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="shrink-0 pb-4 border-b border-border">
        <div className="flex items-center justify-end gap-4">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="h-8 rounded-md border border-border bg-transparent px-2 text-xs text-muted-foreground outline-none"
          >
            {PERIOD_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex-1 min-h-0 mt-4">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList variant="line" className="mb-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="sales">Sales</TabsTrigger>
            <TabsTrigger value="orders">Orders</TabsTrigger>
            <TabsTrigger value="deliveries">Deliveries</TabsTrigger>
            <TabsTrigger value="commissions">Commissions</TabsTrigger>
            <TabsTrigger value="agents-drivers">Agents/Drivers</TabsTrigger>
            <TabsTrigger value="customers">Customers</TabsTrigger>
            <TabsTrigger value="products">Products</TabsTrigger>
            <TabsTrigger value="inventory">Inventory</TabsTrigger>
            <TabsTrigger value="financial">Financial</TabsTrigger>
            <TabsTrigger value="activity">Activity</TabsTrigger>
          </TabsList>

          <div className="overflow-y-auto min-h-0" style={{ maxHeight: 'calc(100vh - 220px)' }}>
            <TabsContent value="overview"><OverviewTab /></TabsContent>
            <TabsContent value="sales"><SalesTab /></TabsContent>
            <TabsContent value="orders"><OrdersTab /></TabsContent>
            <TabsContent value="deliveries"><DeliveriesTab /></TabsContent>
            <TabsContent value="commissions"><CommissionsTab /></TabsContent>
            <TabsContent value="agents-drivers"><AgentsDriversTab /></TabsContent>
            <TabsContent value="customers"><CustomersTab /></TabsContent>
            <TabsContent value="products"><ProductsTab /></TabsContent>
            <TabsContent value="inventory"><InventoryTab /></TabsContent>
            <TabsContent value="financial"><FinancialTab /></TabsContent>
            <TabsContent value="activity"><ActivityTab /></TabsContent>
          </div>
        </Tabs>
      </div>
    </div>
  )
}

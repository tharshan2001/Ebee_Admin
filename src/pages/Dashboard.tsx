import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, useReducedMotion, useAnimation } from 'motion/react'
import { staggerContainer, staggerItem, easeOut } from '@/lib/animation'
import '@/css/scrollbar-hide.css'
import {
  TrendingUp, ShoppingCart, Cookie, Users, Truck,
  Activity, BarChart3, Trophy,
  Receipt, CircleDollarSign, Wallet,
  UserCheck, XCircle, Archive, Download, Plus,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { MetricCard } from '@/components/ui/metric-card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import buzzWave from '@/assets/buzz-wave.webm'
import buzzCalm from '@/assets/buzz-calm.webm'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell, BarChart, Bar } from 'recharts'
import { reportService, type SalesSummary, type SalesTrend, type SalesBySource, type SalesByStatus, type OrderSummary, type TopCustomer, type DeliverySummary, type FailureReason, type CommissionByAgent, type DriverPerformance, type CustomerSummary, type TopSeller, type ProductByCategory, type InventorySummary, type LowStockItem, type ProfitLoss, type CommissionLiability, type ActivityAuditSummary, type AgentLeaderboardEntry } from '@/services/reportService'
import { orderService, type OrderResponse } from '@/services/orderService'
import { exportTableToPDF, type ExportColumn } from '@/lib/pdf-export'

const fmt = (n: number | undefined | null) => (n ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const fmtCompact = (n: number | undefined | null) => {
  n = n ?? 0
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

function getPreviousPeriod(period: string): string | null {
  const map: Record<string, string> = {
    today: 'yesterday',
    this_week: 'last_week',
    this_month: 'last_month',
    this_quarter: 'last_quarter',
    this_year: 'last_year',
  }
  return map[period] ?? null
}

function pctChange(current: number, previous: number) {
  if (!previous || current === previous) return undefined
  const pct = ((current - previous) / previous) * 100
  return {
    change: `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`,
    trend: pct >= 0 ? 'up' as const : 'down' as const,
  }
}

function SkeletonCard({ className }: { className?: string }) {
  return <div className={className}><Card><CardContent className="p-4"><Skeleton className="h-4 w-24 mb-2" /><Skeleton className="h-8 w-32" /></CardContent></Card></div>
}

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

export default function Dashboard() {
  const navigate = useNavigate()
  const { user } = useAuth()

  const [period, setPeriod] = useState('this_month')
  const [loading, setLoading] = useState(true)
  const [chartView, setChartView] = useState('revenue')
  const prefersReducedMotion = useReducedMotion()
  const videoRef = useRef<HTMLVideoElement>(null)
  const floatControls = useAnimation()

  useEffect(() => {
    if (!prefersReducedMotion) {
      floatControls.set({ y: 0, rotate: 0 })
      floatControls.start({
        y: [0, -8, 0],
        rotate: [0, 1, 0, -1, 0],
      }, {
        duration: 3.5,
        ease: 'easeInOut',
        repeat: Infinity,
        repeatType: 'reverse',
        delay: 0.5,
      })
    }
  }, [prefersReducedMotion, floatControls])

  const settleAndFloat = async () => {
    await floatControls.start({
      rotate: [0, -4, 2, -1, 0],
      y: [0, -4, 0],
    }, { duration: 0.2, ease: 'easeOut' })
    floatControls.start({
      y: [0, -8, 0],
      rotate: [0, 1, 0, -1, 0],
    }, {
      duration: 3.5,
      ease: 'easeInOut',
      repeat: Infinity,
      repeatType: 'reverse',
    })
  }

  // — state bags —
  const [salesSummary, setSalesSummary] = useState<SalesSummary | null>(null)
  const [prevSalesSummary, setPrevSalesSummary] = useState<SalesSummary | null>(null)
  const [salesTrend, setSalesTrend] = useState<SalesTrend[]>([])
  const [salesBySource, setSalesBySource] = useState<SalesBySource | null>(null)
  const [salesByStatus, setSalesByStatus] = useState<SalesByStatus[]>([])
  const [orderSummary, setOrderSummary] = useState<OrderSummary | null>(null)
  const [topCustomers, setTopCustomers] = useState<TopCustomer[]>([])
  const [deliverySummary, setDeliverySummary] = useState<DeliverySummary | null>(null)
  const [failureReasons, setFailureReasons] = useState<FailureReason[]>([])
  const [commissionsByAgent, setCommissionsByAgent] = useState<CommissionByAgent[]>([])
  const [driverPerformance, setDriverPerformance] = useState<DriverPerformance[]>([])
  const [customerSummary, setCustomerSummary] = useState<CustomerSummary | null>(null)
  const [topSellers, setTopSellers] = useState<TopSeller[]>([])
  const [productsByCategory, setProductsByCategory] = useState<ProductByCategory[]>([])
  const [inventorySummary, setInventorySummary] = useState<InventorySummary | null>(null)
  const [lowStockItems, setLowStockItems] = useState<LowStockItem[]>([])
  const [profitLoss, setProfitLoss] = useState<ProfitLoss | null>(null)
  const [commissionLiability, setCommissionLiability] = useState<CommissionLiability | null>(null)
  const [activityAudit, setActivityAudit] = useState<ActivityAuditSummary | null>(null)
  const [todayOrders, setTodayOrders] = useState<OrderResponse[]>([])
  const [leaderboard, setLeaderboard] = useState<AgentLeaderboardEntry[]>([])

  const EXPORT_CONFIG = {
    topCustomers: {
      title: 'Top Customers',
      filename: 'top-customers',
      columns: [
        { header: 'Rank', dataKey: 'rank' },
        { header: 'Name', dataKey: 'customerName' },
        { header: 'Phone', dataKey: 'phoneNumber' },
        { header: 'Orders', dataKey: 'orderCount' },
        { header: 'Total Spent', dataKey: 'totalSpent', formatter: (v: number) => `LKR ${fmt(v)}` },
        { header: 'Avg Order', dataKey: 'avgOrderValue', formatter: (v: number) => `LKR ${fmt(v)}` },
      ] as ExportColumn[],
      getData: () => topCustomers,
    },
    commissionsByAgent: {
      title: 'Commission by Agent',
      filename: 'commission-by-agent',
      columns: [
        { header: 'Agent', dataKey: 'agentName' },
        { header: 'Code', dataKey: 'agentCode' },
        { header: 'Total', dataKey: 'totalCommission', formatter: (v: number) => `LKR ${fmt(v)}` },
        { header: 'Paid', dataKey: 'paidAmount', formatter: (v: number) => `LKR ${fmt(v)}` },
        { header: 'Pending', dataKey: 'pendingAmount', formatter: (v: number) => `LKR ${fmt(v)}` },
      ] as ExportColumn[],
      getData: () => commissionsByAgent,
    },
    driverPerformance: {
      title: 'Driver Performance',
      filename: 'driver-performance',
      columns: [
        { header: 'Driver', dataKey: 'driverName' },
        { header: 'Assigned', dataKey: 'deliveriesAssigned' },
        { header: 'Completed', dataKey: 'deliveriesCompleted' },
        { header: 'Failed', dataKey: 'deliveriesFailed' },
        { header: 'Success Rate', dataKey: 'successRate', formatter: (v: number) => `${v.toFixed(1)}%` },
      ] as ExportColumn[],
      getData: () => driverPerformance,
    },
    topSellers: {
      title: 'Top Selling Products',
      filename: 'top-sellers',
      columns: [
        { header: 'Rank', dataKey: 'rank' },
        { header: 'Product', dataKey: 'productName' },
        { header: 'Code', dataKey: 'itemCode' },
        { header: 'Category', dataKey: 'category' },
        { header: 'Qty Sold', dataKey: 'quantitySold' },
        { header: 'Revenue', dataKey: 'revenue', formatter: (v: number) => `LKR ${fmt(v)}` },
      ] as ExportColumn[],
      getData: () => topSellers,
    },
    productsByCategory: {
      title: 'Products by Category',
      filename: 'products-by-category',
      columns: [
        { header: 'Category', dataKey: 'category' },
        { header: 'Products', dataKey: 'productCount' },
        { header: 'Qty Sold', dataKey: 'quantitySold' },
        { header: 'Revenue', dataKey: 'revenue', formatter: (v: number) => `LKR ${fmt(v)}` },
      ] as ExportColumn[],
      getData: () => productsByCategory,
    },
    lowStockItems: {
      title: 'Low Stock Items',
      filename: 'low-stock',
      columns: [
        { header: 'Product', dataKey: 'productName' },
        { header: 'Code', dataKey: 'itemCode' },
        { header: 'Current Stock', dataKey: 'currentStock' },
        { header: 'Reorder Level', dataKey: 'reorderLevel' },
        { header: 'Shortfall', dataKey: 'shortfall' },
      ] as ExportColumn[],
      getData: () => lowStockItems,
    },
    failureReasons: {
      title: 'Delivery Failure Reasons',
      filename: 'failure-reasons',
      columns: [
        { header: 'Reason', dataKey: 'reason' },
        { header: 'Count', dataKey: 'count' },
        { header: 'Percentage', dataKey: 'percentage', formatter: (v: number) => `${v.toFixed(1)}%` },
      ] as ExportColumn[],
      getData: () => failureReasons,
    },
    activityAudit: {
      title: 'Activity Audit',
      filename: 'activity-audit',
      columns: [
        { header: 'Action', dataKey: 'action' },
        { header: 'Count', dataKey: 'count' },
        { header: 'Unique Users', dataKey: 'uniqueUsers' },
      ] as ExportColumn[],
      getData: () => activityAudit?.actionBreakdown ?? [],
    },
    salesByStatus: {
      title: 'Sales by Status',
      filename: 'sales-by-status',
      columns: [
        { header: 'Status', dataKey: 'status' },
        { header: 'Count', dataKey: 'count' },
        { header: 'Revenue', dataKey: 'totalRevenue', formatter: (v: number) => `LKR ${fmt(v)}` },
        { header: '%', dataKey: 'percentage', formatter: (v: number) => `${v.toFixed(1)}%` },
      ] as ExportColumn[],
      getData: () => salesByStatus,
    },
    deliverySummary: {
      title: 'Delivery Summary',
      filename: 'delivery-summary',
      columns: [
        { header: 'Metric', dataKey: 'label' },
        { header: 'Value', dataKey: 'value' },
      ] as ExportColumn[],
      getData: () => deliverySummary ? [
        { label: 'Total Deliveries', value: deliverySummary.totalDeliveries },
        { label: 'Successful', value: deliverySummary.successCount },
        { label: 'Failed', value: deliverySummary.failCount },
        { label: 'Success Rate', value: `${deliverySummary.successRate.toFixed(1)}%` },
        { label: 'Avg Hours', value: deliverySummary.avgDeliveryHours ?? 'N/A' },
      ] : [],
    },
  } as const

  const handleExportPDF = (sectionKey: keyof typeof EXPORT_CONFIG) => {
    const config = EXPORT_CONFIG[sectionKey]
    const data = config.getData()
    if (!data?.length) return

    const periodLabel = PERIOD_OPTIONS.find(o => o.value === period)?.label ?? period
    const dateStr = new Date().toISOString().split('T')[0]
    const filename = `report-${config.filename}-${periodLabel.toLowerCase().replace(/\s+/g, '-')}-${dateStr}.pdf`

    exportTableToPDF(data, config.columns, config.title, filename)
  }

  useEffect(() => {
    setLoading(true) // eslint-disable-line react-hooks/set-state-in-effect
    const prevPeriod = getPreviousPeriod(period)
    const prevPromise = prevPeriod
      ? reportService.getSalesSummary(prevPeriod).catch(() => null)
      : Promise.resolve(null)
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
      reportService.getLeaderboard(),
      orderService.getAllOrders(),
      prevPromise,
    ]).then((results) => {
      const [r0, r1, r2, r3, r4, r5, , r7, , r9, , r11, , , , , r16, r17, , , r20, r21, r22, r23, r24, r25, r26, r27, r28, r29] = results
      if (r0.status === 'fulfilled') setSalesSummary(r0.value)
      if (r1.status === 'fulfilled') setSalesTrend(r1.value)
      if (r2.status === 'fulfilled') setSalesBySource(r2.value)
      if (r3.status === 'fulfilled') setSalesByStatus(r3.value ?? [])
      if (r4.status === 'fulfilled') setOrderSummary(r4.value)
      if (r5.status === 'fulfilled') setTopCustomers(r5.value ?? [])
      if (r7.status === 'fulfilled') setDeliverySummary(r7.value)
      if (r9.status === 'fulfilled') setFailureReasons(r9.value ?? [])
      if (r11.status === 'fulfilled') setCommissionsByAgent(r11.value ?? [])
      if (r16.status === 'fulfilled') setDriverPerformance(r16.value ?? [])
      if (r17.status === 'fulfilled') setCustomerSummary(r17.value)
      if (r20.status === 'fulfilled') setTopSellers(r20.value ?? [])
      if (r21.status === 'fulfilled') setProductsByCategory(r21.value ?? [])
      if (r22.status === 'fulfilled') setInventorySummary(r22.value)
      if (r23.status === 'fulfilled') setLowStockItems(r23.value ?? [])
      if (r24.status === 'fulfilled') setProfitLoss(r24.value)
      if (r25.status === 'fulfilled') setCommissionLiability(r25.value)
      if (r26.status === 'fulfilled') setActivityAudit(r26.value)
      if (r28.status === 'fulfilled') {
        const today = new Date().toISOString().split('T')[0]
        setTodayOrders(r28.value.filter((o: OrderResponse) => o.createdAt?.startsWith(today)).reverse().slice(0, 10))
      }
      if (r29.status === 'fulfilled') setPrevSalesSummary(r29.value)
      if (r27.status === 'fulfilled') setLeaderboard(Array.isArray(r27.value) ? r27.value : [])
    }).finally(() => setLoading(false))
  }, [period])

  const trendKey = chartView === 'orders' ? 'totalOrders' : 'totalRevenue'
  const trendData = salesTrend.filter(d => (d as Record<string, unknown>)[trendKey] > 0)
  const s = salesSummary
  const os = orderSummary
  const cs = customerSummary
  const inv = inventorySummary
  const pl = profitLoss
  const ds = deliverySummary
  const cl = commissionLiability
  const aa = activityAudit

  return (
    <div className="h-full overflow-hidden">
      <div className="h-full overflow-y-auto overflow-x-hidden pt-1 pb-6 scrollbar-hide">
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-4">

          {loading ? (
            <>
              <div className="h-6 bg-muted/30 animate-pulse rounded-md w-48" />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <SkeletonCard /><SkeletonCard />
              </div>
            </>
          ) : (
            <>
              <section className="relative flex items-center justify-between pb-6">
                <div className="flex items-center gap-4">
                  <div className="pl-4">
                  <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight leading-tight font-display">
                    {(() => {
                      const hour = new Date().getHours()
                      if (hour < 5)  return "Can't sleep?"
                      if (hour < 8)  return 'Good morning, early bird'
                      if (hour < 12) return 'Good morning'
                      if (hour < 14) return 'Good afternoon'
                      if (hour < 18) return 'Hello again'
                      if (hour < 22) return 'Good evening'
                      return 'Hi night owl'
                    })()},{' '}
                    <span className="bg-gradient-to-r from-yellow-400 to-yellow-500 bg-clip-text text-transparent">{user?.firstName || 'there'}</span>!
                  </h1>
                  <p className="text-sm text-muted-foreground mt-1">
                    Here&rsquo;s your business overview for today
                  </p>
                </div>
                  <motion.div
                    initial={prefersReducedMotion ? {} : { x: -800, y: -100, opacity: 0, rotate: -15 }}
                    animate={prefersReducedMotion ? {} : { x: 0, y: 0, opacity: 1, rotate: 0 }}
                    transition={{
                      x: { duration: 0.5, ease: easeOut },
                      y: { duration: 0.5, ease: easeOut },
                      opacity: { duration: 0.3 },
                      rotate: { duration: 0.5, ease: easeOut },
                    }}
                    className="w-28 h-28 shrink-0 mt-2 p-2"
                  >
                    <motion.div
                      animate={prefersReducedMotion ? {} : floatControls}
                      whileHover={{ scale: 1.08, rotate: -3 }}
                      className="relative"
                    >
                      <motion.div
                        animate={prefersReducedMotion ? {} : {
                          y: [0, 8, 0],
                        }}
                        transition={{
                          duration: 3.5, ease: 'easeInOut', repeat: Infinity, repeatType: 'reverse', delay: 0.5,
                        }}
                        className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-20 h-[3px] bg-black/30 blur-[2px] rounded-full"
                      />
                      <motion.div
                        animate={prefersReducedMotion ? {} : {
                          scaleY: [1, 0.7, 1],
                          opacity: [1, 0.4, 1],
                        }}
                        transition={{
                          duration: 3.5, ease: 'easeInOut', repeat: Infinity, repeatType: 'reverse', delay: 0.5,
                        }}
                        className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-16 h-2 bg-black/20 blur-md rounded-full"
                      />
                      <motion.div
                        animate={prefersReducedMotion ? {} : {
                          scaleY: [1, 0.6, 1],
                          opacity: [1, 0.3, 1],
                        }}
                        transition={{
                          duration: 3.5, ease: 'easeInOut', repeat: Infinity, repeatType: 'reverse', delay: 0.5,
                        }}
                        className="absolute -bottom-3 left-1/2 -translate-x-1/2 w-24 h-3 bg-black/10 blur-lg rounded-full"
                      />
                      <motion.div
                        animate={prefersReducedMotion ? {} : {
                          scaleY: [1, 0.5, 1],
                          opacity: [1, 0.2, 1],
                        }}
                        transition={{
                          duration: 3.5, ease: 'easeInOut', repeat: Infinity, repeatType: 'reverse', delay: 0.5,
                        }}
                        className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-28 h-4 bg-yellow-400/25 blur-2xl rounded-full"
                      />
                      <motion.div
                        animate={prefersReducedMotion ? {} : {
                          opacity: [0.2, 0.08, 0.2],
                        }}
                        transition={{
                          duration: 3.5, ease: 'easeInOut', repeat: Infinity, repeatType: 'reverse', delay: 0.5,
                        }}
                        className="absolute -inset-8 bg-yellow-400/8 blur-3xl rounded-full -z-10"
                      />
                      <video
                        ref={videoRef}
                        src={buzzWave}
                        autoPlay
                        muted
                        playsInline
                        onEnded={() => {
                          if (videoRef.current) {
                            videoRef.current.src = buzzCalm
                            videoRef.current.loop = true
                            videoRef.current.play()
                            settleAndFloat()
                          }
                        }}
                        className="w-full h-full object-contain relative"
                        style={{ filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.2))' }}
                      />
                      <div className="absolute inset-0 bg-yellow-400/12 blur-xl rounded-full -z-15 scale-110" />
                      <div className="absolute inset-2 bg-yellow-300/5 blur-2xl rounded-full -z-20 scale-[1.3]" />
                    </motion.div>
                  </motion.div>
                </div>
                <div className="flex items-center gap-3">
                  <Button size="sm" className="gap-1.5 h-7 text-xs" onClick={() => navigate('/orders/quick')}>
                    <Plus className="h-3.5 w-3.5" /> Quick Order
                  </Button>
                  <select
                    value={period}
                    onChange={(e) => setPeriod(e.target.value)}
                    className="h-7 rounded-md border border-border bg-transparent px-2 text-xs text-muted-foreground outline-none"
                  >
                    {PERIOD_OPTIONS.map(o => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
              </section>

              {/* ===== Headline KPIs ===== */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {(() => {
                  const palettes = [
                    { start: '#22c55e', mid: '#4ade80', end: '#15803d' },
                    { start: '#f59e0b', mid: '#fbbf24', end: '#d97706' },
                    { start: '#22c55e', mid: '#4ade80', end: '#15803d' },
                    { start: '#f59e0b', mid: '#fbbf24', end: '#d97706' },
                  ]
                  const transforms = ['none', 'scale(1,-1)', 'scale(-1,1)', 'scale(-1,-1)']
                  const makeDecor = (i: number) => (
                    <svg viewBox="0 0 400 400" className="w-full h-full" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
                      <defs>
                        <filter id={`hb-${i}`} x="-50%" y="-50%" width="200%" height="200%">
                          <feGaussianBlur in="SourceGraphic" stdDeviation="8" />
                        </filter>
                        <linearGradient id={`sg-${i}`} x1="0%" y1="100%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor={palettes[i].start} stopOpacity="0" />
                          <stop offset="50%" stopColor={palettes[i].mid} stopOpacity="1" />
                          <stop offset="100%" stopColor={palettes[i].end} stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      <g transform={transforms[i]} style={{ transformOrigin: '200px 200px' }}>
                        <path d="M -20,380 Q 200,300 380,-20" fill="none" stroke={`url(#sg-${i})`} strokeWidth="40" filter={`url(#hb-${i})`} strokeLinecap="round" />
                        <path d="M 50,350 Q 250,250 350,50" fill="none" stroke={`url(#sg-${i})`} strokeWidth="40" filter={`url(#hb-${i})`} strokeLinecap="round" />
                        <path d="M 120,320 Q 300,200 320,120" fill="none" stroke={`url(#sg-${i})`} strokeWidth="40" filter={`url(#hb-${i})`} strokeLinecap="round" />
                      </g>
                    </svg>
                  )
                  return [{
                  title: 'Total Revenue', value: s ? fmtCompact(s.totalRevenue) : 'LKR 0',
                  subtitle: pl && pl.collectedRevenue != null ? `Collected: ${fmtCompact(pl.collectedRevenue)} | Outstanding: ${fmtCompact(pl.outstandingRevenue)}` : undefined,
                  icon: Wallet, color: 'bg-emerald-500/60',
                  change: s ? pctChange(s.totalRevenue, prevSalesSummary?.totalRevenue ?? 0) : undefined,
                }, {
                  title: 'Total Orders', value: s ? String(s.totalOrders) : '0',
                  icon: ShoppingCart, color: 'bg-blue-500/60',
                  change: s ? pctChange(s.totalOrders, prevSalesSummary?.totalOrders ?? 0) : undefined,
                }, {
                  title: 'Stock Value', value: inv ? fmtCompact(inv.totalStockValue) : '0',
                  icon: Archive, color: 'bg-rose-500',
                }, {
                  title: 'Commission', value: s ? fmtCompact(s.totalCommission) : 'LKR 0',
                  icon: Cookie, color: 'bg-yellow-400/60',
                  change: s ? pctChange(s.totalCommission, prevSalesSummary?.totalCommission ?? 0) : undefined,
                }].map((kpi, i) => (
                  <motion.div key={kpi.title} variants={staggerItem}>
                    <MetricCard
                      icon={kpi.icon}
                      iconColor={kpi.color}
                      label={kpi.title}
                      value={kpi.value}
                      trend={kpi.change?.change ? { value: kpi.change.change, direction: kpi.change.trend } : undefined}
                      bgDecor={makeDecor(i)}
                      className="min-h-[200px]"
                    />
                  </motion.div>
                ))})()}
              </div>

              {/* ===== Customer Stats + Today's Orders ===== */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Customer Stats */}
                <Card>
                  <CardHeader><CardTitle>Customer</CardTitle></CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-4">
                      <MiniStat title="Customers" value={String(cs?.totalCustomers ?? 0)} icon={Users} color="bg-indigo-500" />
                      <MiniStat title="Repeat Rate" value={cs ? fmtPct(cs.repeatRate) : '0%'} icon={UserCheck} color="bg-teal-500" />
                      <MiniStat title="Cancellation" value={os ? fmtPct(os.cancellationRate) : '0%'} icon={XCircle} color="bg-slate-600" />
                      <MiniStat title="Avg Order Value" value={s ? `LKR ${fmt(s.averageOrderValue)}` : 'LKR 0'} icon={Receipt} color="bg-violet-500" />
                    </div>
                  </CardContent>
                </Card>

                {/* Today's Orders */}
                <Card>
                  <CardHeader><CardTitle>Today{'’'}s Orders</CardTitle></CardHeader>
                  <CardContent className="p-0">
                    {todayOrders.length === 0 ? (
                      <div className="p-6"><EmptyState icon={ShoppingCart} title="No orders today" /></div>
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

              {/* ===== Charts Section ===== */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Spotlight Chart — spans 2 cols */}
                <Card className="lg:col-span-2">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-4">
                      <CardTitle>Revenue Trend</CardTitle>
                      <Tabs value={chartView} onValueChange={setChartView}>
                        <TabsList className="h-7">
                          <TabsTrigger value="revenue" className="px-2 py-0.5 text-xs">Revenue</TabsTrigger>
                          <TabsTrigger value="orders" className="px-2 py-0.5 text-xs">Orders</TabsTrigger>
                          <TabsTrigger value="profit" className="px-2 py-0.5 text-xs">Profit</TabsTrigger>
                        </TabsList>
                      </Tabs>
                    </div>
                    <div>
                      {trendData.length === 0 ? (
                        <EmptyState icon={TrendingUp} title="No trend data" />
                      ) : (
                        <ResponsiveContainer width="100%" height={256}>
                          <AreaChart data={trendData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                            <defs>
                              <linearGradient id="spotGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#059669" stopOpacity={0.15} />
                                <stop offset="100%" stopColor="#059669" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                            <XAxis dataKey="period" tickFormatter={fmtDate} tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                            <YAxis tickFormatter={chartView === 'orders' ? String : fmtCompact} tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                            <Tooltip
                              formatter={(value: number) => {
                                if (chartView === 'orders') return [String(value), 'Orders']
                                if (chartView === 'profit') return [`LKR ${fmt(value)}`, 'Profit']
                                return [`LKR ${fmt(value)}`, 'Revenue']
                              }}
                              labelFormatter={(l: string) => fmtDate(l)}
                              contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }}
                            />
                            <Area
                              type="monotone"
                              dataKey={chartView === 'orders' ? 'totalOrders' : 'totalRevenue'}
                              stroke="#059669"
                              strokeWidth={2}
                              fill="url(#spotGrad)"
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Sales by Source PieChart */}
                <Card>
                  <CardContent className="p-4">
                    <CardTitle className="mb-4">Sales by Source</CardTitle>
                    <div>
                      <div>
                        {!salesBySource ? (
                          <EmptyState icon={BarChart3} title="No source data" />
                        ) : (
                          <ResponsiveContainer width="100%" height={192}>
                            <PieChart>
                              <Pie data={[
                                { name: 'Agent', value: salesBySource.agent.totalRevenue },
                                { name: 'Direct', value: salesBySource.direct.totalRevenue },
                              ]} cx="50%" cy="50%" innerRadius={40} outerRadius={65} paddingAngle={3} dataKey="value">
                                <Cell fill="#059669" />
                                <Cell fill="#e5e7eb" />
                              </Pie>
                              <Tooltip formatter={(value: number) => [`LKR ${fmt(value)}`, 'Revenue']} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                            </PieChart>
                          </ResponsiveContainer>
                        )}
                      </div>
                      {salesBySource && (
                        <div className="mt-2 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-600" /> Agent</div>
                            <span className="tabular-nums text-foreground">{fmtPct(salesBySource.agent.percentageOfRevenue)}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-gray-200" /> Direct</div>
                            <span className="tabular-nums text-foreground">{fmtPct(salesBySource.direct.percentageOfRevenue)}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* ===== Summary Row ===== */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Delivery Summary */}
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

                {/* Inventory Summary */}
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

                {/* P&L Snapshot */}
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

                {/* Commission Liability */}
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="flex h-7 w-7 items-center justify-center rounded-md bg-yellow-100">
                        <Wallet className="h-3.5 w-3.5 text-yellow-500" />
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

              {/* Sales by Status BarChart */}
              <Card>
                <CardContent className="p-4">
                  <CardTitle className="mb-4">Sales by Status</CardTitle>
                  <div>
                    {salesByStatus.length === 0 ? (
                      <EmptyState icon={BarChart3} title="No status data" />
                    ) : (
                      <ResponsiveContainer width="100%" height={224}>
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
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* ===== Tables Row ===== */}
              {/* Top Customers */}
              <Card className="relative group">
                <button
                  onClick={() => handleExportPDF('topCustomers')}
                  disabled={!topCustomers.length}
                  className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground disabled:hidden"
                  title="Export PDF"
                  aria-label="Export Top Customers as PDF"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
                <CardHeader><CardTitle>Top Customers</CardTitle></CardHeader>
                <CardContent className="p-0">
                  {topCustomers.length === 0 ? (
                    <div className="p-6"><EmptyState icon={Users} title="No customer data" /></div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>#</TableHead>
                          <TableHead>Name</TableHead>
                          <TableHead className="text-right">Orders</TableHead>
                          <TableHead className="text-right">Spent</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {topCustomers.map((c) => (
                          <TableRow key={c.customerId}>
                            <TableCell className="text-xs text-muted-foreground">{c.rank}</TableCell>
                            <TableCell className="text-xs font-medium">{c.customerName}</TableCell>
                            <TableCell className="text-xs text-right tabular-nums">{c.orderCount}</TableCell>
                            <TableCell className="text-xs text-right tabular-nums">LKR {fmt(c.totalSpent)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>

              {/* ===== Agent Leaderboard ===== */}
              <Card>
                <CardHeader><CardTitle>Top Agents</CardTitle></CardHeader>
                <CardContent className="p-0">
                  {leaderboard.length === 0 ? (
                    <div className="p-6"><EmptyState icon={Trophy} title="No leaderboard data" /></div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-8">#</TableHead>
                          <TableHead>Agent</TableHead>
                          <TableHead className="text-right">Orders</TableHead>
                          <TableHead className="text-right">Revenue</TableHead>
                          <TableHead className="text-right">Commission</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {leaderboard.map((a) => (
                          <TableRow key={a.agentId} className={a.currentUser ? 'bg-primary/5' : ''}>
                            <TableCell className="text-xs">
                              {a.rank === 1 ? <Trophy className="h-3.5 w-3.5 text-yellow-500" /> :
                               a.rank === 2 ? <Trophy className="h-3.5 w-3.5 text-gray-400" /> :
                               a.rank === 3 ? <Trophy className="h-3.5 w-3.5 text-yellow-500" /> :
                               <span className="text-muted-foreground">{a.rank}</span>}
                            </TableCell>
                            <TableCell className="text-xs font-medium">
                              <div className="flex items-center gap-1.5">
                                {a.agentName}
                                {a.currentUser && <span className="text-[10px] px-1 py-0.5 rounded bg-primary/10 text-primary font-medium">You</span>}
                              </div>
                            </TableCell>
                            <TableCell className="text-xs text-right tabular-nums">{a.totalOrders}</TableCell>
                            <TableCell className="text-xs text-right tabular-nums">LKR {fmt(a.totalRevenue)}</TableCell>
                            <TableCell className="text-xs text-right tabular-nums">LKR {fmt(a.totalCommission)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>

              {/* ===== Bottom Row ===== */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Activity */}
                <Card className="relative group">
                  <button
                    onClick={() => handleExportPDF('activityAudit')}
                    disabled={!activityAudit?.actionBreakdown?.length}
                    className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground disabled:hidden"
                    title="Export PDF"
                    aria-label="Export Activity Audit as PDF"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  <CardHeader><CardTitle>Activity &nbsp;<span className="text-muted-foreground font-normal">({aa?.totalActions ?? 0} actions)</span></CardTitle></CardHeader>
                  <CardContent className="p-0">
                    {!aa || aa.actionBreakdown.length === 0 ? (
                      <div className="p-6"><EmptyState icon={Activity} title="No activity data" /></div>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Action</TableHead>
                            <TableHead className="text-right">Count</TableHead>
                            <TableHead className="text-right">Users</TableHead>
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

                {/* Failure Reasons */}
                <Card className="relative group">
                  <button
                    onClick={() => handleExportPDF('failureReasons')}
                    disabled={!failureReasons.length}
                    className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground disabled:hidden"
                    title="Export PDF"
                    aria-label="Export Delivery Failures as PDF"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  <CardHeader><CardTitle>Delivery Failures</CardTitle></CardHeader>
                  <CardContent className="p-0">
                    {failureReasons.length === 0 ? (
                      <div className="p-6"><EmptyState icon={BarChart3} title="No failure data" /></div>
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

              {/* ===== Driver Performance ===== */}
              {driverPerformance.length > 0 && (
                <Card className="relative group">
                  <button
                    onClick={() => handleExportPDF('driverPerformance')}
                    className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                    title="Export PDF"
                    aria-label="Export Driver Performance as PDF"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  <CardHeader><CardTitle>Driver Performance</CardTitle></CardHeader>
                  <CardContent className="p-0">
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
                  </CardContent>
                </Card>
              )}

              {/* ===== Products Row ===== */}
              {topSellers.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <Card className="relative group">
                    <button
                      onClick={() => handleExportPDF('topSellers')}
                      className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                      title="Export PDF"
                      aria-label="Export Top Sellers as PDF"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <CardHeader><CardTitle>Top Sellers</CardTitle></CardHeader>
                    <CardContent className="p-0">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>#</TableHead>
                            <TableHead>Product</TableHead>
                            <TableHead className="text-right">Sold</TableHead>
                            <TableHead className="text-right">Revenue</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {topSellers.map((p) => (
                            <TableRow key={p.productId}>
                              <TableCell className="text-xs text-muted-foreground">{p.rank}</TableCell>
                              <TableCell className="text-xs font-medium truncate max-w-[180px]">{p.productName}</TableCell>
                              <TableCell className="text-xs text-right tabular-nums">{p.quantitySold}</TableCell>
                              <TableCell className="text-xs text-right tabular-nums">LKR {fmt(p.revenue)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>

                  <Card className="relative group">
                    <button
                      onClick={() => handleExportPDF('productsByCategory')}
                      className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                      title="Export PDF"
                      aria-label="Export Products by Category as PDF"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <CardHeader><CardTitle>Products by Category</CardTitle></CardHeader>
                    <CardContent className="p-0">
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
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* ===== Low Stock ===== */}
              {lowStockItems.length > 0 && (
                <Card className="relative group">
                  <button
                    onClick={() => handleExportPDF('lowStockItems')}
                    className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                    title="Export PDF"
                    aria-label="Export Low Stock Items as PDF"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  <CardHeader><CardTitle>Low Stock Items</CardTitle></CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Product</TableHead>
                          <TableHead>Code</TableHead>
                          <TableHead className="text-right">Stock</TableHead>
                          <TableHead className="text-right">Reorder</TableHead>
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
                            <TableCell className="text-xs text-right tabular-nums font-medium text-yellow-500">{item.shortfall}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </motion.div>
      </div>
    </div>
  )
}

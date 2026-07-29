import { useState, useEffect } from 'react'
import { reportService, type SalesSummary, type SalesTrend, type SalesBySource, type SalesByStatus, type OrderSummary, type TopCustomer, type DeliverySummary, type FailureReason, type CommissionByAgent, type DriverPerformance, type CustomerSummary, type TopSeller, type ProductByCategory, type InventorySummary, type LowStockItem, type ProfitLoss, type CommissionLiability, type ActivityAuditSummary, type AgentLeaderboardEntry } from '@/services/reportService'
import { accountingService, type ReportSummaryResponse } from '@/services/accountingService'
import { orderService, type OrderResponse } from '@/services/orderService'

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

export interface DashboardData {
  period: string
  setPeriod: (p: string) => void
  loading: boolean
  chartView: string
  setChartView: (v: string) => void
  salesSummary: SalesSummary | null
  prevSalesSummary: SalesSummary | null
  salesTrend: SalesTrend[]
  salesBySource: SalesBySource | null
  salesByStatus: SalesByStatus[]
  orderSummary: OrderSummary | null
  topCustomers: TopCustomer[]
  deliverySummary: DeliverySummary | null
  failureReasons: FailureReason[]
  commissionsByAgent: CommissionByAgent[]
  driverPerformance: DriverPerformance[]
  customerSummary: CustomerSummary | null
  topSellers: TopSeller[]
  productsByCategory: ProductByCategory[]
  inventorySummary: InventorySummary | null
  lowStockItems: LowStockItem[]
  profitLoss: ProfitLoss | null
  commissionLiability: CommissionLiability | null
  activityAudit: ActivityAuditSummary | null
  todayOrders: OrderResponse[]
  leaderboard: AgentLeaderboardEntry[]
  trendKey: string
  trendData: SalesTrend[]
  s: SalesSummary | null
  os: OrderSummary | null
  cs: CustomerSummary | null
  inv: InventorySummary | null
  pl: ProfitLoss | null
  ds: DeliverySummary | null
  cl: CommissionLiability | null
  aa: ActivityAuditSummary | null
  // New unified report data
  unifiedReport: ReportSummaryResponse | null
}

export function useDashboardData(): DashboardData {
  const [period, setPeriod] = useState('this_month')
  const [loading, setLoading] = useState(true)
  const [chartView, setChartView] = useState('revenue')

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
  const [unifiedReport, setUnifiedReport] = useState<ReportSummaryResponse | null>(null)

  useEffect(() => {
    setLoading(true)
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
      accountingService.getSummary(), // New unified endpoint
    ]).then((results) => {
      const [r0, r1, r2, r3, r4, r5, , r7, , r9, , r11, , , , , r16, r17, , , r20, r21, r22, r23, r24, r25, r26, r27, r28, r29, r30] = results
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
      if (r30.status === 'fulfilled') setUnifiedReport(r30.value)
    }).finally(() => setLoading(false))
  }, [period])

  const trendKey = chartView === 'orders' ? 'totalOrders' : 'totalRevenue'
  const trendData = salesTrend.filter(d => {
    const v = trendKey === 'totalOrders' ? d.totalOrders : d.totalRevenue
    return v > 0
  })
  const s = salesSummary
  const os = orderSummary
  const cs = customerSummary
  const inv = inventorySummary
  const pl = profitLoss
  const ds = deliverySummary
  const cl = commissionLiability
  const aa = activityAudit

  return {
    period, setPeriod, loading, chartView, setChartView,
    salesSummary, prevSalesSummary, salesTrend, salesBySource, salesByStatus,
    orderSummary, topCustomers, deliverySummary, failureReasons, commissionsByAgent,
    driverPerformance, customerSummary, topSellers, productsByCategory,
    inventorySummary, lowStockItems, profitLoss, commissionLiability, activityAudit,
    todayOrders, leaderboard, trendKey, trendData,
    s, os, cs, inv, pl, ds, cl, aa,
    unifiedReport,
  }
}

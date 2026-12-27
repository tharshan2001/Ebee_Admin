import { useLiveSignal } from '@/hooks/useLiveSignal'
import { isoDay } from '@/lib/date'
import { previousDays } from '@/lib/previousDays'
import { periodDays } from '@/lib/periodDays'
import { useState, useEffect, useCallback } from 'react'
import { reportService, type SalesSummary, type SalesTrend, type SalesBySource, type SalesByStatus, type StatusTrendPoint, type TopCustomer, type DeliverySummary, type FailureReason, type DriverPerformance, type TopSeller, type ProductByCategory, type InventorySummary, type LowStockItem, type ProfitLoss, type CommissionLiability, type ActivityAuditSummary, type AgentLeaderboardEntry } from '@/services/reportService'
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
  /** The headline figures (sales, stock, deliveries, profit) are still loading. */
  loading: boolean
  /** The charts, lists and today's orders are still loading. */
  detailLoading: boolean
  /** Names of the figures that could not be loaded, so a failure is not shown as zero. */
  failed: string[]
  reload: () => void
  chartView: string
  setChartView: (v: string) => void
  salesSummary: SalesSummary | null
  prevSalesSummary: SalesSummary | null
  salesTrend: SalesTrend[]
  salesBySource: SalesBySource | null
  salesByStatus: SalesByStatus[]
  statusTrend: StatusTrendPoint[]
  topCustomers: TopCustomer[]
  deliverySummary: DeliverySummary | null
  failureReasons: FailureReason[]
  driverPerformance: DriverPerformance[]
  topSellers: TopSeller[]
  productsByCategory: ProductByCategory[]
  inventorySummary: InventorySummary | null
  lowStockItems: LowStockItem[]
  profitLoss: ProfitLoss | null
  commissionLiability: CommissionLiability | null
  activityAudit: ActivityAuditSummary | null
  todayOrders: OrderResponse[]
  /** Orders waiting to be confirmed, from any day; null when not known. */
  pendingOrders: number | null
  leaderboard: AgentLeaderboardEntry[]
  /** The daily trend for the previous period, to lay beside the current one. */
  prevSalesTrend: SalesTrend[]
  /** Every day of the period, each with the same day of the previous period in `previous`. */
  trendData: TrendPoint[]
  /** The same days, for charts that need to show the quiet ones too. */
  chartDays: string[]
}

export type TrendPoint = SalesTrend & { previous?: number }

/** Today's orders, newest first. */
function todays(orders: OrderResponse[]) {
  const today = isoDay()
  return orders.filter(o => o.createdAt?.startsWith(today)).slice(0, 10)
}

/** One point per day, with nothing sold shown as zero. No sales at all gives no points, so the chart can say so. */
function fillTrend(days: string[], trend: SalesTrend[], previousDays: string[], previous: SalesTrend[], key: 'totalOrders' | 'totalRevenue'): TrendPoint[] {
  if (trend.length === 0) return []
  const byDay = new Map(trend.map(d => [d.period, d]))
  const before = new Map(previous.map(d => [d.period, d]))
  return days.map((day, i) => ({
    ...(byDay.get(day) ?? { period: day, totalOrders: 0, totalRevenue: 0, totalCommission: 0 }),
    previous: previousDays[i] ? before.get(previousDays[i])?.[key] ?? 0 : undefined,
  }))
}

export function useDashboardData(): DashboardData {
  const [period, setPeriod] = useState('this_month')
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(true)
  const [failed, setFailed] = useState<string[]>([])
  const [reloadToken, setReloadToken] = useState(0)
  const [chartView, setChartView] = useState('revenue')

  const [salesSummary, setSalesSummary] = useState<SalesSummary | null>(null)
  const [prevSalesSummary, setPrevSalesSummary] = useState<SalesSummary | null>(null)
  const [salesTrend, setSalesTrend] = useState<SalesTrend[]>([])
  const [prevSalesTrend, setPrevSalesTrend] = useState<SalesTrend[]>([])
  const [salesBySource, setSalesBySource] = useState<SalesBySource | null>(null)
  const [salesByStatus, setSalesByStatus] = useState<SalesByStatus[]>([])
  const [statusTrend, setStatusTrend] = useState<StatusTrendPoint[]>([])
  const [topCustomers, setTopCustomers] = useState<TopCustomer[]>([])
  const [deliverySummary, setDeliverySummary] = useState<DeliverySummary | null>(null)
  const [failureReasons, setFailureReasons] = useState<FailureReason[]>([])
  const [driverPerformance, setDriverPerformance] = useState<DriverPerformance[]>([])
  const [topSellers, setTopSellers] = useState<TopSeller[]>([])
  const [productsByCategory, setProductsByCategory] = useState<ProductByCategory[]>([])
  const [inventorySummary, setInventorySummary] = useState<InventorySummary | null>(null)
  const [lowStockItems, setLowStockItems] = useState<LowStockItem[]>([])
  const [profitLoss, setProfitLoss] = useState<ProfitLoss | null>(null)
  const [commissionLiability, setCommissionLiability] = useState<CommissionLiability | null>(null)
  const [activityAudit, setActivityAudit] = useState<ActivityAuditSummary | null>(null)
  const [todayOrders, setTodayOrders] = useState<OrderResponse[]>([])
  const [pendingOrders, setPendingOrders] = useState<number | null>(null)
  const [leaderboard, setLeaderboard] = useState<AgentLeaderboardEntry[]>([])

  useEffect(() => {
    let cancelled = false
    const misses: string[] = []
    // A figure that fails is emptied, so the last period's is not left standing under the new one.
    const take = <T, E>(label: string, result: PromiseSettledResult<T>, apply: (value: T | E) => void, empty: E) => {
      if (cancelled) return
      if (result.status === 'fulfilled') { apply(result.value); return }
      apply(empty)
      misses.push(label)
    }
    const publish = () => { if (!cancelled) setFailed([...misses]) }

    setLoading(true)
    setDetailLoading(true)
    setFailed([])

    const prevPeriod = getPreviousPeriod(period)
    const prevDays = previousDays(period)

    // The numbers at the top of the page come first, so the page is usable as soon as they arrive.
    Promise.allSettled([
      reportService.getSalesSummary(period),
      prevDays ? reportService.getSalesSummary(period, prevDays) : Promise.resolve(null),
      reportService.getInventorySummary(),
      reportService.getDeliverySummary(period),
      reportService.getProfitLoss(period),
      reportService.getCommissionLiability(),
    ]).then(([sales, prev, inventory, delivery, profit, liability]) => {
      take('Sales', sales, setSalesSummary, null)
      take('Previous period', prev, setPrevSalesSummary, null)
      take('Stock', inventory, setInventorySummary, null)
      take('Deliveries', delivery, setDeliverySummary, null)
      take('Profit and loss', profit, setProfitLoss, null)
      take('Commission owed', liability, setCommissionLiability, null)
      publish()
    }).finally(() => { if (!cancelled) setLoading(false) })

    Promise.allSettled([
      reportService.getSalesTrend(period),
      reportService.getSalesBySource(period),
      reportService.getSalesByStatus(period),
      reportService.getSalesStatusTrend(period),
      reportService.getTopCustomers(period, 5),
      reportService.getDeliveryFailureReasons(period),
      reportService.getDriverPerformance(period),
      reportService.getTopSellers(period, 5),
      reportService.getProductsByCategory(period),
      reportService.getLowStockItems(5),
      reportService.getActivityAuditSummary(period),
      reportService.getLeaderboard(),
      orderService.getAllOrders({ page: 0, size: 10, sort: 'createdAt,desc' }),
      // Only a comparison line: if it fails the chart simply shows the current period.
      prevPeriod ? reportService.getSalesTrend(prevPeriod) : Promise.resolve([] as SalesTrend[]),
      // Every order still waiting, whatever day it came in.
      reportService.getOrderSummary('all'),
    ]).then(([trend, source, status, statusDays, customers, reasons, drivers, sellers, categories, lowStock, audit, board, orders, prevTrend, pending]) => {
      if (!cancelled) setPrevSalesTrend(prevTrend.status === 'fulfilled' ? prevTrend.value : [])
      take('Sales trend', trend, setSalesTrend, [])
      take('Sales by source', source, setSalesBySource, null)
      take('Sales by status', status, v => setSalesByStatus(v ?? []), [])
      take('Orders by status per day', statusDays, v => setStatusTrend(v ?? []), [])
      take('Top customers', customers, v => setTopCustomers(v ?? []), [])
      take('Delivery failures', reasons, v => setFailureReasons(v ?? []), [])
      take('Driver performance', drivers, v => setDriverPerformance(v ?? []), [])
      take('Top sellers', sellers, v => setTopSellers(v ?? []), [])
      take('Products by category', categories, v => setProductsByCategory(v ?? []), [])
      take('Low stock', lowStock, v => setLowStockItems(v ?? []), [])
      take('Activity', audit, setActivityAudit, null)
      take('Agent leaderboard', board, v => setLeaderboard(Array.isArray(v) ? v : []), [])
      take('Today’s orders', orders, v => setTodayOrders(todays(v)), [])
      take('Orders awaiting confirmation', pending, v => setPendingOrders(v?.pendingCount ?? null), null)
      publish()
    }).finally(() => { if (!cancelled) setDetailLoading(false) })

    return () => { cancelled = true }
  }, [period, reloadToken])

  const reload = useCallback(() => setReloadToken(n => n + 1), [])

  // Orders, expenses and commissions move the figures: refresh the ones at the top and today's
  // orders, without blanking the page.
  const [live, setLive] = useState(0)
  const bump = () => setLive(n => n + 1)
  useLiveSignal('/topic/order-changes', bump)
  useLiveSignal('/topic/expenses', bump)
  useLiveSignal('/topic/commissions', bump)

  useEffect(() => {
    if (!live) return
    let cancelled = false
    const apply = <T,>(set: (value: T) => void) => (value: T) => { if (!cancelled) set(value) }
    // Wait for a burst of changes to settle.
    const wait = setTimeout(() => {
      reportService.getSalesSummary(period).then(apply(setSalesSummary)).catch(() => {})
      reportService.getDeliverySummary(period).then(apply(setDeliverySummary)).catch(() => {})
      reportService.getProfitLoss(period).then(apply(setProfitLoss)).catch(() => {})
      reportService.getCommissionLiability().then(apply(setCommissionLiability)).catch(() => {})
      orderService.getAllOrders({ page: 0, size: 10, sort: 'createdAt,desc' }).then(apply(v => setTodayOrders(todays(v)))).catch(() => {})
      reportService.getOrderSummary('all').then(apply(v => setPendingOrders(v.pendingCount))).catch(() => {})
    }, 2000)
    return () => { cancelled = true; clearTimeout(wait) }
  }, [live, period])

  const trendKey = chartView === 'orders' ? 'totalOrders' : 'totalRevenue'
  const prevPeriod = getPreviousPeriod(period)
  const chartDays = periodDays(period, [...salesTrend.map(d => d.period), ...statusTrend.map(p => p.day)])
  const trendData = fillTrend(chartDays, salesTrend, prevPeriod && prevSalesTrend.length > 0 ? periodDays(prevPeriod, prevSalesTrend.map(d => d.period)) : [], prevSalesTrend, trendKey)

  return {
    period, setPeriod, loading, detailLoading, failed, reload, chartView, setChartView,
    salesSummary, prevSalesSummary, salesTrend, salesBySource, salesByStatus, statusTrend,
    topCustomers, deliverySummary, failureReasons,
    driverPerformance, topSellers, productsByCategory,
    inventorySummary, lowStockItems, profitLoss, commissionLiability, activityAudit,
    todayOrders, pendingOrders, leaderboard, trendData, chartDays, prevSalesTrend,
  }
}

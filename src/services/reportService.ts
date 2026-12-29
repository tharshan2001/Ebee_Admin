import api from './api'

interface ApiResponse<T> {
  success: boolean
  message: string
  data: T | null
}

export interface PeriodRange {
  startDate: string
  endDate: string
}

export interface SalesSummary {
  totalRevenue: number
  totalOrders: number
  averageOrderValue: number
  totalCommission: number
  period: PeriodRange
  previousPeriod: {
    totalRevenue: number
    totalOrders: number
    totalCommission: number
    revenueChangePercent: number
    ordersChangePercent: number
  }
}

export interface SalesTrend {
  period: string
  totalOrders: number
  totalRevenue: number
  totalCommission: number | null
}

export interface SalesBySource {
  agent: { totalRevenue: number; totalOrders: number; percentageOfRevenue: number }
  direct: { totalRevenue: number; totalOrders: number; percentageOfRevenue: number }
}

export interface SalesByStatus {
  status: string
  count: number
  totalRevenue: number
  percentage: number
}

export interface OrderSummary {
  totalOrders: number
  pendingCount: number
  confirmedCount: number
  processingCount: number
  shippedCount: number
  deliveredCount: number
  cancelledCount: number
  returnedCount: number
  failedCount: number
  returnExchangeCount: number
  cancellationRate: number
  period: PeriodRange
}

export interface TopCustomer {
  customerId: string
  customerName: string
  phoneNumber: string
  orderCount: number
  totalSpent: number
  avgOrderValue: number
  rank: number
}

export interface AvgDeliveryTime {
  avgHours: number
  minHours: number
  maxHours: number
  deliveredCount: number
}

export interface DeliverySummary {
  totalDeliveries: number
  successCount: number
  failCount: number
  successRate: number
  avgDeliveryHours: number | null
  period: PeriodRange
}

export interface DeliveryByDriver {
  driverId: string
  driverName: string
  totalDeliveries: number
  successCount: number
  failCount: number
  successRate: number
}

export interface FailureReason {
  reason: string
  count: number
  percentage: number
}

export interface CommissionSummary {
  totalApproved: number
  totalPaid: number
  totalProcessing: number
  totalPending: number
  outstandingLiability: number
  period: PeriodRange
}

export interface CommissionByAgent {
  agentId: string
  agentCode: string
  agentName: string
  orderCount: number | null
  totalCommission: number
  paidAmount: number
  pendingAmount: number
}

export interface PendingAging {
  ageBucket: string
  count: number
  totalAmount: number
}

export interface AgentSummary {
  totalActive: number
  totalInactive: number
  newRegistrations: number
  totalAgents: number
  period: PeriodRange
}

export interface AgentByDistrict {
  district: string
  agentCount: number
  activeCount: number
}

export interface DriverSummary {
  totalDrivers: number
  activeCount: number
  suspendedCount: number
  offlineCount: number
  onTripCount: number
}

export interface DriverPerformance {
  driverId: string
  driverName: string
  deliveriesAssigned: number
  deliveriesCompleted: number
  deliveriesFailed: number
  successRate: number
  avgDeliveryHours: number | null
}

export interface CustomerSummary {
  totalCustomers: number
  newCustomersThisPeriod: number
  activeCustomers: number
  repeatOrderCount: number
  repeatRate: number
  period: PeriodRange
}

export interface CustomerByDistrict {
  district: string
  customerCount: number
}

export interface ProductSummary {
  totalProducts: number
  activeCount: number
  inactiveCount: number
  categoryCount: number
}

export interface TopSeller {
  productId: string
  productName: string
  itemCode: string
  category: string
  quantitySold: number
  revenue: number
  rank: number
}

export interface ProductByCategory {
  category: string
  productCount: number
  quantitySold: number
  revenue: number
}

export interface InventorySummary {
  totalStockQty: number
  totalStockValue: number
  lowStockCount: number
  outOfStockCount: number
}

/** One product at one location. */
export interface LowStockItem {
  /** Absent from older backends, like `locationName` and `lowSince`. */
  inventoryId?: string
  locationName?: string | null
  /** When it went from enough to low. */
  lowSince?: string | null
  productId: string
  productName: string
  itemCode: string
  currentStock: number
  reorderLevel: number
  shortfall: number
}

export interface ProfitLoss {
  totalRevenue: number
  collectedRevenue: number
  outstandingRevenue: number
  totalCostPrice: number
  grossProfit: number
  grossMargin: number
  totalCommissions: number
  totalExpenses: number
  /** Cost of stock lost to damage and expiry, net of recoveries (absent from older backends). */
  stockLosses?: number
  netProfit: number
  period: PeriodRange
}

export interface CommissionLiability {
  totalUnpaid: number
  approvedAmount: number
  processingAmount: number
  /** processingAmount after what agents owe us comes off. */
  readyToPay?: number
  approvedCount: number
  processingCount: number
  /** Agents with a commission ready to be paid (absent from older backends). */
  processingAgents?: number
}

export interface ActivityAuditSummary {
  totalActions: number
  actionBreakdown: { action: string; count: number; uniqueUsers: number }[]
  period: PeriodRange
}

export interface AgentLeaderboardEntry {
  rank: number
  agentId: string
  agentCode: string
  agentName: string
  district: string
  totalOrders: number
  totalRevenue: number
  totalCommission: number
  avgOrderValue: number
  currentUser: boolean
}

export const reportService = {
  // #1
  getSalesSummary: (period?: string, days?: { startDate: string; endDate: string }) =>
    api.get<ApiResponse<SalesSummary>>('/reports/sales/summary', { params: { period, ...days } })
      .then(r => r.data.data!),

  // #2
  getSalesTrend: (period?: string, granularity = 'daily', days?: PeriodRange) =>
    api.get<ApiResponse<SalesTrend[]>>('/reports/sales/trend', { params: { period, granularity, ...days } })
      .then(r => r.data.data ?? []),

  // #3
  getSalesBySource: (period?: string) =>
    api.get<ApiResponse<SalesBySource>>('/reports/sales/by-source', { params: { period } })
      .then(r => r.data.data!),

  // #4
  getSalesByStatus: (period?: string) =>
    api.get<ApiResponse<SalesByStatus[]>>('/reports/sales/by-status', { params: { period } })
      .then(r => r.data.data ?? []),

  // #5
  getOrderSummary: (period?: string) =>
    api.get<ApiResponse<OrderSummary>>('/reports/orders/summary', { params: { period } })
      .then(r => r.data.data!),

  // #6
  getTopCustomers: (period?: string, limit = 10) =>
    api.get<ApiResponse<TopCustomer[]>>('/reports/orders/top-customers', { params: { period, limit } })
      .then(r => r.data.data ?? []),

  // #7
  getAvgDeliveryTime: (period?: string) =>
    api.get<ApiResponse<AvgDeliveryTime>>('/reports/orders/avg-delivery-time', { params: { period } })
      .then(r => r.data.data!),

  // #8
  getDeliverySummary: (period?: string) =>
    api.get<ApiResponse<DeliverySummary>>('/reports/deliveries/summary', { params: { period } })
      .then(r => r.data.data!),

  // #9
  getDeliveriesByDriver: (period?: string) =>
    api.get<ApiResponse<DeliveryByDriver[]>>('/reports/deliveries/by-driver', { params: { period } })
      .then(r => r.data.data ?? []),

  // #10
  getDeliveryFailureReasons: (period?: string) =>
    api.get<ApiResponse<FailureReason[]>>('/reports/deliveries/failure-reasons', { params: { period } })
      .then(r => r.data.data ?? []),

  // #11
  getCommissionSummary: (period?: string) =>
    api.get<ApiResponse<CommissionSummary>>('/reports/commissions/summary', { params: { period } })
      .then(r => r.data.data!),

  // #12
  getCommissionsByAgent: (period?: string) =>
    api.get<ApiResponse<CommissionByAgent[]>>('/reports/commissions/by-agent', { params: { period } })
      .then(r => r.data.data ?? []),

  // #13
  getCommissionPendingAging: (period?: string) =>
    api.get<ApiResponse<PendingAging[]>>('/reports/commissions/pending-aging', { params: { period } })
      .then(r => r.data.data ?? []),

  // #14
  getAgentSummary: (period?: string) =>
    api.get<ApiResponse<AgentSummary>>('/reports/agents/summary', { params: { period } })
      .then(r => r.data.data!),

  // #15 — no period
  getAgentsByDistrict: () =>
    api.get<ApiResponse<AgentByDistrict[]>>('/reports/agents/by-district')
      .then(r => r.data.data ?? []),

  // #16 — no period
  getDriverSummary: () =>
    api.get<ApiResponse<DriverSummary>>('/reports/drivers/summary')
      .then(r => r.data.data!),

  // #17
  getDriverPerformance: (period?: string) =>
    api.get<ApiResponse<DriverPerformance[]>>('/reports/drivers/performance', { params: { period } })
      .then(r => r.data.data ?? []),

  // #18
  getCustomerSummary: (period?: string) =>
    api.get<ApiResponse<CustomerSummary>>('/reports/customers/summary', { params: { period } })
      .then(r => r.data.data!),

  // #19 — no period
  getCustomersByDistrict: () =>
    api.get<ApiResponse<CustomerByDistrict[]>>('/reports/customers/by-district')
      .then(r => r.data.data ?? []),

  // #20 — no period
  getProductSummary: () =>
    api.get<ApiResponse<ProductSummary>>('/reports/products/summary')
      .then(r => r.data.data!),

  // #21
  getTopSellers: (period?: string, limit = 10) =>
    api.get<ApiResponse<TopSeller[]>>('/reports/products/top-sellers', { params: { period, limit } })
      .then(r => r.data.data ?? []),

  // #22
  getProductsByCategory: (period?: string) =>
    api.get<ApiResponse<ProductByCategory[]>>('/reports/products/by-category', { params: { period } })
      .then(r => r.data.data ?? []),

  // #23 — no period
  getInventorySummary: () =>
    api.get<ApiResponse<InventorySummary>>('/reports/inventory/summary')
      .then(r => r.data.data!),

  // #24 — no period
  getLowStockItems: () =>
    api.get<ApiResponse<LowStockItem[]>>('/reports/inventory/low-stock')
      .then(r => r.data.data ?? []),

  // #25
  getProfitLoss: (period?: string) =>
    api.get<ApiResponse<ProfitLoss>>('/reports/financial/profit-loss', { params: { period } })
      .then(r => r.data.data!),

  // #26 — no period
  getCommissionLiability: () =>
    api.get<ApiResponse<CommissionLiability>>('/reports/financial/commission-liability')
      .then(r => r.data.data!),

  // #27
  getActivityAuditSummary: (period?: string) =>
    api.get<ApiResponse<ActivityAuditSummary>>('/reports/activity/audit-summary', { params: { period } })
      .then(r => r.data.data!),

  // #28
  /** All time unless days are given. */
  getLeaderboard: (metric = 'revenue', limit = 5, days?: PeriodRange) =>
    api.get<ApiResponse<AgentLeaderboardEntry[]>>('/sales/leaderboard', { params: { metric, limit, ...days } })
      .then(r => r.data.data ?? []),
}

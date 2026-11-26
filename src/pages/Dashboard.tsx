import { motion } from 'motion/react'
import { Link } from 'react-router-dom'
import { staggerContainer } from '@/lib/animation'
import '@/css/scrollbar-hide.css'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'
import { useDashboardData } from '@/hooks/useDashboardData'
import DashboardHeader from '@/components/dashboard/DashboardHeader'
import DashboardKpiGrid from '@/components/dashboard/DashboardKpiGrid'
import DashboardCharts from '@/components/dashboard/DashboardCharts'
import DashboardSummaryRow from '@/components/dashboard/DashboardSummaryRow'
import DashboardTables from '@/components/dashboard/DashboardTables'
import DashboardDataSections from '@/components/dashboard/DashboardDataSections'
import DashboardActiveTrips from '@/components/dashboard/DashboardActiveTrips'
import DashboardTodayOrders from '@/components/dashboard/DashboardTodayOrders'
import { useTourStep } from '@/hooks/useTourStep'

function SkeletonCard({ className }: { className?: string }) {
  return <div className={className}><Card><CardContent className="p-4"><Skeleton className="h-4 w-24 mb-2" /><Skeleton className="h-8 w-32" /></CardContent></Card></div>
}

function DashboardActionQueue({ pendingOrders, failedDeliveries, lowStockCount }: { pendingOrders: number; failedDeliveries: number; lowStockCount: number }) {
  const items = [
    { label: 'Orders awaiting confirmation', count: pendingOrders, to: '/orders?status=PENDING' },
    { label: 'Failed deliveries', count: failedDeliveries, to: '/delivery' },
    { label: 'Products below reorder level', count: lowStockCount, to: '/products' },
  ].filter(item => item.count > 0)

  return (
    <Card>
      <CardContent className="p-4">
        <h2 className="text-base font-medium">Needs attention</h2>
        {items.length === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">Nothing needs attention right now.</p>
        ) : (
          <ul className="mt-3 divide-y divide-hairline-soft">
            {items.map(item => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className="flex items-center justify-between gap-3 py-2 text-sm rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background"
                >
                  <span className="text-foreground">{item.label}</span>
                  <span className="font-semibold tabular-nums text-brand-green-deep">{item.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

export default function Dashboard() {
  useTourStep('/')

  const {
    period, setPeriod, loading, chartView, setChartView,
    salesSummary, prevSalesSummary, inventorySummary, profitLoss,
    trendData, salesBySource, salesByStatus,
    deliverySummary, commissionLiability,
    topCustomers, leaderboard, activityAudit, failureReasons,
    driverPerformance, topSellers, productsByCategory, lowStockItems,
    todayOrders,
  } = useDashboardData()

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
              <DashboardHeader period={period} onPeriodChange={setPeriod} />

              <DashboardActionQueue
                pendingOrders={todayOrders.filter(order => order.status === 'PENDING').length}
                failedDeliveries={deliverySummary?.failCount ?? 0}
                lowStockCount={lowStockItems.length}
              />

              <div data-tour="dashboard-stats">
                <DashboardKpiGrid
                  salesSummary={salesSummary}
                  prevSalesSummary={prevSalesSummary}
                  inventorySummary={inventorySummary}
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <DashboardActiveTrips />
                <DashboardTodayOrders todayOrders={todayOrders} />
              </div>

              <div data-tour="dashboard-charts">
                <DashboardCharts
                  trendData={trendData}
                  salesBySource={salesBySource}
                  salesByStatus={salesByStatus}
                  chartView={chartView}
                  onChartViewChange={setChartView}
                />
              </div>

              <DashboardSummaryRow
                deliverySummary={deliverySummary}
                inventorySummary={inventorySummary}
                profitLoss={profitLoss}
                commissionLiability={commissionLiability}
                salesSummary={salesSummary}
              />

              <details className="rounded-xl border border-border bg-card">
                <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background">
                  More reports
                </summary>
                <div className="space-y-4 px-4 pb-4" data-tour="dashboard-recent">
                  <DashboardTables
                    topCustomers={topCustomers}
                    leaderboard={leaderboard}
                    activityAudit={activityAudit}
                    failureReasons={failureReasons}
                    period={period}
                  />

                  <DashboardDataSections
                    driverPerformance={driverPerformance}
                    topSellers={topSellers}
                    productsByCategory={productsByCategory}
                    lowStockItems={lowStockItems}
                    period={period}
                  />
                </div>
              </details>
            </>
          )}
        </motion.div>
      </div>
    </div>
  )
}

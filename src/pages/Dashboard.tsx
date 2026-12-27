import { motion } from 'motion/react'
import { staggerContainer } from '@/lib/animation'
import '@/css/scrollbar-hide.css'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useDashboardData } from '@/hooks/useDashboardData'
import DashboardHeader from '@/components/dashboard/DashboardHeader'
import DashboardKpiGrid from '@/components/dashboard/DashboardKpiGrid'
import DashboardSalesTiles from '@/components/dashboard/DashboardSalesTiles'
import DashboardActionQueue from '@/components/dashboard/DashboardActionQueue'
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

export default function Dashboard() {
  useTourStep('/')

  const {
    period, setPeriod, loading, detailLoading, failed, reload, chartView, setChartView,
    salesSummary, prevSalesSummary, inventorySummary, profitLoss,
    trendData, chartDays, salesTrend, salesBySource, salesByStatus, statusTrend,
    deliverySummary, commissionLiability,
    topCustomers, leaderboard, activityAudit, failureReasons,
    driverPerformance, topSellers, productsByCategory, lowStockItems,
    todayOrders, pendingOrders,
  } = useDashboardData()

  const missing = (label: string) => failed.includes(label)

  return (
    <div className="h-full overflow-hidden">
      <div className="h-full overflow-y-auto overflow-x-hidden pt-1 pb-6 [body[data-buzz-button]_&]:pb-24 scrollbar-hide">
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-4">
          <DashboardHeader period={period} onPeriodChange={setPeriod} />

          {failed.length > 0 && (
            <div role="alert" className="flex items-center justify-between gap-4 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-2.5 text-sm">
              <p className="text-foreground">
                Could not load: {failed.join(', ')}. Those figures are left blank rather than shown as zero.
              </p>
              <Button size="sm" variant="outline" className="h-7 shrink-0 text-xs" onClick={reload}>Try again</Button>
            </div>
          )}

          <DashboardActionQueue
            loading={loading || detailLoading}
            pendingOrders={pendingOrders}
            failedDeliveries={deliverySummary?.failCount ?? null}
            lowStockCount={missing('Low stock') ? null : lowStockItems.length}
          />

          <div data-tour="dashboard-stats">
            {loading ? (
              <div className="grid grid-cols-4 gap-4">
                {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
              </div>
            ) : (
              <DashboardKpiGrid
                salesSummary={salesSummary}
                prevSalesSummary={prevSalesSummary}
                period={period}
                inventorySummary={inventorySummary}
                lowStockCount={detailLoading || missing('Low stock') ? null : lowStockItems.length}
              />
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <DashboardActiveTrips />
            {detailLoading ? <Card className="h-[400px]"><CardContent className="p-4"><Skeleton className="h-4 w-32 mb-4" /><Skeleton className="h-10 w-full" /></CardContent></Card> : <DashboardTodayOrders todayOrders={todayOrders} failed={missing('Today’s orders')} />}
          </div>

          {!loading && (
            <DashboardSalesTiles
              salesSummary={salesSummary}
              prevSalesSummary={prevSalesSummary}
              period={period}
              profitLoss={profitLoss}
              salesTrend={detailLoading || missing('Sales trend') ? null : salesTrend}
              salesByStatus={detailLoading || missing('Sales by status') ? null : salesByStatus}
            />
          )}

          {detailLoading ? (
            <Card><CardContent className="p-4"><Skeleton className="h-4 w-32 mb-4" /><Skeleton className="h-56 w-full" /></CardContent></Card>
          ) : (
            <div data-tour="dashboard-charts">
              <DashboardCharts
                trendData={trendData}
                chartDays={chartDays}
                salesBySource={salesBySource}
                salesByStatus={salesByStatus}
                statusTrend={statusTrend}
                chartView={chartView}
                onChartViewChange={setChartView}
              />
            </div>
          )}

          {!loading && (
            <DashboardSummaryRow
              deliverySummary={deliverySummary}
              inventorySummary={inventorySummary}
              profitLoss={profitLoss}
              commissionLiability={commissionLiability}
            />
          )}

          <details className="rounded-xl border border-border bg-card" data-tour="dashboard-recent">
            <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background">
              More reports
            </summary>
            <div className="space-y-4 px-4 pb-4">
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
        </motion.div>
      </div>
    </div>
  )
}

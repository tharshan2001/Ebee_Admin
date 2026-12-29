import { useSearchParams } from 'react-router-dom'
import DashboardActiveTrips from '@/components/dashboard/DashboardActiveTrips'
import DashboardAttention from '@/components/dashboard/DashboardAttention'
import DashboardHeader from '@/components/dashboard/DashboardHeader'
import FigureCards from '@/components/dashboard/FigureCards'
import OrderStatusPanel from '@/components/dashboard/OrderStatusPanel'
import { periodOf } from '@/components/dashboard/periods'
import ProfitPanel from '@/components/dashboard/ProfitPanel'
import ReportsPanel from '@/components/dashboard/ReportsPanel'
import SalesPanel from '@/components/dashboard/SalesPanel'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useDashboardData } from '@/hooks/useDashboardData'
import { useTourStep } from '@/hooks/useTourStep'
import '@/css/scrollbar-hide.css'

const ROW = 'grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-4'

export default function Dashboard() {
  useTourStep('/')
  const [params, setParams] = useSearchParams()
  const period = periodOf(params.get('period')).key
  const { figures, missing, reload } = useDashboardData(period)
  const panel = { period, onRetry: () => void reload() }

  return (
    <div className="relative h-full space-y-4 overflow-x-hidden overflow-y-auto px-0.5 pt-1 pb-6 scrollbar-hide [body[data-buzz-button]_&]:pb-24">
      <DashboardHeader period={period} onPeriodChange={next => setParams(had => { had.set('period', next); return had }, { replace: true })} />

      {missing.length > 0 && (
        <div role="alert" className="flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 py-2.5 pr-2.5 pl-4 text-sm">
          <p className="flex-1">{missing.includes('sales') ? 'Sales figures' : 'Some figures'} couldn’t load. Nothing below is counted as zero.</p>
          <Button size="sm" variant="outline" className="bg-card" onClick={() => void reload()}>Try again</Button>
        </div>
      )}

      {figures ? <FigureCards figures={figures} period={period} /> : (
        <div className="grid grid-cols-5 gap-3" role="status" aria-label="Loading figures">
          {[1, 2, 3, 4, 5].map(n => <Skeleton key={n} className="h-[103px] rounded-xl" />)}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        <DashboardActiveTrips />
        <DashboardAttention />
      </div>

      <div className={ROW} data-tour="dashboard-charts">
        {figures
          ? <><SalesPanel figures={figures} {...panel} /><OrderStatusPanel figures={figures} {...panel} /></>
          : [1, 2].map(n => <Skeleton key={n} className="h-[392px] rounded-xl" />)}
      </div>
      <div className={ROW} data-tour="dashboard-recent">
        {figures
          ? <><ReportsPanel figures={figures} {...panel} /><ProfitPanel figures={figures} {...panel} /></>
          : [1, 2].map(n => <Skeleton key={n} className="h-[332px] rounded-xl" />)}
      </div>
    </div>
  )
}

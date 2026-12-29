import { useMemo } from 'react'
import { TrendingUp } from 'lucide-react'
import type { Figures } from '@/hooks/useDashboardData'
import { Lost, Nothing, Panel } from './Panel'
import { periodOf, type PeriodKey } from './periods'
import ActivityRibbon from './ribbon/ActivityRibbon'
import { salesBars } from './salesChart'

/** How much was sold on each day, week or month of the period. */
export default function SalesAmountPanel({ figures: { trend }, period, onRetry }: { figures: Figures; period: PeriodKey; onRetry: () => void }) {
  const { step, bars } = useMemo(() => salesBars(period, trend ?? [], undefined), [period, trend])
  const data = useMemo(() => bars.map(b => ({ label: b.label, value: b.amount })), [bars])
  if (trend && data.some(p => p.value)) {
    return (
      <Panel label="Sales amount" className="h-[400px]">
        <ActivityRibbon key={period} data={data} label="Sales amount" unit="LKR" step={step} />
      </Panel>
    )
  }
  return (
    <Panel label="Sales amount" className="h-[400px]">
      <h2 className="type-section">Sales amount</h2>
      {trend ? <Nothing icon={TrendingUp}>No sales {periodOf(period).name.toLowerCase()}</Nothing> : <Lost onRetry={onRetry} />}
    </Panel>
  )
}

import type { Figures } from '@/hooks/useDashboardData'
import { cn } from '@/lib/utils'
import { cents } from './format'
import { Lost, Panel } from './Panel'
import { periodOf, type PeriodKey } from './periods'

/** From sales down to profit, one line per cost. */
export default function ProfitPanel({ figures: { profit: p }, period, onRetry }: { figures: Figures; period: PeriodKey; onRetry: () => void }) {
  const lines: [string, number][] = p ? [
    ['Sales', p.totalRevenue],
    ['Cost of goods', -p.totalCostPrice],
    ['Commission', -p.totalCommissions],
    ['Expenses', -p.totalExpenses],
    ...(p.stockLosses ? [['Stock losses', -p.stockLosses] as [string, number]] : []),
  ] : []
  return (
    <Panel label="How profit is worked out">
      <h2 className="type-section">How profit is worked out</h2>
      <p className="text-[13px] text-muted-foreground">{periodOf(period).name}</p>
      {!p ? <Lost onRetry={onRetry} /> : (
        <>
          <dl className="mt-3 text-sm tabular-nums">
            {lines.map(([name, amount]) => (
              <div key={name} className="flex justify-between py-[7px]">
                <dt className="text-muted-foreground">{name}</dt>
                <dd>{cents(amount || 0)}</dd>
              </div>
            ))}
            <div className="mt-[5px] flex justify-between border-t border-border pt-3 text-base font-semibold">
              <dt>{p.netProfit < 0 ? 'Loss' : 'Profit'}</dt>
              <dd className={cn(p.netProfit < 0 && 'text-destructive')}>{cents(p.netProfit)}</dd>
            </div>
          </dl>
          <div className="mt-auto pt-3.5">
            <div className="border-t border-border pt-3.5">
              <p className="flex justify-between text-sm font-medium tabular-nums"><span>Money received</span><span>{cents(p.collectedRevenue)}</span></p>
              <p className="text-[13px] text-muted-foreground">Includes payments for earlier orders</p>
            </div>
          </div>
        </>
      )}
    </Panel>
  )
}

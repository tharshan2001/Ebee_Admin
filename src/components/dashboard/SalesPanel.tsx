import { useState } from 'react'
import { ChartColumn } from 'lucide-react'
import type { Figures } from '@/hooks/useDashboardData'
import { cn } from '@/lib/utils'
import { count, lkr, short } from './format'
import { Lost, Nothing, Panel, Segments } from './Panel'
import { oneDay, periodOf, type PeriodKey } from './periods'
import { roundUp, salesBars } from './salesChart'

type View = 'amount' | 'orders'
const orders = (n: number) => `${count(n)} ${n === 1 ? 'order' : 'orders'}`

function Chart({ figures: f, period }: { figures: Figures; period: PeriodKey }) {
  const [view, setView] = useState<View>('amount')
  const [at, setAt] = useState<number | null>(null)
  const { name, than } = periodOf(period)
  const single = oneDay(period)
  const { step, bars } = salesBars(period, f.trend ?? [], f.trendBefore)

  const compared = bars.some(b => b.before)
  const top = roundUp(Math.max(0, ...bars.flatMap(b => [b[view], b.before?.[view] ?? 0])))
  const share = (n: number) => `${Math.max(0, n) / top * 100}%`
  const say = (n: number, as: View = view) => as === 'amount' ? lkr(n) : orders(n)
  const every = Math.ceil(bars.length / 10)
  const read = at === null ? undefined : bars[at]
  const best = bars.reduce<typeof bars[number] | null>((m, b) => b[view] > (m?.[view] ?? 0) ? b : m, null)
  const sold = f.sales?.totalOrders ?? 0
  const agents = f.source?.agent.percentageOfRevenue

  return (
    <>
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="type-section">Sales</h2>
          <p className="text-[13px] text-muted-foreground">{single ? `The last 7 days, ${name.toLowerCase()} in dark` : `${name}, by ${step}`}</p>
        </div>
        <Segments label="Show" options={[['amount', 'Amount'], ['orders', 'Orders']]} value={view} onChange={setView} />
      </div>
      {!bars.some(b => b.orders || b.before?.orders) ? (
        <Nothing icon={ChartColumn}>No sales {name.toLowerCase()}</Nothing>
      ) : (
        <>
          <div className="mt-2 flex gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-[3px] bg-[oklch(0.62_0.15_165)]" />{name}</span>
            {compared && <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-[3px] bg-[oklch(0.89_0_0)]" />{than[0].toUpperCase() + than.slice(1)}</span>}
          </div>
          <div
            role="group"
            tabIndex={0}
            aria-label={`Sales by ${step}. Use the left and right arrow keys to read each ${step}.`}
            className="relative mt-2.5 h-[210px] rounded-sm text-xs text-muted-foreground tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            onKeyDown={e => {
              const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
              if (!by) return
              e.preventDefault()
              setAt(Math.max(0, Math.min(bars.length - 1, (at ?? (by > 0 ? -1 : bars.length)) + by)))
            }}
            onBlur={() => setAt(null)}
            onMouseLeave={() => setAt(null)}
          >
            <div className="absolute inset-x-0 top-2 bottom-6" aria-hidden="true">
              {[1, 0.5, 0].map(k => (
                <div key={k} className="absolute inset-x-0 flex -translate-y-1/2 items-center gap-2" style={{ top: `${(1 - k) * 100}%` }}>
                  <span className="w-9 shrink-0 text-right">{view === 'amount' ? short(top * k) : count(top * k)}</span>
                  <span className="h-px flex-1 bg-border" />
                </div>
              ))}
              <div className="absolute inset-y-0 right-0 left-11 flex">
                {bars.map((b, i) => (
                  <div key={b.day} className="relative flex-1" onMouseEnter={() => setAt(i)}>
                    <div className="absolute inset-y-0 left-1/2 w-[min(62%,44px)] -translate-x-1/2">
                      {!!b.before?.[view] && <i className="absolute bottom-0 left-[-18%] w-full rounded-t-[3px] bg-[oklch(0.89_0_0)]" style={{ height: share(b.before[view]) }} />}
                      {b[view] > 0 && (
                        <i
                          data-bar
                          className={cn('absolute bottom-0 left-[18%] w-[82%] rounded-t-[3px]', at === i ? 'bg-brand-green-deep' : b.around ? 'bg-[oklch(0.86_0.07_165)]' : 'bg-[oklch(0.62_0.15_165)]')}
                          style={{ height: share(b[view]) }}
                        />
                      )}
                    </div>
                    {i % every === 0 && <span className="absolute top-full left-1/2 mt-2 -translate-x-1/2 leading-4 whitespace-nowrap">{b.label}</span>}
                  </div>
                ))}
              </div>
            </div>
            {read && at !== null && (
              <div
                className="pointer-events-none absolute -top-1.5 z-10 -translate-x-1/2 rounded-[10px] bg-foreground px-3 py-2 leading-[18px] whitespace-nowrap text-background"
                style={{ left: `clamp(12%, calc(44px + (100% - 44px) * ${(at + 0.5) / bars.length}), 86%)` }}
                aria-live="polite"
              >
                <p className="text-sm font-semibold">{read.label}: {say(read[view])}</p>
                <p>{view === 'amount' ? orders(read.orders) : lkr(read.amount)}</p>
                {read.before && <p>{say(read.before[view])} {than}</p>}
              </div>
            )}
          </div>
          <div className="mt-3.5 flex flex-wrap gap-x-6 gap-y-1.5 border-t border-border pt-3 text-[13px] text-muted-foreground [&_b]:font-medium [&_b]:text-foreground">
            {best && <span>Best {step} <b>{step === 'week' && 'from '}{best.label}, {say(best[view])}</b></span>}
            {sold > 0 && f.sales && <span>Average order <b>{lkr(f.sales.averageOrderValue)}</b></span>}
            {sold > 0 && agents !== undefined && <span>Agents sold <b>{Math.round(agents)}%</b>, direct <b>{100 - Math.round(agents)}%</b></span>}
            {f.sales && !sold && <span>No sales {name.toLowerCase()} yet.{compared && ` The grey bars are ${than}.`}</span>}
          </div>
        </>
      )}
    </>
  )
}

/** Sales over the period as bars, against the period before. */
export default function SalesPanel({ figures, period, onRetry }: { figures: Figures; period: PeriodKey; onRetry: () => void }) {
  return (
    <Panel label="Sales">
      {figures.trend ? <Chart key={period} figures={figures} period={period} /> : <><h2 className="type-section">Sales</h2><Lost onRetry={onRetry} /></>}
    </Panel>
  )
}

import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { animate, motion, useReducedMotion } from 'motion/react'
import { AlertTriangle, Check, Truck } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { fmt } from './dashboard-utils'
import { useActiveTripsFeed } from '@/hooks/useActiveTripsFeed'
import type { TripResponse } from '@/services/tripService'

type Tone = 'done' | 'route' | 'watch'

/** One plain status per trip, from what has been delivered and what failed. */
function tripStatus(t: TripResponse): { tone: Tone; label: string } {
  if (t.failedOrderCount > 0) return { tone: 'watch', label: `${t.failedOrderCount} failed` }
  if (t.orderCount > 0 && t.deliveredOrderCount >= t.orderCount) return { tone: 'done', label: 'Done' }
  if (t.deliveredOrderCount === 0) return { tone: 'route', label: 'Not started' }
  return { tone: 'route', label: 'On route' }
}

const TONE = {
  done: { icon: Check, ring: 'text-emerald-600 dark:text-emerald-400', bar: 'bg-emerald-600', badge: 'border-emerald-600/25 bg-emerald-50 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300' },
  route: { icon: Truck, ring: 'text-blue-600 dark:text-blue-400', bar: 'bg-blue-600', badge: 'border-blue-600/25 bg-blue-50 text-blue-700 dark:border-blue-400/25 dark:bg-blue-500/15 dark:text-blue-300' },
  watch: { icon: AlertTriangle, ring: 'text-amber-600 dark:text-amber-400', bar: 'bg-amber-600', badge: 'border-amber-600/25 bg-amber-50 text-amber-700 dark:border-amber-400/25 dark:bg-amber-500/15 dark:text-amber-300' },
}

function CountUp({ value }: { value: number }) {
  const reduce = useReducedMotion()
  const from = useRef(0)
  const [shown, setShown] = useState(reduce ? value : 0)
  useEffect(() => {
    if (reduce) { from.current = value; setShown(value); return }
    const c = animate(from.current, value, { duration: 0.9, ease: [0.22, 1, 0.36, 1], onUpdate: n => { from.current = n; setShown(n) } })
    return () => c.stop()
  }, [value, reduce])
  return <>{Math.round(shown)}</>
}

function Bar({ pct, className, delay = 0 }: { pct: number; className: string; delay?: number }) {
  return (
    <motion.div
      className={cn('h-full rounded-full', className)}
      initial={{ width: 0 }}
      animate={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
      transition={{ duration: 1, delay, ease: [0.22, 1, 0.36, 1] }}
    />
  )
}

export default function DashboardActiveTrips() {
  const { activeTrips, count, loading } = useActiveTripsFeed()
  const navigate = useNavigate()

  const orders = activeTrips.reduce((n, t) => n + t.orderCount, 0)
  const delivered = activeTrips.reduce((n, t) => n + t.deliveredOrderCount, 0)
  const failed = activeTrips.reduce((n, t) => n + t.failedOrderCount, 0)
  const pct = orders > 0 ? Math.round((delivered / orders) * 100) : 0

  return (
    <div className="flex h-[340px] flex-col rounded-3xl border border-border bg-muted p-1.5">
      <div className="flex min-h-0 flex-1 flex-col rounded-[18px] border border-border bg-card px-5 pb-2 pt-4">
        <div className="flex shrink-0 items-center justify-between">
          <h3 className="text-sm font-semibold">Active trips</h3>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-0.5 text-xs">
            <span className="relative h-1.5 w-1.5 rounded-full bg-emerald-600">
              <span className="absolute inset-0 animate-ping rounded-full bg-emerald-600 motion-reduce:hidden" />
            </span>
            Live
          </span>
        </div>

        {loading ? (
          <div className="mt-4 space-y-2"><Skeleton className="h-12 w-full" /><Skeleton className="h-10 w-full" /></div>
        ) : activeTrips.length === 0 ? (
          <div className="flex flex-1 items-center"><div className="w-full"><EmptyState icon={Truck} title="No active trips" /></div></div>
        ) : (
          <>
            <div className="mt-3 shrink-0 border-b border-border pb-3">
              <div className="grid grid-cols-3 gap-3">
              <div>
                <p className="text-xl font-semibold tabular-nums"><CountUp value={count} /></p>
                <p className="text-xs text-muted-foreground">On the road</p>
              </div>
              <div>
                <p className="text-xl font-semibold tabular-nums"><CountUp value={delivered} /><span className="text-xs font-normal text-muted-foreground"> of {orders}</span></p>
                <p className="text-xs text-muted-foreground">Delivered · <span className="tabular-nums">{pct}%</span></p>
              </div>
              <div>
                <p className="text-xl font-semibold tabular-nums"><CountUp value={failed} /></p>
                <p className={cn('text-xs', failed > 0 ? 'text-destructive' : 'text-muted-foreground')}>Failed</p>
              </div>
              </div>
              <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted"><Bar pct={pct} className="bg-foreground" delay={0.2} /></div>
            </div>
            <div className="scrollbar-hide -mx-1.5 min-h-0 flex-1 overflow-y-auto pt-1">
              {activeTrips.map((trip, i) => {
                const s = tripStatus(trip)
                const T = TONE[s.tone]
                const Icon = T.icon
                return (
                  <motion.div
                    key={trip.id}
                    role="link"
                    tabIndex={0}
                    onClick={() => navigate(`/trips/${trip.id}`)}
                    onKeyDown={e => { if (e.key === 'Enter') navigate(`/trips/${trip.id}`) }}
                    className="grid cursor-pointer grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-1.5 py-2 transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: 0.3 + i * 0.07, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <span className={cn('flex h-5 w-5 items-center justify-center rounded-full border-[1.5px] border-current', T.ring)}><Icon className="h-3 w-3" aria-hidden="true" /></span>
                    <div className="min-w-0">
                      <Link to={`/trips/${trip.id}`} onClick={e => e.stopPropagation()} className="block truncate text-sm font-medium hover:underline underline-offset-2">{trip.name}</Link>
                      <p className="truncate text-xs text-muted-foreground tabular-nums">{trip.driverName ?? 'Unassigned'} · {trip.deliveredOrderCount} of {trip.orderCount} delivered</p>
                      <div className="mt-1 h-[3px] max-w-40 overflow-hidden rounded-full bg-muted"><Bar pct={trip.orderCount ? (trip.deliveredOrderCount / trip.orderCount) * 100 : 0} className={T.bar} delay={0.4 + i * 0.07} /></div>
                    </div>
                    <div className="text-right">
                      <span className={cn('inline-block rounded-lg border px-2 py-0.5 text-xs font-medium', T.badge)}>{s.label}</span>
                      <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">LKR {fmt(trip.expectedAmount)}</p>
                    </div>
                  </motion.div>
                )
              })}
            </div>
          </>
        )}
      </div>
      <div className="mt-1.5 grid shrink-0 grid-cols-2 gap-1.5">
        <Link to="/trips" className="flex h-9 items-center justify-center rounded-xl border border-border bg-card text-sm hover:bg-muted">All trips</Link>
        <Link to="/trips" className="flex h-9 items-center justify-center rounded-xl bg-foreground text-sm text-background hover:opacity-90">Manage trips</Link>
      </div>
    </div>
  )
}

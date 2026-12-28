import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, animate, motion, useReducedMotion } from 'motion/react'
import { AlertTriangle, Check, Truck } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { fmt } from './dashboard-utils'
import { useActiveTripsFeed } from '@/hooks/useActiveTripsFeed'
import type { TripResponse } from '@/services/tripService'

/** Trips shown at once, and how long each page stays before the next slides in. */
const PAGE_SIZE = 5
const PAGE_MS = 10_000

type Tone = 'done' | 'route' | 'watch'

/** One plain status per trip. Every trip here has started; failures are counted beside the deliveries. */
function tripStatus(t: TripResponse): { tone: Tone; label: string } {
  if (t.orderCount === 0) return { tone: 'route', label: 'No orders' }
  if (t.openOrderCount > 0) return { tone: 'route', label: 'On route' }
  return { tone: t.failedOrderCount > 0 ? 'watch' : 'done', label: 'Done' }
}

const TONE = {
  done: { icon: Check, ring: 'text-emerald-700 dark:text-emerald-400', bar: 'bg-emerald-600', badge: 'border-emerald-600/25 bg-emerald-50 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300' },
  route: { icon: Truck, ring: 'text-blue-600 dark:text-blue-400', bar: 'bg-blue-600', badge: 'border-blue-600/25 bg-blue-50 text-blue-700 dark:border-blue-400/25 dark:bg-blue-500/15 dark:text-blue-300' },
  watch: { icon: AlertTriangle, ring: 'text-amber-700 dark:text-amber-400', bar: 'bg-amber-600', badge: 'border-amber-600/25 bg-amber-50 text-amber-700 dark:border-amber-400/25 dark:bg-amber-500/15 dark:text-amber-300' },
}

function CountUp({ value }: { value: number }) {
  const reduce = useReducedMotion()
  const from = useRef(0)
  const [shown, setShown] = useState(reduce ? value : 0)
  useEffect(() => {
    if (reduce) { from.current = value; setShown(value); return }
    const c = animate(from.current, value, { duration: 0.5, ease: [0.22, 1, 0.36, 1], onUpdate: n => { from.current = n; setShown(n) } })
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
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
    />
  )
}

export default function DashboardActiveTrips() {
  const { activeTrips, count, loading, error, connected } = useActiveTripsFeed()
  const navigate = useNavigate()
  const reduce = useReducedMotion()
  const [page, setPage] = useState(0)
  const [paused, setPaused] = useState(false)
  const pages = Math.max(1, Math.ceil(activeTrips.length / PAGE_SIZE))
  const current = Math.min(page, pages - 1)

  useEffect(() => {
    if (pages < 2 || paused) return
    const id = window.setTimeout(() => setPage((current + 1) % pages), PAGE_MS)
    return () => window.clearTimeout(id)
  }, [current, pages, paused])

  const visible = activeTrips.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE)

  const orders = activeTrips.reduce((n, t) => n + t.orderCount, 0)
  const delivered = activeTrips.reduce((n, t) => n + t.deliveredOrderCount, 0)
  const failed = activeTrips.reduce((n, t) => n + t.failedOrderCount, 0)
  const pct = orders > 0 ? Math.round((delivered / orders) * 100) : 0

  return (
    <div className="flex h-[400px] flex-col rounded-xl border border-border bg-card" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div className="flex min-h-0 flex-1 flex-col px-4 pt-4">
        <div className="flex shrink-0 items-center justify-between">
          <h3 className="text-sm font-semibold">Active trips</h3>
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className={cn('relative h-1.5 w-1.5 rounded-full', connected ? 'bg-brand-green' : 'bg-muted-foreground/40')}>
              {connected && <span className="absolute inset-0 animate-ping rounded-full bg-brand-green motion-reduce:hidden" />}
            </span>
            {connected ? 'Live' : 'Connecting…'}
          </span>
        </div>

        {loading ? (
          <div className="mt-4 space-y-2"><Skeleton className="h-12 w-full" /><Skeleton className="h-10 w-full" /></div>
        ) : activeTrips.length === 0 ? (
          <div className="flex flex-1 items-center"><div className="w-full"><EmptyState icon={Truck} title={error ? 'Couldn’t load trips' : 'No active trips'} /></div></div>
        ) : (
          <>
            <div className="mt-3 shrink-0 border-b border-border pb-3">
              <div className="grid grid-cols-3 gap-3">
              <div>
                <p className="text-xl font-semibold tabular-nums"><CountUp value={count} /></p>
                <p className="text-xs text-muted-foreground">Trips open</p>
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
              <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted"><Bar pct={pct} className="bg-brand-green" delay={0.2} /></div>
            </div>
            <div className="relative mt-1 h-[220px] shrink-0 overflow-hidden">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={current}
                  initial={reduce ? false : { opacity: 0, x: 40 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduce ? undefined : { opacity: 0, x: -40 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                >
                  {visible.map(trip => {
                    const s = tripStatus(trip)
                    const T = TONE[s.tone]
                    const Icon = T.icon
                    return (
                      <div
                        key={trip.id}
                        role="link"
                        tabIndex={0}
                        onClick={() => navigate(`/trips/${trip.id}`)}
                        onKeyDown={e => { if (e.key === 'Enter') navigate(`/trips/${trip.id}`) }}
                        className="grid h-11 cursor-pointer grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-2 transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                      >
                        <span className={cn('flex h-5 w-5 items-center justify-center rounded-full border-[1.5px] border-current', T.ring)}><Icon className="h-3 w-3" aria-hidden="true" /></span>
                        <div className="min-w-0">
                          <Link to={`/trips/${trip.id}`} onClick={e => e.stopPropagation()} className="block truncate text-sm font-medium hover:underline underline-offset-2">{trip.name}</Link>
                          <p className="flex text-xs text-muted-foreground tabular-nums">
                            <span className="truncate">{trip.driverName ?? 'Unassigned'}</span>
                            <span className="shrink-0 whitespace-pre"> · {trip.deliveredOrderCount} of {trip.orderCount} delivered</span>
                            {trip.failedOrderCount > 0 && <span className="shrink-0 whitespace-pre text-destructive"> · {trip.failedOrderCount} failed</span>}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className={cn('inline-block rounded-lg border px-2 text-xs font-medium', T.badge)}>{s.label}</span>
                          <p className="text-xs text-muted-foreground tabular-nums">LKR {fmt(trip.expectedAmount)}</p>
                        </div>
                      </div>
                    )
                  })}
                </motion.div>
              </AnimatePresence>
            </div>
          </>
        )}
      </div>
      <div className="flex h-11 shrink-0 items-center justify-between border-t border-border px-4">
        <div className="flex items-center gap-1.5" aria-label={`Page ${current + 1} of ${pages}`}>
          {pages > 1 && Array.from({ length: pages }).map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setPage(i)}
              aria-label={`Show trips ${i * PAGE_SIZE + 1} to ${Math.min(activeTrips.length, (i + 1) * PAGE_SIZE)}`}
              aria-current={i === current}
              className={cn('h-1.5 rounded-full transition-all', i === current ? 'w-4 bg-brand-green' : 'w-1.5 bg-border hover:bg-muted-foreground/40')}
            />
          ))}
        </div>
        <Link to="/trips" className="text-xs font-medium text-muted-foreground hover:text-foreground">View all trips</Link>
      </div>
    </div>
  )
}

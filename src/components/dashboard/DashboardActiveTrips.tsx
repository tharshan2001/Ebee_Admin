import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowUpRight, ChevronLeft, ChevronRight, Truck } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { useActiveTripsFeed } from '@/hooks/useActiveTripsFeed'
import type { TripResponse } from '@/services/tripService'
import TripRoad from './trips/TripRoad'
import { PAGE_SIZE, begin, follow, pick, progress, turn } from './trips/follow'

/** How long the scene stays on a trip somebody picked, even when another one moves. */
const HOLD_MS = 30_000
const EASE = [0.22, 1, 0.36, 1] as const

function Trips({ trips, connected }: { trips: TripResponse[]; connected: boolean }) {
  const reduce = useReducedMotion()
  const [state, setState] = useState(() => begin(trips))
  const [picked, setPicked] = useState(0)
  const [held, setHeld] = useState(false)

  if (state.trips !== trips) setState(follow(state, trips, held))

  useEffect(() => {
    if (!picked) return
    const id = window.setTimeout(() => setHeld(false), HOLD_MS)
    return () => window.clearTimeout(id)
  }, [picked])

  const show = (trip: TripResponse) => {
    setState(s => pick(s, trip))
    setHeld(true)
    setPicked(n => n + 1)
  }

  const { page, move } = state
  const shown = state.trips.find(t => t.id === state.shownId)
  const pages = Math.ceil(state.trips.length / PAGE_SIZE)
  const way = move.kind === 'nap' ? 0 : move.way
  const label = shown
    ? `${shown.name}: ${shown.deliveredOrderCount} of ${shown.orderCount} delivered, ${shown.failedOrderCount} failed`
    : 'The truck is parked at the warehouse, asleep'

  return (
    <>
      <div className={cn('relative mx-4 mt-4 shrink-0 overflow-hidden rounded-xl text-neutral-950', shown ? 'h-[209px]' : 'h-[324px]')}>
        <TripRoad move={move} label={label} />
        <div className="absolute inset-x-3.5 top-2.5 flex items-start gap-2.5">
          <motion.div
            key={shown?.id ?? 'none'}
            className="flex min-w-0 flex-1 items-baseline gap-2 whitespace-nowrap"
            initial={reduce || !way ? false : { opacity: 0, x: 24 * way }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4, delay: way ? 0.2 : 0, ease: EASE }}
          >
            <p className="truncate text-sm font-semibold">{shown?.name ?? 'No active trips'}</p>
            <p className="truncate text-xs text-neutral-600">{shown ? shown.driverName ?? 'Unassigned' : 'The truck is having a nap'}</p>
          </motion.div>
          {!connected && (
            // Late, so the first second of every page load doesn't look like a problem
            <motion.span role="status" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2, duration: 0.2 }} className="text-xs font-medium leading-7 text-amber-700">
              Connecting…
            </motion.span>
          )}
          {shown?.driverId && (
            <Link
              to={`/tracking?driver=${shown.driverId}`}
              title="Track on map"
              aria-label={`Track ${shown.name} on the map`}
              className="grid size-7 shrink-0 place-items-center rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100"
            >
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>

      {shown && (
        <div className="min-h-0 flex-1 overflow-hidden px-2 pt-2">
          <motion.ul key={page} initial={reduce || !state.turned ? false : { opacity: 0, x: 32 * state.turned }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.26, ease: EASE }}>
            {state.trips.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map(trip => {
              const selected = trip.id === shown.id
              return (
                <li key={trip.id} className={cn('flex h-10 items-center rounded-lg border pr-[7px] hover:bg-muted', selected ? 'border-border bg-muted' : 'border-transparent')}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => show(trip)}
                    className="flex h-full min-w-0 flex-1 items-center justify-between gap-4 rounded-lg px-[7px] text-left text-sm"
                  >
                    <span className="truncate font-medium">{trip.name}</span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      {trip.failedOrderCount > 0 && <><span className="font-medium text-destructive">{trip.failedOrderCount} failed</span> · </>}
                      {progress(trip)}
                    </span>
                  </button>
                  <Link to={`/trips/${trip.id}`} title="Open trip" aria-label={`Open trip ${trip.name}`} className="grid size-7 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-border hover:text-foreground">
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </Link>
                </li>
              )
            })}
          </motion.ul>
        </div>
      )}

      <Footer>
        {pages > 1 && ([[-1, 'Previous trips', ChevronLeft, page === 0], [1, 'Next trips', ChevronRight, page === pages - 1]] as const).map(([by, name, Icon, end]) => (
          <button
            key={by}
            type="button"
            aria-label={name}
            // Not `disabled`, which would drop the keyboard focus on the last page
            aria-disabled={end}
            onClick={() => setState(s => turn(s, by))}
            className={cn('grid size-7 place-items-center rounded-lg', end ? 'cursor-default text-muted-foreground/50' : 'hover:bg-muted')}
          >
            <Icon className="size-4" aria-hidden="true" />
          </button>
        ))}
      </Footer>
    </>
  )
}

function Footer({ children }: { children?: React.ReactNode }) {
  return (
    <div className="mt-auto flex h-[42px] shrink-0 items-center justify-between border-t border-border px-4">
      <div className="-ml-1.5 flex gap-0.5">{children}</div>
      <Link to="/trips" className="text-xs font-medium text-muted-foreground hover:text-foreground">View all trips</Link>
    </div>
  )
}

export default function DashboardActiveTrips() {
  const { activeTrips, loading, error, connected } = useActiveTripsFeed()
  return (
    <section aria-label="Active trips" className="flex h-[400px] flex-col overflow-hidden rounded-xl border border-border bg-card">
      {loading ? (
        <>
          <div className="space-y-2.5 px-4 pt-4"><Skeleton className="h-[209px] w-full" /><Skeleton className="h-9 w-full" /><Skeleton className="h-9 w-full" /></div>
          <Footer />
        </>
      ) : error && activeTrips.length === 0 ? (
        <>
          <div className="flex flex-1 items-center"><div className="w-full"><EmptyState icon={Truck} title="Couldn’t load trips" /></div></div>
          <Footer />
        </>
      ) : <Trips trips={activeTrips} connected={connected} />}
    </section>
  )
}

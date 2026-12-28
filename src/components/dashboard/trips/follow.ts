import type { TripResponse } from '@/services/tripService'

export const PAGE_SIZE = 3

/** How the driver left a stop. */
export type Stop = 'ok' | 'bad'

/** What the scene has to do. It acts once on each new object, and leaves the picture alone while it stays the same. */
export type Move =
  | { kind: 'nap' }
  | {
      /** `load`: the first trips after opening the app. `start`: a new trip. `stop`: one more stop done. `still`: just show it. */
      kind: 'load' | 'start' | 'stop' | 'still'
      tripId: string
      stops: Stop[]
      /** Every stop on the road, finished or not. */
      total: number
      finished: boolean
      /** Where the road slides in from when the trip changes: 1 from the right, -1 from the left. */
      way: -1 | 0 | 1
    }

export interface Following {
  trips: TripResponse[]
  shownId: string | null
  page: number
  /** Which way the list last turned. */
  turned: -1 | 0 | 1
  stops: Record<string, Stop[]>
  move: Move
}

const isFinished = (t: TripResponse) => t.openOrderCount === 0 && t.orderCount > 0
// A cancelled order stays on its trip but is not a stop.
const stopCount = (t: TripResponse) => t.deliveredOrderCount + t.failedOrderCount + t.openOrderCount

/** The feed only counts, so when stops were missed the failures are placed in the middle of the road. */
function guess(delivered: number, failed: number): Stop[] {
  const before = Math.ceil(delivered / 2)
  return [...Array<Stop>(before).fill('ok'), ...Array<Stop>(failed).fill('bad'), ...Array<Stop>(delivered - before).fill('ok')]
}

function stopsOf(t: TripResponse, known: Stop[] | undefined): Stop[] {
  if (!known) return guess(t.deliveredOrderCount, t.failedOrderCount)
  const failed = known.filter(s => s === 'bad').length
  const moreOk = t.deliveredOrderCount - (known.length - failed)
  const moreBad = t.failedOrderCount - failed
  if (!moreOk && !moreBad) return known
  // A failed order went out again, or an order left the trip
  if (moreOk < 0 || moreBad < 0) return guess(t.deliveredOrderCount, t.failedOrderCount)
  return [...known, ...Array<Stop>(moreOk).fill('ok'), ...Array<Stop>(moreBad).fill('bad')]
}

const pageOf = (trips: TripResponse[], id: string) => Math.floor(trips.findIndex(t => t.id === id) / PAGE_SIZE)

function present(t: TripResponse, stops: Stop[], kind: 'load' | 'start' | 'stop' | 'still', way: -1 | 0 | 1): Move {
  return { kind, tripId: t.id, stops, total: stopCount(t), finished: isFinished(t), way }
}

export function begin(trips: TripResponse[]): Following {
  const stops = Object.fromEntries(trips.map(t => [t.id, stopsOf(t, undefined)]))
  const first = trips[0]
  return {
    trips, stops, page: 0, turned: 0, shownId: first?.id ?? null,
    move: first ? present(first, stops[first.id], 'load', 0) : { kind: 'nap' },
  }
}

/** The next state once the feed sends new trips. `held` keeps the scene on the trip somebody just picked. */
export function follow(was: Following, trips: TripResponse[], held: boolean): Following {
  const stops = Object.fromEntries(trips.map(t => [t.id, stopsOf(t, was.stops[t.id])]))
  if (!trips.length) {
    return { trips, stops, page: 0, turned: 0, shownId: null, move: was.move.kind === 'nap' ? was.move : { kind: 'nap' } }
  }
  const isNew = (t: TripResponse) => !was.stops[t.id]
  const moved = trips.filter(t => isNew(t) || stops[t.id].length > was.stops[t.id].length)
  const current = trips.find(t => t.id === was.shownId)
  const shown = current && (held || moved.includes(current)) ? current : moved[0] ?? current ?? trips[0]

  const now = stops[shown.id]
  const before = was.stops[shown.id]
  const changed = shown.id !== was.shownId
  const from = was.trips.findIndex(t => t.id === was.shownId)
  const way = !changed || from < 0 ? 0 : was.trips.findIndex(t => t.id === shown.id) >= from || isNew(shown) ? 1 : -1
  const same = !changed && was.move.kind !== 'nap' && now === before
    && was.move.total === stopCount(shown) && was.move.finished === isFinished(shown)
  const kind = isNew(shown) && !now.length ? 'start' : before && now.length === before.length + 1 ? 'stop' : 'still'

  const page = changed ? pageOf(trips, shown.id) : Math.min(was.page, Math.ceil(trips.length / PAGE_SIZE) - 1)
  return {
    trips, stops, page, shownId: shown.id,
    turned: page === was.page ? was.turned : page > was.page ? 1 : -1,
    move: same ? was.move : present(shown, now, kind, way),
  }
}

export function pick(was: Following, trip: TripResponse): Following {
  if (trip.id === was.shownId) return was
  const index = (id: string | null) => was.trips.findIndex(t => t.id === id)
  return { ...was, shownId: trip.id, move: present(trip, was.stops[trip.id], 'still', index(trip.id) > index(was.shownId) ? 1 : -1) }
}

export function turn(was: Following, by: -1 | 1): Following {
  const page = was.page + by
  return page < 0 || page * PAGE_SIZE >= was.trips.length ? was : { ...was, page, turned: by }
}

/** What is left on the trip, in words. Its failures are said separately. */
export function progress(t: TripResponse) {
  if (t.orderCount === 0) return 'No orders'
  if (t.openOrderCount > 0) return `${t.openOrderCount} left`
  return t.deliveredOrderCount === t.orderCount ? 'All delivered' : 'Finished'
}

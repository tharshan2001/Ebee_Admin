import { useCallback, useEffect, useState } from 'react'
import { useStompFeed } from './useStompFeed'
import { tripService, type TripResponse } from '@/services/tripService'

export interface ActiveTripsSnapshot {
  activeTrips: TripResponse[]
  activeTripsCount: number
}

const parseSnapshot = (body: string): ActiveTripsSnapshot => JSON.parse(body) as ActiveTripsSnapshot

export function useActiveTripsFeed() {
  const [activeTrips, setActiveTrips] = useState<TripResponse[]>([])
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    let cancelled = false
    tripService.getTrips({ status: 'IN_PROGRESS' })
      .then((trips) => {
        if (cancelled) return
        setActiveTrips(trips)
        setCount(trips.length)
      })
      .catch(() => {
        if (!cancelled) setError(true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const onMessage = useCallback((snapshot: ActiveTripsSnapshot) => {
    setActiveTrips(snapshot.activeTrips ?? [])
    setCount(snapshot.activeTripsCount ?? 0)
    setError(false)
  }, [])

  useStompFeed('/topic/active-trips', parseSnapshot, onMessage)

  return { activeTrips, count, loading, error }
}

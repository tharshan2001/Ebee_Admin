import { useCallback, useEffect, useRef, useState } from 'react'
import { useStompFeed } from './useStompFeed'
import { onConnectionChange } from '@/lib/websocket/stompClient'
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

  const [connected, setConnected] = useState(false)
  // Goes up with every load and message, so a slow load never replaces something newer.
  const latest = useRef(0)

  const load = useCallback(() => {
    const mine = ++latest.current
    tripService.getTrips({ status: 'IN_PROGRESS' })
      .then((trips) => {
        if (mine !== latest.current) return
        setActiveTrips(trips)
        setCount(trips.length)
        setError(false)
      })
      .catch(() => {
        if (mine === latest.current) setError(true)
      })
      .finally(() => {
        if (mine === latest.current) setLoading(false)
      })
  }, [])

  useEffect(() => {
    const newest = latest
    load()
    return () => {
      newest.current++
    }
  }, [load])

  // Changes made while the connection was down are never sent again, so load when it comes up.
  useEffect(() => {
    let watching = false
    const unwatch = onConnectionChange((isConnected) => {
      setConnected(isConnected)
      if (watching && isConnected) load()
    })
    watching = true
    return unwatch
  }, [load])

  const onMessage = useCallback((snapshot: ActiveTripsSnapshot) => {
    latest.current++
    setActiveTrips(snapshot.activeTrips ?? [])
    setCount(snapshot.activeTripsCount ?? 0)
    setError(false)
    setLoading(false)
  }, [])

  useStompFeed('/topic/active-trips', parseSnapshot, onMessage)

  return { activeTrips, count, loading, error, connected }
}

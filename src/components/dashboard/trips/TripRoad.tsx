import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import truckSide from '@/assets/orders/truck-side.webp'
import warehouse from '@/assets/trips/warehouse.webp'
import type { Move } from './follow'
import { createRoad } from './road'
import './road.css'

const PICTURES = { '--truck': `url(${truckSide})`, '--depot': `url(${warehouse})` } as CSSProperties

/** The truck on its road. It moves once for each new `move`. */
export default function TripRoad({ move, label }: { move: Move; label: string }) {
  const host = useRef<HTMLDivElement>(null)
  const road = useRef<ReturnType<typeof createRoad> | null>(null)

  useLayoutEffect(() => {
    const element = host.current!
    const created = createRoad(element)
    road.current = created
    let width = element.clientWidth
    const resized = new ResizeObserver(() => {
      if (element.clientWidth === width) return
      width = element.clientWidth
      created.resized()
    })
    resized.observe(element)
    return () => {
      resized.disconnect()
      created.stop()
    }
  }, [])

  useLayoutEffect(() => { road.current?.play(move) }, [move])

  return <div ref={host} role="img" aria-label={label} data-testid="trip-road" className="trip-road" style={PICTURES} />
}

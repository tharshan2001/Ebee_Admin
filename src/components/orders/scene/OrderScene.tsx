import { useEffect, useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Check, MapPin, Route, TriangleAlert } from 'lucide-react'
import truckSide from '@/assets/orders/truck-side.webp'
import { buttonVariants } from '@/components/ui/button'
import { ImageWithFallback } from '@/components/ui/image-with-fallback'
import { cn } from '@/lib/utils'
import type { OrderItemResponse } from '@/services/orderService'
import { photoKey } from '../orderItem'
import type { Moment } from './moments'
import { createStage } from './stage'
import './scene.css'

const MAX_CARDS = 3
/** The hubcaps on the truck's picture, in the scene's pixels. */
const WHEELS = [[65.76, 113.48], [184.52, 114.32]]
const HUB = 11.5

const SAYS: Record<Moment, string> = {
  new: 'The ordered items, not checked yet',
  confirmed: 'The items are checked',
  packing: 'The items are packed in a carton',
  waiting: 'The carton is waiting for a truck',
  driving: 'The truck is on its way to the customer',
  failed: 'The truck is at the customer, and could not deliver',
  delivered: 'The carton is with the customer',
}

interface Props {
  moment: Moment
  items: OrderItemResponse[]
  /** Picture addresses, by `photoKey`. */
  photos: Record<string, string>
  town: string
  /** Under the town: the street, or what happened there. */
  detail?: string | null
  /** The live map, while the truck is on the road. */
  trackTo?: string
}

/** Where the goods are now. It moves only when the order moves on, so opening an order never plays anything. */
export default function OrderScene({ moment, items, photos, town, detail, trackTo }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<ReturnType<typeof createStage> | null>(null)
  const shown = useRef(moment)

  const cards = items.length > MAX_CARDS ? items.slice(0, MAX_CARDS - 1) : items
  const more = items.length - cards.length
  const cardCount = cards.length + (more ? 1 : 0)

  // Before the first paint, so the elements never flash at their starting corner
  useLayoutEffect(() => {
    const element = root.current!
    const created = createStage(element)
    stage.current = created
    created.show(shown.current)
    let width = element.clientWidth
    const resized = new ResizeObserver(() => {
      if (element.clientWidth === width) return
      width = element.clientWidth
      created.show(shown.current)
    })
    resized.observe(element)
    return () => {
      resized.disconnect()
      created.stop()
    }
  }, [cardCount])

  useEffect(() => {
    const from = shown.current
    if (from === moment) return
    shown.current = moment
    void stage.current?.play(from, moment)
  }, [moment])

  return (
    <div className="order-scene text-sm" data-moment={moment} data-testid="order-scene" data-print-hide>
      <div ref={root} role="img" aria-label={SAYS[moment]} className="absolute inset-0">
        <div className="far" data-part="far" />
        <div className="near" data-part="near" />
        <div className="ground" />
        <div className="world" data-part="world">
          <div className="lane" data-part="lane" />
          <div className="slip" data-part="slip">
            <i /><i /><i /><i /><i />
            <span className="check" data-part="check"><Check size={20} strokeWidth={3.5} /></span>
          </div>
          {cards.map(item => (
            <div key={item.id} className="card" data-part="card">
              <ImageWithFallback key={photos[photoKey(item)]} src={photos[photoKey(item)]} alt="" fallbackClassName="size-10 text-muted-foreground" />
              {item.quantity !== 1 && <b className="count">×{item.quantity}</b>}
              <span className="check" data-part="check"><Check size={14} strokeWidth={3.5} /></span>
            </div>
          ))}
          {more > 0 && (
            <div className="card" data-part="card">
              <span className="text-xl font-semibold">+{more}</span>
              <span className="check" data-part="check"><Check size={14} strokeWidth={3.5} /></span>
            </div>
          )}
          <div className="shade" data-part="shade" />
          <div className="carton" data-part="carton">
            <i className="flap" data-part="flap-left" /><i className="flap" data-part="flap-right" />
            <div className="face"><span>Ebee.lk</span><i /></div>
            <i className="tape" data-part="tape" />
          </div>
          <div className="truck" data-part="truck">
            <img src={truckSide} alt="" />
            {WHEELS.map(([x, y]) => (
              <i key={x} className="wheel" data-part="wheel" style={{
                left: x - HUB, top: y - HUB, backgroundImage: `url(${truckSide})`, backgroundPosition: `${HUB - x}px ${HUB - y}px`,
              }} />
            ))}
            <span className="warning"><TriangleAlert size={16} /></span>
          </div>
        </div>
        <div className="address" data-part="address">
          <MapPin size={20} className={moment === 'failed' ? 'text-destructive' : 'text-emerald-700'} />
          <div>
            <p className="font-semibold">{town}</p>
            {detail && <p className="max-w-60 truncate text-xs text-muted-foreground">{detail}</p>}
          </div>
        </div>
      </div>
      {trackTo && (
        <Link to={trackTo} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'absolute left-3 top-3')}><Route /> Track live</Link>
      )}
    </div>
  )
}

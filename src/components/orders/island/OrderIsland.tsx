import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { RollingCount } from '@/components/ui/rolling-count'
import type { createIsland } from './island'
import { byDistrict, isOpen, LOOK, LOOKS, type OpenOrders } from './orders'
import './island.css'

interface Props {
  /** Null until they are loaded. */
  open: OpenOrders | null
  failed: boolean
  /** The status the list is filtered by, or nothing. */
  picked: string
  onPick: (status: string) => void
}

/** The North and East in honeycomb: every open order is a cell in its district that grows with each step. */
export default function OrderIsland({ open, failed, picked, onPick }: Props) {
  const navigate = useNavigate()
  const root = useRef<HTMLElement>(null)
  const go = useRef(navigate)
  const [island, setIsland] = useState<ReturnType<typeof createIsland> | null>(null)

  useEffect(() => { go.current = navigate })

  // The 3D part is large, so the page and its counts don't wait for it, nor need it.
  useEffect(() => {
    let gone = false
    let made: ReturnType<typeof createIsland> | undefined
    import('./island').then(m => {
      if (gone) return
      made = m.createIsland(root.current!, id => go.current(`/orders/${id}`))
      setIsland(made)
    }).catch(error => console.warn('The island could not be drawn:', error))
    return () => { gone = true; made?.stop() }
  }, [])

  useEffect(() => { if (open) island?.play(open.orders, picked) }, [island, open, picked])

  const count = (status: string) => status === 'DELIVERED' ? open!.delivered : open!.orders.filter(o => o.status === status).length
  const nowhere = open?.orders.filter(o => isOpen(o.status) && !o.district).length ?? 0

  return (
    <section ref={root} aria-label="Open orders by district" data-testid="order-island" className="island">
      <canvas aria-hidden="true" />
      <div aria-hidden="true" data-part="names" />
      {open ? (
        <>
          <div role="group" aria-label="Filter orders by status" className="counts">
            {LOOKS.map(status => (
              <button key={status} type="button" aria-pressed={picked === status} onClick={() => onPick(picked === status ? '' : status)}>
                <span><i style={{ '--tint': LOOK[status].tint, height: Math.round(4 + LOOK[status].tall * 0.6) } as CSSProperties} />{LOOK[status].label}</span>
                {' '}<strong><RollingCount value={count(status).toLocaleString('en-US')} /></strong>
              </button>
            ))}
          </div>
          <p className="sr-only">{byDistrict(open.orders, picked).map(([district, n]) => `${district} ${n}`).join(', ')}</p>
          {nowhere > 0 && <p className="absolute bottom-2 right-4 rounded-md bg-white/90 px-2 text-xs text-neutral-700">{nowhere} without a district</p>}
        </>
      ) : failed && <p className="absolute inset-0 grid place-content-center text-sm font-medium">Couldn’t load the open orders</p>}
      <p role="status" data-part="says" className="absolute bottom-2.5 left-4.5 text-xs font-medium text-neutral-800" />
    </section>
  )
}

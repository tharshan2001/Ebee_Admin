import { useLayoutEffect, useRef } from 'react'
import { DownloadIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { OrderResponse } from '@/services/orderService'
import { formatDate, formatLkr } from './format'
import { itemName } from './orderItem'

const MAX_LINES = 6
/** A torn lower edge. */
const TORN = `polygon(0 0,100% 0,100% calc(100% - 6px),${Array.from({ length: 41 }, (_, i) => `${100 - i * 2.5}% ${i % 2 ? 'calc(100% - 6px)' : '100%'}`).join(',')},0 calc(100% - 6px))`

const Line = ({ label, value }: { label: string; value: string }) => (
  <p className="flex justify-between gap-3"><span className="min-w-0 truncate">{label}</span><span className="shrink-0">{value}</span></p>
)

/** A fully paid order's receipt. `print` feeds it out once, for the payment that settled the bill. */
export default function PaidReceipt({ order, paid, discount, print, onDownload }: {
  order: OrderResponse; paid: number; discount: number; print: boolean; onDownload: () => void
}) {
  const feed = useRef<HTMLDivElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  const returned = order.items.reduce((sum, i) => sum + i.unitPrice * (i.returnedQuantity ?? 0), 0)
  const lines = order.items.length > MAX_LINES ? order.items.slice(0, MAX_LINES - 1) : order.items
  const rest = order.items.slice(lines.length)

  useLayoutEffect(() => {
    if (!print || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const height = feed.current!.offsetHeight
    const timing = { duration: 1500, easing: 'steps(16,end)' }
    const running = [
      feed.current!.animate([{ height: '10px' }, { height: `${height}px` }], timing),
      paper.current!.animate([{ transform: `translateY(-${height - 10}px)` }, { transform: 'none' }], timing),
    ]
    feed.current!.parentElement!.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    return () => running.forEach(animation => animation.cancel())
  }, [print])

  return (
    <div className="px-5 py-4" data-testid="paid-receipt">
      <div className="relative z-10 -mx-1 h-2 rounded-full bg-foreground" />
      <div ref={feed} className="-mt-1 overflow-hidden px-2.5 pb-2.5">
        <div ref={paper} className="drop-shadow-md">
          <div className="space-y-1 bg-card px-4 pb-5 pt-4 text-xs tabular-nums" style={{ clipPath: TORN }}>
            <p className="flex justify-between text-sm font-semibold"><span>Ebee.lk</span><span>Receipt</span></p>
            <p className="flex justify-between text-muted-foreground"><span>{order.orderNumber}</span><span>{formatDate(order.paidAt ?? order.createdAt)}</span></p>
            <hr className="my-2 border-dashed border-border" />
            {lines.map(i => <Line key={i.id} label={`${i.quantity} × ${itemName(i)}`} value={formatLkr(i.subtotal)} />)}
            {rest.length > 0 && <Line label={`${rest.length} more items`} value={formatLkr(rest.reduce((sum, i) => sum + i.subtotal, 0))} />}
            <hr className="my-2 border-dashed border-border" />
            {returned > 0 && <Line label="Returned" value={`− ${formatLkr(returned)}`} />}
            {discount > 0 && <Line label="Discount" value={`− ${formatLkr(discount)}`} />}
            <p className="flex justify-between text-sm font-semibold"><span>Paid</span><span>{formatLkr(paid)}</span></p>
          </div>
        </div>
      </div>
      <Button variant="outline" className="h-10 w-full" onClick={onDownload}><DownloadIcon /> Download receipt</Button>
    </div>
  )
}

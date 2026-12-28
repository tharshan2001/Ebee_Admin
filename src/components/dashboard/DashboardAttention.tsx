import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatDistanceToNow } from 'date-fns'
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react'
import { ChevronLeft, ChevronRight, CircleAlert, CircleCheck } from 'lucide-react'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Button, buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { DeliveryActionDialog } from '@/components/delivery/DeliveryActionDialog'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import type { DeliveryResponse } from '@/services/deliveryService'
import { orderService, type OrderResponse } from '@/services/orderService'
import { KINDS, begin, follow, goTo, type Deck, type Kind, type Problem } from './attention/deck'
import { useAttention } from './attention/useAttention'
import { fmt } from './dashboard-utils'

const NAMES: Record<Kind, { one: string; many: string; dot: string }> = {
  failed: { one: 'Failed delivery', many: 'Failed', dot: 'bg-red-500' },
  orders: { one: 'Order to confirm', many: 'To confirm', dot: 'bg-blue-500' },
  stock: { one: 'Low stock', many: 'Low stock', dot: 'bg-amber-500' },
}
const EASE = [0.22, 1, 0.36, 1] as const

/** What each card says: the fact that matters, whose it is, then the details. */
function words(p: Problem) {
  if (p.kind === 'failed') {
    const d = p.delivery
    return { fact: d.deliveryFailureReason || 'No reason given', who: d.customerName ?? d.orderNumber, more: [d.customerPhone, d.district, d.driverName], to: `/delivery?mode=view&deliveryId=${d.orderId}` }
  }
  if (p.kind === 'orders') {
    const o = p.order
    return { fact: `LKR ${fmt(o.totalAmount)}`, who: o.customerName ?? o.orderNumber, more: [o.customerPhone], to: `/orders/${o.id}` }
  }
  const i = p.item
  return { fact: i.currentStock > 0 ? `${i.currentStock} left` : 'Out of stock', who: i.productName, more: [`Reorder at ${i.reorderLevel}`], to: `/products/${i.productId}` }
}

function DeckCard({ problem, depth, left, back, onFix }: {
  problem: Problem
  depth: number
  left: Deck['left']
  back: boolean
  onFix: () => void
}) {
  const reduce = useReducedMotion()
  const top = useIsPresent() && depth === 0
  const { fact, who, more, to } = words(problem)
  const level = problem.kind === 'stock' && problem.item.reorderLevel > 0
    ? Math.min(100, Math.max(0, problem.item.currentStock / problem.item.reorderLevel * 100))
    : null

  return (
    <motion.article
      data-top={top || undefined}
      inert={!top}
      className="absolute inset-x-0 top-0 bottom-[22px] flex origin-bottom flex-col rounded-xl border border-border bg-card px-5 pt-[18px] pb-4 shadow-[0_6px_16px_-8px_rgb(0_0_0/0.12)]"
      variants={{
        enter: back && depth === 0 ? { x: '-112%', rotate: -4, scale: 1, y: 0, opacity: 1, zIndex: 4 } : { x: 0, y: 24, scale: 0.9, opacity: 0, zIndex: 0 },
        rest: { x: 0, rotate: 0, y: depth * 10, scale: 1 - depth * 0.045, opacity: 1, zIndex: 3 - depth },
        leave: (gone: Deck['left']) => gone?.id === problem.id
          ? { x: `${gone.way * 112}%`, rotate: gone.way * 4, opacity: 1, zIndex: 4, transition: { duration: reduce ? 0 : 0.34, ease: [0.45, 0, 0.75, 0.6], zIndex: { duration: 0 } } }
          : { opacity: 0, transition: { duration: reduce ? 0 : 0.15 } },
      }}
      custom={left}
      initial={reduce ? false : 'enter'}
      animate="rest"
      exit="leave"
      transition={{ duration: reduce ? 0 : 0.32, ease: EASE, zIndex: { duration: 0 } }}
    >
      {/* The cards underneath are only edges: their words appear when they reach the top. */}
      <div className={cn('flex min-h-0 flex-1 flex-col', depth > 0 && 'invisible')}>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className={cn('size-2 shrink-0 rounded-full', NAMES[problem.kind].dot)} aria-hidden="true" />
          {NAMES[problem.kind].one}
          {problem.kind === 'orders' && <span className="ml-auto">{formatDistanceToNow(new Date(problem.order.createdAt), { addSuffix: true })}</span>}
        </div>
        <p className="mt-3.5 line-clamp-2 text-2xl leading-[30px] font-semibold tracking-tight break-words tabular-nums" title={fact}>{fact}</p>
        <p className="mt-0.5 truncate text-sm">{who}</p>
        <p className="mt-0.5 truncate text-sm text-muted-foreground tabular-nums">{more.filter(Boolean).join(' · ')}</p>
        {level !== null && (
          <div className="mt-3.5 h-1.5 shrink-0 overflow-hidden rounded-full bg-border" aria-hidden="true">
            <div className="h-full rounded-full bg-amber-500" style={{ width: `${level}%` }} />
          </div>
        )}
        <div className="mt-auto flex gap-2 pt-3">
          {problem.kind === 'stock' ? (
            <Link to={to} className={cn(buttonVariants(), 'h-9 px-4')}>Open product</Link>
          ) : (
            <>
              <Button className="h-9 px-4" onClick={onFix}>{problem.kind === 'failed' ? 'Retry delivery' : 'Confirm order'}</Button>
              <Link to={to} className={cn(buttonVariants({ variant: 'outline' }), 'h-9 px-4')}>Open</Link>
            </>
          )}
        </div>
      </div>
    </motion.article>
  )
}

function ConfirmOrder({ order, onClose, onDone }: { order: OrderResponse; onClose: () => void; onDone: () => void }) {
  const [saving, setSaving] = useState(false)
  const confirm = async () => {
    setSaving(true)
    try {
      await orderService.updateOrderStatus(order.id, 'CONFIRMED')
      toast.success(`${order.orderNumber} confirmed`)
      onDone()
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } }).response?.data?.message
      toast.error(message || 'Couldn’t confirm the order')
      setSaving(false)
    }
  }
  return (
    <AlertDialog open onOpenChange={open => { if (!open && !saving) onClose() }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Confirm {order.orderNumber}?</AlertDialogTitle>
          <AlertDialogDescription>{order.customerName ? `${order.customerName}, ` : ''}LKR {fmt(order.totalAmount)}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={confirm} mark={saving && 'busy'}>Confirm</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** What needs the office now, one problem at a time with the button that fixes it. */
export default function DashboardAttention() {
  const { problems, groups, loading, reload } = useAttention()
  const [deck, setDeck] = useState(() => begin(problems))
  const [retrying, setRetrying] = useState<DeliveryResponse | null>(null)
  const [confirming, setConfirming] = useState<OrderResponse | null>(null)
  const cards = useRef<HTMLDivElement>(null)

  if (deck.problems !== problems) setDeck(follow(deck, problems))

  const top = deck.problems[deck.at]
  const lost = KINDS.filter(kind => !groups[kind])
  const broken = lost.length === KINDS.length
  const clear = !lost.length && !deck.problems.length

  // When the card holding the keyboard focus leaves, the next one takes the focus.
  useLayoutEffect(() => {
    const focused = document.activeElement
    if (focused && cards.current?.contains(focused) && !focused.closest('[data-top]')) {
      cards.current.querySelector<HTMLElement>('[data-top] :is(button, a)')?.focus()
    }
  }, [top?.id])

  const step = (by: number) => setDeck(d => goTo(d, d.at + by))
  const fix = (problem: Problem) => {
    if (problem.kind === 'failed') setRetrying(problem.delivery)
    if (problem.kind === 'orders') setConfirming(problem.order)
  }

  return (
    <>
      <section
        aria-labelledby="needs-attention-title"
        data-testid="needs-attention"
        className="flex h-[400px] flex-col overflow-hidden rounded-xl border border-border bg-card"
        onKeyDown={e => {
          const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
          if (by) { e.preventDefault(); step(by) }
        }}
      >
        <div className="flex h-12 shrink-0 items-center pr-2.5 pl-4">
          <h2 id="needs-attention-title" className="type-section flex-1">Needs attention</h2>
          {top && ([[-1, 'Previous problem', ChevronLeft, deck.at === 0], [1, 'Next problem', ChevronRight, deck.at === deck.problems.length - 1]] as const).map(([by, name, Icon, end]) => (
            <button
              key={by}
              type="button"
              aria-label={name}
              // Not `disabled`, which would drop the keyboard focus on the last card
              aria-disabled={end}
              onClick={() => step(by)}
              className={cn('grid size-7 place-items-center rounded-lg', end ? 'cursor-default text-muted-foreground/50' : 'hover:bg-muted')}
            >
              <Icon className="size-4" aria-hidden="true" />
            </button>
          ))}
        </div>

        {loading ? (
          <Skeleton className="mx-4 mb-4 flex-1 rounded-xl" />
        ) : broken ? (
          <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-2 pb-12 text-sm font-medium">
            <CircleAlert className="size-7 text-muted-foreground" aria-hidden="true" />
            Couldn’t load this
            <Button size="sm" variant="outline" onClick={reload}>Try again</Button>
          </div>
        ) : (
          <>
            <div ref={cards} className="relative isolate mx-4 min-h-0 flex-1">
              {!top && (
                <div role="status" className={cn('absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm font-medium', clear && 'pb-12')}>
                  {clear && <CircleCheck className="size-7 text-emerald-600" aria-hidden="true" />}
                  {clear ? 'All clear' : 'Nothing else waiting'}
                </div>
              )}
              <AnimatePresence initial={false} custom={deck.left}>
                {deck.problems.slice(deck.at, deck.at + 3).map((problem, depth) => (
                  <DeckCard key={problem.id} problem={problem} depth={depth} left={deck.left} back={deck.back} onFix={() => fix(problem)} />
                ))}
              </AnimatePresence>
            </div>
            {!clear && (
              <div className="mt-3 grid h-[58px] shrink-0 grid-cols-3 divide-x divide-border border-t border-border">
                {KINDS.map(kind => {
                  const group = groups[kind]
                  const here = top?.kind === kind
                  const off = !!group && !group.problems.length
                  return (
                    <button
                      key={kind}
                      type="button"
                      aria-current={here || undefined}
                      aria-disabled={off}
                      onClick={() => {
                        if (!group) void reload()
                        else if (!here) setDeck(d => goTo(d, d.problems.findIndex(p => p.kind === kind)))
                      }}
                      className={cn(
                        'relative flex items-center justify-center gap-[7px] text-[13px] whitespace-nowrap text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                        off ? 'cursor-default' : 'hover:bg-muted',
                        here && 'font-medium text-foreground before:absolute before:inset-x-0 before:-top-px before:h-0.5 before:bg-foreground',
                      )}
                    >
                      <span className={cn('size-2 rounded-full', off ? 'bg-muted-foreground/40' : NAMES[kind].dot)} aria-hidden="true" />
                      {NAMES[kind].many}{' '}
                      {group
                        ? <span className={cn('text-base tabular-nums', !off && 'font-semibold text-foreground')}>{group.total}</span>
                        : <span className="text-xs">Couldn’t load. Try again</span>}
                    </button>
                  )
                })}
              </div>
            )}
          </>
        )}
      </section>

      {/* Outside the section, so arrow keys inside a dialog don't turn the cards. */}
      {retrying && (
        <DeliveryActionDialog
          action={{ delivery: retrying, to: 'PENDING' }}
          onClose={() => setRetrying(null)}
          onDone={() => { setRetrying(null); void reload() }}
        />
      )}
      {confirming && (
        <ConfirmOrder
          order={confirming}
          onClose={() => setConfirming(null)}
          onDone={() => { setConfirming(null); void reload() }}
        />
      )}
    </>
  )
}

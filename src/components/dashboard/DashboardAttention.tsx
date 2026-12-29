import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react'
import { ArrowUpRight, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Pause, Play, RotateCw } from 'lucide-react'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Button, buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { DeliveryActionDialog } from '@/components/delivery/DeliveryActionDialog'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import type { DeliveryResponse } from '@/services/deliveryService'
import { orderService, type OrderResponse } from '@/services/orderService'
import { KINDS, begin, follow, step, type Kind, type Problem } from './attention/deck'
import { useAttention } from './attention/useAttention'
import { ago, cents, count, lkr } from './format'
import './attention/attention.css'

const NAMES: Record<Kind, { one: string; lost: string; dot: string }> = {
  failed: { one: 'Failed delivery', lost: 'Failed deliveries', dot: 'bg-destructive' },
  orders: { one: 'Order to confirm', lost: 'New orders', dot: 'bg-blue-500' },
  driver: { one: 'Needs a driver', lost: 'Orders without a driver', dot: 'bg-violet-500' },
  stock: { one: 'Low stock', lost: 'Low stock', dot: 'bg-amber-500' },
}
const EASE = [0.22, 1, 0.36, 1] as const
const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(' · ')

/** What a card says: the fact that matters, whose it is, and the order it is about. */
function words(p: Problem): { fact: string; who: string; order?: { number: string; to: string } } {
  if (p.kind === 'failed') {
    const d = p.delivery
    return { fact: d.deliveryFailureReason || 'No reason given', who: join(d.customerName ?? d.orderNumber, d.district), order: { number: d.orderNumber, to: `/orders/${d.orderId}` } }
  }
  if (p.kind === 'stock') {
    const i = p.item
    return { fact: i.currentStock > 0 ? `${count(i.currentStock)} left` : 'Out of stock', who: join(i.productName, i.locationName) }
  }
  const o = p.order
  const order = { number: o.orderNumber, to: `/orders/${o.id}` }
  const name = o.customerName ?? o.orderNumber
  return p.kind === 'orders' ? { fact: lkr(o.totalAmount), who: join(name, o.district), order } : { fact: o.district || 'No district', who: name, order }
}

/** The words and the button follow the card in, one after another. */
const settle = (delay: number) => ({
  enter: (way: number) => ({ x: way * 36, opacity: 0 }),
  rest: { x: 0, opacity: 1, transition: { duration: 0.52, ease: EASE, delay } },
})

function ProblemCard({ problem, way, quiet, onFix }: { problem: Problem; way: 1 | -1; quiet: boolean; onFix: () => void }) {
  const shown = useIsPresent()
  const reduce = useReducedMotion()
  const { fact, who, order } = words(problem)
  return (
    <motion.article
      data-top={shown || undefined}
      inert={!shown}
      aria-live={shown && !quiet ? 'polite' : undefined}
      className="absolute inset-0 flex flex-col rounded-xl border border-border bg-card px-5 py-[18px]"
      variants={{
        enter: (way: number) => ({ x: `${way * 104}%` }),
        rest: { x: 0, transition: { duration: 0.52, ease: EASE } },
        leave: (way: number) => reduce ? { opacity: 0, transition: { duration: 0 } } : { x: `${way * -104}%`, opacity: 0.4, transition: { duration: 0.52, ease: EASE } },
      }}
      custom={way}
      initial={reduce ? false : 'enter'}
      animate="rest"
      exit="leave"
    >
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <motion.span
          className={cn('size-2 shrink-0 rounded-full', NAMES[problem.kind].dot)}
          variants={{ enter: { scale: 0 }, rest: { scale: [0, 1.5, 1], transition: { duration: 0.38, delay: 0.3, times: [0, 0.6, 1] } } }}
          aria-hidden="true"
        />
        {NAMES[problem.kind].one}
        {problem.since && <span className="ml-auto">{ago(problem.since)}</span>}
        {order && (
          <Link to={order.to} aria-label={`Open ${order.number}`} title={`Open ${order.number}`} className={cn('-my-1.5 -mr-2 grid size-7 place-items-center rounded-lg text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring', !problem.since && 'ml-auto')}>
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        )}
      </div>
      <motion.p variants={settle(0.09)} custom={way} className="mt-auto line-clamp-3 text-[28px] leading-[34px] font-semibold tracking-[-0.01em] break-words tabular-nums" title={fact}>{fact}</motion.p>
      <motion.p variants={settle(0.14)} custom={way} className="mt-1 truncate text-sm text-muted-foreground" title={who}>{who}</motion.p>
      <motion.div variants={settle(0.19)} custom={way} className="mt-auto flex">
        {problem.kind === 'stock' ? <Link data-fix to={`/products/${problem.item.productId}`} className={buttonVariants()}>Open product</Link>
          : problem.kind === 'driver' ? <Link data-fix to={`/trips/new?order=${problem.order.id}`} className={buttonVariants()}>Put on a trip</Link>
          : <Button data-fix onClick={onFix}>{problem.kind === 'failed' ? 'Retry delivery' : 'Confirm order'}</Button>}
      </motion.div>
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
          <AlertDialogDescription>{order.customerName ? `${order.customerName}, ` : ''}{cents(order.totalAmount)}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={confirm} mark={saving && 'busy'}>Confirm</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

const TOOL = 'grid size-7 place-items-center rounded-lg hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring'

/** What needs the office now: one problem at a time, oldest first, moving on by itself. */
export default function DashboardAttention() {
  const { problems, groups, loading, reload } = useAttention()
  const reduce = useReducedMotion()
  const [deck, setDeck] = useState(() => begin(problems))
  const [held, setHeld] = useState(false)
  const [retrying, setRetrying] = useState<DeliveryResponse | null>(null)
  const [confirming, setConfirming] = useState<OrderResponse | null>(null)
  const cards = useRef<HTMLDivElement>(null)

  if (deck.problems !== problems) setDeck(follow(deck, problems))

  const now = deck.problems[deck.at]
  const lost = KINDS.filter(kind => !groups[kind])
  const total = KINDS.reduce((sum, kind) => sum + (groups[kind]?.total ?? 0), 0)
  const several = deck.problems.length > 1
  const go = (way: 1 | -1) => setDeck(d => step(d, way))

  // When the card holding the keyboard focus leaves, the next one takes the focus.
  useLayoutEffect(() => {
    const focused = document.activeElement
    if (focused && cards.current?.contains(focused) && !focused.closest('[data-top]')) {
      cards.current.querySelector<HTMLElement>('[data-top] [data-fix]')?.focus()
    }
  }, [now?.id])

  return (
    <>
      <section
        aria-labelledby="needs-attention-title"
        data-testid="needs-attention"
        data-held={held || !!retrying || !!confirming || undefined}
        className="attention relative flex h-[400px] min-w-0 flex-col"
        onKeyDown={e => {
          const way = ({ ArrowRight: 1, ArrowLeft: -1 } as const)[e.key as 'ArrowRight']
          if (way) { e.preventDefault(); go(way) }
        }}
      >
        <div className="mb-3 flex h-7 shrink-0 items-center gap-0.5">
          <h2 id="needs-attention-title" className="type-section mr-auto">
            Needs attention{!loading && total > 0 && <span data-count className="ml-1.5 font-normal text-muted-foreground tabular-nums">{count(total)}</span>}
          </h2>
          {!loading && lost.length > 0 && lost.length < KINDS.length && (
            <button type="button" onClick={() => void reload()} className="mr-1 flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-destructive hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
              <RotateCw className="size-3" aria-hidden="true" />
              {lost.length === 1 ? NAMES[lost[0]].lost : 'Some'} couldn’t load. Retry
            </button>
          )}
          {several && (
            <>
              {!reduce && (
                <button type="button" data-hold onClick={() => setHeld(!held)} aria-label={held ? 'Run by itself' : 'Pause'} className={TOOL}>
                  {held ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
                </button>
              )}
              <button type="button" onClick={() => go(-1)} aria-label="Previous problem" className={TOOL}><ChevronLeft className="size-4" aria-hidden="true" /></button>
              <button type="button" onClick={() => go(1)} aria-label="Next problem" className={TOOL}><ChevronRight className="size-4" aria-hidden="true" /></button>
            </>
          )}
        </div>

        {loading ? <Skeleton className="flex-1 rounded-xl" /> : lost.length === KINDS.length ? (
          <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-border bg-card text-sm font-medium">
            <CircleAlert className="size-6.5 text-muted-foreground" aria-hidden="true" />
            Couldn’t load this
            <Button size="sm" variant="outline" onClick={() => void reload()}>Try again</Button>
          </div>
        ) : !now ? (
          <div role="status" className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-border bg-card text-sm font-medium">
            <CircleCheck className="size-6.5 text-brand-green-deep" aria-hidden="true" />
            {lost.length ? 'Nothing else to fix' : 'All clear'}
          </div>
        ) : (
          <div ref={cards} className="relative min-h-0 flex-1 overflow-clip">
            <AnimatePresence initial={false} custom={deck.way}>
              <ProblemCard
                key={now.id}
                problem={now}
                way={deck.way}
                quiet={!held}
                onFix={() => {
                  if (now.kind === 'failed') setRetrying(now.delivery)
                  if (now.kind === 'orders') setConfirming(now.order)
                }}
              />
            </AnimatePresence>
          </div>
        )}
        {/* An unseen clock: CSS can stop it for a mouse, the keyboard or an open dialog. */}
        {several && !reduce && <i key={now?.id} className="attention-clock" onAnimationEnd={() => go(1)} aria-hidden="true" />}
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

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react'
import { ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Pause, Play, RotateCw } from 'lucide-react'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Button, buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { DeliveryActionDialog } from '@/components/delivery/DeliveryActionDialog'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import type { DeliveryResponse } from '@/services/deliveryService'
import { orderService, type OrderResponse } from '@/services/orderService'
import AttentionMarks from './attention/AttentionMarks'
import { KINDS, begin, follow, pick, step, type Problem } from './attention/deck'
import { NAMES } from './attention/names'
import { useAttention } from './attention/useAttention'
import { ago, cents, count, lkr } from './format'
import './attention/attention.css'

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

const FIX = 'h-7.5 px-3 text-[13px]'

function ProblemCard({ problem, place, way, lost, onFix, onReload }: { problem: Problem; place: string; way: 1 | -1; lost: string | null; onFix: () => void; onReload: () => void }) {
  const shown = useIsPresent()
  const reduce = useReducedMotion()
  const { fact, who, order } = words(problem)
  const page = problem.kind === 'stock' ? { to: `/products/${problem.item.productId}`, name: 'Open product' }
    : problem.kind === 'driver' ? { to: `/trips/new?order=${problem.order.id}`, name: 'Put on a trip' } : null
  return (
    <motion.article
      data-top={shown || undefined}
      inert={!shown}
      className="absolute inset-0 px-[15px] pt-3.5 pb-4"
      variants={{
        enter: (way: number) => ({ x: way * 44, opacity: 0 }),
        rest: { x: 0, opacity: 1, transition: { duration: 0.4, ease: EASE, delay: 0.09 } },
        leave: (way: number) => reduce ? { opacity: 0, transition: { duration: 0 } } : { x: way * -34, opacity: 0, transition: { duration: 0.17, ease: 'easeIn' } },
      }}
      custom={way}
      initial={reduce ? false : 'enter'}
      animate="rest"
      exit="leave"
    >
      <p className="flex justify-between gap-2.5 text-xs leading-[17px] font-medium text-muted-foreground tabular-nums">
        <span>{join(NAMES[problem.kind].one, problem.since && ago(problem.since))}</span>
        <span>{place}</span>
      </p>
      <div className="mt-[7px] flex items-center justify-between gap-2.5">
        <p className="truncate text-[15px] leading-[21px] font-semibold tracking-tight tabular-nums" title={fact}>{fact}</p>
        {order && (
          <Link to={order.to} aria-label={`Open ${order.number}`} title={`Open ${order.number}`} className="-my-1 -mr-1.5 grid size-7 shrink-0 place-items-center rounded-lg hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
            <ArrowUpRight className="size-[17px]" aria-hidden="true" />
          </Link>
        )}
      </div>
      <div className="mt-1.5 flex h-[38px] items-end justify-between gap-2.5">
        <div className="min-w-0 self-start text-[13px] leading-[19px] text-muted-foreground">
          <p className={lost ? 'truncate' : 'line-clamp-2'} title={who}>{who}</p>
          {lost && <button type="button" onClick={onReload} className="block max-w-full truncate text-xs leading-[19px] font-medium text-destructive hover:underline focus-visible:outline-2 focus-visible:outline-ring" aria-label={lost} title={lost}>Some couldn’t load. Retry</button>}
        </div>
        {page ? <Link data-fix to={page.to} className={cn(buttonVariants({ size: 'sm' }), FIX)}>{page.name}</Link>
          : <Button data-fix size="sm" className={FIX} onClick={onFix}>{problem.kind === 'failed' ? 'Retry delivery' : 'Confirm order'}</Button>}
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

const TOOL = 'grid size-8 place-items-center rounded-[10px] hover:bg-foreground/7 focus-visible:outline-2 focus-visible:outline-ring'
const PILL = 'flex h-[46px] shrink-0 items-center gap-2 rounded-[22px] px-4 text-sm font-medium whitespace-nowrap ring-1 ring-foreground/5'

/** What needs the office now: a small card that opens over the page. It shows one problem at a time, oldest first, and moves on by itself. */
export default function DashboardAttention() {
  const { problems, groups, loading, reload } = useAttention()
  const reduce = useReducedMotion()
  const [deck, setDeck] = useState(() => begin(problems))
  const [open, setOpen] = useState(false)
  const [held, setHeld] = useState(false)
  const [retrying, setRetrying] = useState<DeliveryResponse | null>(null)
  const [confirming, setConfirming] = useState<OrderResponse | null>(null)
  const section = useRef<HTMLElement>(null)
  const cards = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)

  if (deck.problems !== problems) setDeck(follow(deck, problems))

  const now = deck.problems[deck.at]
  const missing = KINDS.filter(kind => !groups[kind])
  const lost = missing.length ? `${missing.length === 1 ? NAMES[missing[0]].lost : 'Some'} couldn’t load. Retry` : null
  const total = KINDS.reduce((sum, kind) => sum + (groups[kind]?.total ?? 0), 0)
  const several = deck.problems.length > 1
  const asking = !!retrying || !!confirming
  const go = (way: 1 | -1) => setDeck(d => step(d, way))
  const again = () => void reload()

  // When the card holding the keyboard focus leaves, the next one takes the focus.
  useLayoutEffect(() => {
    const focused = document.activeElement
    if (focused && cards.current?.contains(focused) && !focused.closest('[data-top]')) {
      cards.current.querySelector<HTMLElement>('[data-top] [data-fix]')?.focus()
    }
  }, [now?.id])

  // A press anywhere else closes it, but not one inside its own dialog.
  useEffect(() => {
    if (!open || asking) return
    const outside = (e: PointerEvent) => { if (!section.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open, asking])

  const label = <>Needs attention<span data-count className="ml-1.5 font-normal text-muted-foreground tabular-nums">{count(total)}</span></>

  return (
    <>
      <section
        ref={section}
        aria-labelledby="needs-attention-title"
        data-testid="needs-attention"
        data-open={(open && !!now) || undefined}
        data-held={held || asking || undefined}
        className="attention relative z-30 shrink-0"
        onKeyDown={e => {
          if (!open || !now) return
          if (e.key === 'Escape') { setOpen(false); toggle.current?.focus() }
          const way = ({ ArrowRight: 1, ArrowLeft: -1 } as const)[e.key as 'ArrowRight']
          if (way) { e.preventDefault(); go(way) }
        }}
      >
        <h2 id="needs-attention-title" className="sr-only">Needs attention</h2>
        {loading ? <Skeleton className="h-[46px] w-60 rounded-[22px]" /> : missing.length === KINDS.length ? (
          <div role="alert" className={cn(PILL, 'bg-muted pr-2')}>
            <CircleAlert className="size-4 text-muted-foreground" aria-hidden="true" />
            Needs attention couldn’t load
            <Button size="sm" variant="outline" onClick={again}>Try again</Button>
          </div>
        ) : !now ? (lost ? (
          <button type="button" onClick={again} className={cn(PILL, 'bg-muted text-destructive hover:brightness-97 focus-visible:outline-2 focus-visible:outline-ring')}>
            <RotateCw className="size-3.5" aria-hidden="true" />
            {lost}
          </button>
        ) : (
          <div role="status" className={cn(PILL, 'bg-card')}>
            <CircleCheck className="size-4 text-brand-green-deep" aria-hidden="true" />
            All clear
          </div>
        )) : (
          <>
            {/* Unseen: it keeps the room the closed card takes, so nothing moves when it opens. */}
            <div className="invisible flex h-[46px] items-center pr-[46px] pl-[72px] text-sm font-medium whitespace-nowrap" aria-hidden="true">
              <span>Needs attention<span className="ml-1.5 font-normal tabular-nums">{count(total)}</span></span>
              {lost && <i className="ml-1.5 size-4" />}
            </div>
            <div className="attention-shell absolute top-0 right-0 overflow-hidden rounded-[22px] bg-muted p-1.5 shadow-[0_0_0_1px_#0000000c,0_2px_3px_#0000000a,0_10px_24px_-10px_#00000030]">
              <div className="relative h-[34px]">
                <button
                  ref={toggle}
                  type="button"
                  aria-expanded={open}
                  aria-controls="needs-attention-problem"
                  aria-label={open ? 'Close needs attention' : `Needs attention, ${count(total)}${lost ? `. ${lost.replace(' Retry', '')}` : ''}`}
                  onClick={() => setOpen(!open)}
                  className="absolute inset-0 flex w-full items-center rounded-2xl pl-[66px] text-left text-sm font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                >
                  <span className={cn('flex items-center transition-opacity duration-100', open ? 'opacity-0' : 'delay-100')}>
                    <span>{label}</span>
                    {lost && <CircleAlert className="ml-1.5 size-4 text-destructive" aria-hidden="true" />}
                  </span>
                  <span className={cn('absolute right-0.5 grid size-8 place-items-center text-muted-foreground transition-transform duration-300 motion-reduce:transition-none', open && 'rotate-180')}>
                    <ChevronDown className="size-[17px]" aria-hidden="true" />
                  </span>
                </button>
                <AttentionMarks deck={deck} open={open} onPick={at => setDeck(d => pick(d, at))} />
                {several && (
                  <div inert={!open} className={cn('absolute top-px right-[38px] flex gap-0.5 transition-opacity duration-150', !open && 'opacity-0')}>
                    {!reduce && (
                      <button type="button" data-hold onClick={() => setHeld(!held)} aria-label={held ? 'Run by itself' : 'Pause'} className={TOOL}>
                        {held ? <Play className="size-[17px]" aria-hidden="true" /> : <Pause className="size-[17px]" aria-hidden="true" />}
                      </button>
                    )}
                    <button type="button" onClick={() => go(-1)} aria-label="Previous problem" className={TOOL}><ChevronLeft className="size-[17px]" aria-hidden="true" /></button>
                    <button type="button" onClick={() => go(1)} aria-label="Next problem" className={TOOL}><ChevronRight className="size-[17px]" aria-hidden="true" /></button>
                  </div>
                )}
              </div>
              <div
                ref={cards}
                id="needs-attention-problem"
                inert={!open}
                aria-live={open && held ? 'polite' : undefined}
                className={cn('relative mt-2 h-[119px] w-80 overflow-clip rounded-2xl bg-card transition-opacity duration-200', !open && 'opacity-0')}
              >
                <AnimatePresence initial={false} custom={deck.way}>
                  <ProblemCard
                    key={now.id}
                    problem={now}
                    place={`${count(deck.at + 1)} / ${count(deck.problems.length)}`}
                    way={deck.way}
                    lost={lost}
                    onReload={again}
                    onFix={() => {
                      if (now.kind === 'failed') setRetrying(now.delivery)
                      if (now.kind === 'orders') setConfirming(now.order)
                    }}
                  />
                </AnimatePresence>
              </div>
            </div>
          </>
        )}
        {/* An unseen clock: CSS can stop it for a mouse, the keyboard or an open dialog. */}
        {several && !reduce && <i key={`${now?.id} ${open}`} className="attention-clock" onAnimationEnd={() => go(1)} aria-hidden="true" />}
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

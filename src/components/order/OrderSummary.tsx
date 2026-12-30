import { useState } from 'react'
import { Tag } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { RollingCount } from '@/components/ui/rolling-count'
import { cn } from '@/lib/utils'
import type { BillDiscount } from './orderFormTypes'
import { amount, cents, money } from './orderPricing'

export interface DiscountRow { key: string; label: string; off: number }
export interface DiscountGroup { id: string; title: string; rows: DiscountRow[] }
/** What the Place order button is doing. */
export type Phase = 'idle' | 'slip' | 'placing' | 'done'

interface Props {
  before: number
  groups: DiscountGroup[]
  bill: BillDiscount | null
  onBill: (bill: BillDiscount | null) => void
  /** Only the office gives a bill discount. */
  canDiscountBill: boolean
  /** Items after their own discounts; undefined while it isn't known. */
  total: number | undefined
  toPay: number | undefined
  payLabel: string
  vat: number
  payments: Array<{ label: string; value: number }>
  note: string | null
  onNote: (note: string) => void
  /** Why the order can't be placed, or what is still needed. */
  message?: { text: string; bad: boolean }
  phase: Phase
  pricing: boolean
  blocked: boolean
  onPlace: () => void
}

function Row({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={cn('flex justify-between gap-4', className)}>
      <span>{label}</span>
      <span className="whitespace-nowrap tabular-nums text-foreground">{value}</span>
    </div>
  )
}

/** The order read like a bill: what comes off and why, then what is left to pay above the button. */
export default function OrderSummary(props: Props) {
  const { before, groups, bill, onBill, canDiscountBill, total, toPay, payLabel, vat, payments, note, onNote, message, phase, pricing, blocked, onPlace } = props
  const [editingBill, setEditingBill] = useState(false)
  const off = cents(groups.reduce((sum, g) => sum + g.rows.reduce((s, r) => s + r.off, 0), 0) + (bill?.amount ?? 0))
  const busy = phase !== 'idle'

  return (
    <aside aria-label="Order total" className="flex min-h-0 flex-col rounded-xl border border-border bg-card lg:overflow-y-auto">
      <div inert={busy} className="flex flex-1 flex-col gap-4 p-6">
        {off > 0 && (
          <div className="grid gap-3 text-sm">
            <Row label="Items before discount" value={amount(before)} className="font-medium" />
            {groups.map(g => (
              <div key={g.id} className="grid gap-0.5">
                <p className="font-medium">{g.title}</p>
                {g.rows.map(r => <Row key={r.key} label={r.label} value={`− ${amount(r.off)}`} className="order-wash rounded text-muted-foreground" />)}
              </div>
            ))}
            {bill && (
              <div className="grid gap-0.5">
                <p className="flex justify-between gap-4 font-medium">
                  Bill discount
                  {!editingBill && <button type="button" className="order-link" aria-label="Edit bill discount" onClick={() => setEditingBill(true)}>Edit</button>}
                </p>
                <Row label={bill.reason} value={`− ${amount(bill.amount)}`} className="order-wash rounded text-muted-foreground" />
              </div>
            )}
            <Row label="Total discount" value={`− ${amount(off)}`} className="border-t border-border pt-3 font-semibold" />
          </div>
        )}

        {editingBill ? (
          <BillDiscountForm
            bill={bill}
            max={total ?? 0}
            onSave={next => { onBill(next); setEditingBill(false) }}
            onClose={() => setEditingBill(false)}
          />
        ) : canDiscountBill && !bill && before > 0 && (
          <button
            type="button"
            onClick={() => setEditingBill(true)}
            className="flex h-10 items-center justify-center gap-1.5 rounded-md border border-border text-sm font-medium text-brand-green-deep transition-colors hover:border-ring"
          >
            <Tag className="size-3.5" /> Add bill discount
          </button>
        )}

        {note === null ? (
          <button type="button" className="order-link self-start" onClick={() => onNote('')}>Add a note</button>
        ) : (
          <label className="block text-xs text-muted-foreground">
            Note
            <textarea
              autoFocus
              value={note}
              rows={2}
              onChange={e => onNote(e.target.value)}
              className="mt-1.5 block w-full resize-none rounded-md border border-input bg-transparent px-3 py-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
        )}
      </div>

      <div className="sticky bottom-0 grid gap-3.5 rounded-b-xl border-t border-border bg-card p-6 pt-4">
        <div className={cn(pricing && 'opacity-60')}>
          <p className="text-sm">{payLabel}</p>
          <p className="text-3xl font-semibold leading-9 tracking-tight tabular-nums" data-testid="order-total">
            {toPay == null ? '…' : <RollingCount value={money(toPay)} />}
          </p>
          {vat > 0 && <p className="text-xs text-muted-foreground">VAT of {amount(vat)} is included</p>}
        </div>
        {payments.length > 0 && (
          <div className="grid gap-1 text-sm">{payments.map(p => <Row key={p.label} label={p.label} value={amount(p.value)} />)}</div>
        )}
        {message && !busy && (
          <p className={cn('text-sm text-muted-foreground', message.bad && 'animate-row-enter text-destructive')} role={message.bad ? 'alert' : undefined}>{message.text}</p>
        )}
        <PlaceButton phase={phase} pricing={pricing} blocked={blocked} quiet={!!message && !message.bad} onPlace={onPlace} />
      </div>
    </aside>
  )
}

/** Becomes the progress bar while the order is saved, then the tick. */
function PlaceButton({ phase, pricing, blocked, quiet, onPlace }: { phase: Phase; pricing: boolean; blocked: boolean; quiet: boolean; onPlace: () => void }) {
  const busy = phase !== 'idle'
  const text = { idle: pricing ? 'Checking price' : 'Place order', slip: 'Sending the slip', placing: 'Placing order', done: 'Order placed' }[phase]
  return (
    <button
      type="button"
      data-testid="create-order-submit"
      aria-busy={phase === 'slip' || phase === 'placing'}
      aria-disabled={busy || undefined}
      disabled={blocked && !busy}
      onClick={() => { if (!busy) onPlace() }}
      className={cn(
        'relative h-11 overflow-hidden rounded-full bg-brand-green text-base font-medium text-black outline-none transition-[background-color,filter,scale] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:bg-muted disabled:text-muted-foreground',
        !busy && 'hover:brightness-95 active:scale-[0.98]',
        // Still works while something is missing, so the fields can be marked.
        quiet && !busy && 'bg-muted text-muted-foreground',
        busy && 'cursor-default bg-brand-green/25',
      )}
    >
      <span className="order-bar absolute inset-0 bg-brand-green" data-phase={phase} hidden={!busy} aria-hidden="true" />
      <span key={text} className={cn('relative inline-flex items-center gap-2', busy && 'animate-row-enter')} role="status">
        {phase === 'done' && (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden="true">
            <path className="animate-draw" pathLength={1} d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        )}
        {text}
      </span>
    </button>
  )
}

function BillDiscountForm({ bill, max, onSave, onClose }: { bill: BillDiscount | null; max: number; onSave: (bill: BillDiscount | null) => void; onClose: () => void }) {
  const [value, setValue] = useState(bill ? String(bill.amount) : '')
  const [reason, setReason] = useState(bill?.reason ?? '')
  const [error, setError] = useState('')

  const save = () => {
    const off = cents(Number(value) || 0)
    if (off <= 0) return setError('Enter an amount.')
    if (off > max) return setError(`More than the order total, ${money(max)}.`)
    if (!reason.trim()) return setError('Give a reason.')
    onSave({ amount: off, reason: reason.trim() })
  }
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') save()
    if (e.key === 'Escape') onClose()
  }

  return (
    <div
      className="grid animate-row-enter gap-3"
      onKeyDown={keys}
      data-unapplied={value !== (bill ? String(bill.amount) : '') || reason !== (bill?.reason ?? '') || undefined}
    >
      <label className="block text-xs text-muted-foreground">
        Bill discount (LKR)
        <Input autoFocus type="number" min="0" step="0.01" className="mt-1.5 text-foreground" value={value} onChange={e => setValue(e.target.value)} />
      </label>
      <label className="block text-xs text-muted-foreground">
        Reason
        <Input maxLength={255} className="mt-1.5 text-foreground" value={reason} onChange={e => setReason(e.target.value)} />
      </label>
      {error && <p className="text-xs text-destructive" role="alert">{error}</p>}
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={save}>Apply</Button>
        <Button type="button" variant="ghost" size="sm" onClick={bill ? () => onSave(null) : onClose}>{bill ? 'Remove' : 'Cancel'}</Button>
      </div>
    </div>
  )
}

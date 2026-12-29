import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from '@/lib/toast'
import { isoDay } from '@/lib/date'
import orderService, { type BounceChequePreview, type OrderResponse, type PaymentResponse } from '@/services/orderService'
import { formatLkr } from './format'

const errorMessage = (e: unknown, fallback: string) =>
  (e as { response?: { data?: { message?: string } } }).response?.data?.message || fallback

/** Records a cheque the bank sent back: its money leaves the account and the customer owes it again. */
export default function BounceChequeDialog({ order, payment, onClose, onBounced }: {
  order: OrderResponse; payment: PaymentResponse; onClose: () => void; onBounced: (order: OrderResponse) => void
}) {
  const [preview, setPreview] = useState<BounceChequePreview | null>(null)
  const [date, setDate] = useState(() => isoDay())
  const [charge, setCharge] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    orderService.previewBounce(order.id, payment.id)
      .then(p => { if (!cancelled) setPreview(p) })
      .catch(e => { if (!cancelled) setError(errorMessage(e, "Couldn't look up this cheque")) })
    return () => { cancelled = true }
  }, [order.id, payment.id])

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const updated = await orderService.bounceCheque(order.id, payment.id, { date, bankCharge: charge ? Number(charge) : undefined })
      toast.success(`Cheque ${payment.chequeNumber} recorded as bounced`)
      onBounced(updated)
    } catch (err) {
      setError(errorMessage(err, "Couldn't record the bounced cheque"))
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose() }}>
      <DialogContent className="max-w-sm">
        <form onSubmit={save} className="contents">
          <DialogHeader>
            <DialogTitle>Cheque {payment.chequeNumber} came back?</DialogTitle>
            <DialogDescription>
              {preview
                ? `${formatLkr(preview.amount)} leaves ${preview.accountName ?? 'the bank'}, and ${order.customerName} owes it again.`
                : 'Looking up the cheque…'}
              {!!preview?.otherOrders.length && ` It also paid ${preview.otherOrders.join(', ')}.`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="bounce-date">Date it came back</Label>
              <Input id="bounce-date" type="date" required min={preview?.receivedOn} max={isoDay()} value={date} onChange={e => setDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bounce-charge">Bank charge <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <Input id="bounce-charge" type="number" min="0" step="0.01" placeholder="0.00" value={charge} onChange={e => setCharge(e.target.value)} />
            </div>
            {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={!preview || !date || saving} mark={saving && 'busy'}>Record as bounced</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

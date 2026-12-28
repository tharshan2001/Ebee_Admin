import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { toast } from '@/lib/toast'
import orderService from '../../services/orderService'
import type { OrderResponse } from '../../services/orderService'
import { formatLkr } from './format'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  order: OrderResponse
  onGiven: (order: OrderResponse) => void
}

/** A flat discount on the bill. It lowers the balance and is booked as a Discount expense; no money moves. */
export default function GiveDiscountDialog({ open, onOpenChange, order, onGiven }: Props) {
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setAmount('')
      setReason('')
    }
  }, [open])

  const value = parseFloat(amount) || 0
  const balance = order.outstandingBalance
  const valid = value > 0 && value <= balance && reason.trim().length > 0

  const save = async () => {
    setSaving(true)
    try {
      const updated = await orderService.giveDiscount(order.id, { amount: value, reason: reason.trim() })
      toast.success(`Discount of ${formatLkr(value)} given`)
      onGiven(updated)
    } catch (e) {
      const message = (e as { response?: { data?: { message?: string } } }).response?.data?.message
      toast.error(message || "Couldn't give the discount")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Give a discount</DialogTitle>
          <DialogDescription>{order.orderNumber}. It is counted as an expense (Discount). No money leaves any account.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="discount-amount" className="text-xs text-muted-foreground">Discount amount (LKR)</Label>
            <Input id="discount-amount" type="number" inputMode="decimal" min={0} step="0.01" value={amount} onChange={e => setAmount(e.target.value)} />
            {value > balance && <p className="text-xs text-destructive">More than the balance of {formatLkr(balance)}.</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="discount-reason" className="text-xs text-muted-foreground">Reason</Label>
            <Input id="discount-reason" value={reason} onChange={e => setReason(e.target.value)} />
          </div>
          <div className="flex justify-between text-sm"><span className="text-muted-foreground">Balance now</span><span className="tabular-nums">{formatLkr(balance)}</span></div>
          <div className="flex justify-between text-sm font-semibold"><span>Balance after</span><span className="tabular-nums">{formatLkr(Math.max(0, balance - (value > 0 && value <= balance ? value : 0)))}</span></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={!valid} mark={saving && 'busy'}>Give discount</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

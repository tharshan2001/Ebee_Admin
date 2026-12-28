import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/lib/toast'
import type { ExpenseResponse } from '@/services/expenseService'
import orderService, { type OrderResponse } from '@/services/orderService'
import { formatLkr } from './format'

/** Takes a bill discount back, so the customer owes it again. */
export default function UndoDiscountDialog({ discount, onClose, onUndone }: {
  discount: ExpenseResponse; onClose: () => void; onUndone: (order: OrderResponse) => void
}) {
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const left = discount.discountLeft ?? discount.amount
  const owes = discount.orderOutstanding ?? 0

  const undo = async () => {
    setSaving(true)
    try {
      const order = await orderService.undoDiscount(discount.orderId!, discount.id, reason.trim())
      toast.success(`Discount undone. The customer owes ${formatLkr(order.outstandingBalance)}`)
      onUndone(order)
    } catch (e) {
      const message = (e as { response?: { data?: { message?: string } } }).response?.data?.message
      toast.error(message || "Couldn't undo the discount")
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose() }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Undo this discount?</DialogTitle>
          <DialogDescription>{[discount.orderNumber, discount.customerName].filter(Boolean).join(' · ')}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="space-y-1.5 rounded-lg border border-border px-3 py-2.5 tabular-nums">
            <p className="flex justify-between"><span>Customer owes now</span><span>{formatLkr(owes)}</span></p>
            <p className="flex justify-between border-t border-border pt-1.5 font-semibold"><span>Customer will owe</span><span className="text-destructive">{formatLkr(owes + left)}</span></p>
          </div>
          <p className="text-muted-foreground">{formatLkr(left)} also comes back out of this month’s expenses.</p>
          <div className="space-y-1.5">
            <Label htmlFor="undo-reason">Reason</Label>
            <Textarea id="undo-reason" rows={2} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} placeholder="Wrong amount, wrong order…" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button variant="destructive" onClick={undo} disabled={!reason.trim()} mark={saving && 'busy'}>Undo discount</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

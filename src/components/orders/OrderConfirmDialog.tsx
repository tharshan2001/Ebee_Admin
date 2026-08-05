import { useState } from 'react'
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import type { RefundChoice } from '@/services/orderService'

export interface OrderConfirmState {
  action: 'cancel' | 'return' | 'status'
  status?: string
  refundChoice?: RefundChoice
  notes?: string
}

interface OrderConfirmDialogProps {
  state: OrderConfirmState | null
  onOpenChange: (open: boolean) => void
  onConfirm: (state: OrderConfirmState) => void
}

function ReturnForm({ onConfirm, onCancel }: { onConfirm: (choice: RefundChoice, notes?: string) => void; onCancel: () => void }) {
  const [refundChoice, setRefundChoice] = useState<RefundChoice>('REFUND')
  const [notes, setNotes] = useState('')

  return (
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Return Order</AlertDialogTitle>
        <AlertDialogDescription>
          Return this order. Choose how to handle the refund.
        </AlertDialogDescription>
      </AlertDialogHeader>

      <div className="space-y-3 py-2">
        <div className="space-y-1.5">
          <Label htmlFor="refundChoice">Refund Method</Label>
          <Select value={refundChoice} onValueChange={(v) => setRefundChoice(v as RefundChoice)}>
            <SelectTrigger id="refundChoice">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="REFUND">Refund</SelectItem>
              <SelectItem value="CREDIT_ADVANCE">Credit as Advance</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="returnNotes">Notes (optional)</Label>
          <Input
            id="returnNotes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Reason for return..."
          />
        </div>
      </div>

      <AlertDialogFooter>
        <AlertDialogCancel onClick={onCancel}>Cancel</AlertDialogCancel>
        <AlertDialogAction variant="destructive" onClick={() => onConfirm(refundChoice, notes || undefined)}>
          Return Order
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  )
}

export default function OrderConfirmDialog({ state, onOpenChange, onConfirm }: OrderConfirmDialogProps) {
  const handleReturnConfirm = (choice: RefundChoice, notes?: string) => {
    if (!state) return
    onConfirm({ ...state, refundChoice: choice, notes })
  }

  if (!state) {
    return (
      <AlertDialog open={false} onOpenChange={onOpenChange}>
        <div />
      </AlertDialog>
    )
  }

  if (state.action === 'return') {
    return (
      <AlertDialog open={true} onOpenChange={onOpenChange}>
        <ReturnForm onConfirm={handleReturnConfirm} onCancel={() => onOpenChange(false)} />
      </AlertDialog>
    )
  }

  return (
    <AlertDialog open={true} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {state.action === 'cancel' ? 'Cancel Order' : 'Change Status'}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {state.action === 'cancel'
              ? 'Cancel this order? This cannot be undone.'
              : `Change order status to ${state.status}?`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant={state.action === 'cancel' ? 'destructive' : 'default'}
            onClick={() => onConfirm(state)}
          >
            {state.action === 'cancel' ? 'Cancel Order' : 'Confirm'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

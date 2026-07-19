import { useState } from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import type { OrderResponse, PaymentMethod } from '../../services/orderService'

interface RecordPaymentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  order: OrderResponse
  onRecordPayment: (amount: number, method: PaymentMethod) => Promise<void>
}

export default function RecordPaymentDialog({ open, onOpenChange, order, onRecordPayment }: RecordPaymentDialogProps) {
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('CASH')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async () => {
    const parsed = parseFloat(amount)
    if (parsed <= 0) return
    setLoading(true)
    try {
      await onRecordPayment(parsed, method)
      setAmount('')
      setMethod('CASH')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Record Payment</DialogTitle>
          <DialogDescription>
            Outstanding: LKR {order.outstandingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="payment-method" className="text-xs text-muted-foreground mb-1.5 block">Payment Method</Label>
            <Select value={method} onValueChange={(v) => setMethod(v as PaymentMethod)}>
              <SelectTrigger id="payment-method" className="h-9 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CASH">Cash</SelectItem>
                <SelectItem value="COD">COD</SelectItem>
                <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                <SelectItem value="CARD_PAYMENT">Card Payment</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="payment-amount" className="text-xs text-muted-foreground mb-1.5 block">Amount *</Label>
            <Input
              id="payment-amount"
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Enter amount"
              className={cn('h-8 text-sm', amount && parseFloat(amount) > order.outstandingBalance ? 'border-destructive' : '')}
            />
            {amount && parseFloat(amount) > order.outstandingBalance && (
              <p className="text-xs text-destructive mt-1" role="alert">Amount exceeds outstanding balance</p>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={loading || !amount}>
            {loading ? 'Recording...' : 'Record Payment'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

import { useState, useRef, useEffect } from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { toast } from '@/lib/toast'
import type { OrderResponse, PaymentMethod } from '../../services/orderService'

interface RecordPaymentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  order: OrderResponse
  customerAdvanceBalance?: number
  onRecordPayment: (amount: number, method: PaymentMethod) => Promise<void>
  onUseAdvance: (amount: number) => Promise<void>
}

const METHODS_REQUIRING_PROOF = ['BANK_TRANSFER', 'CARD_PAYMENT'] as const
const METHOD_LABELS: Record<string, string> = {
  CASH: 'Cash',
  COD: 'COD',
  BANK_TRANSFER: 'Bank Transfer',
  CREDIT: 'Credit (Customer Advance)',
  CARD_PAYMENT: 'Card Payment',
  CHEQUE: 'Cheque',
}

export default function RecordPaymentDialog({
  open,
  onOpenChange,
  order,
  customerAdvanceBalance = 0,
  onRecordPayment,
  onUseAdvance,
}: RecordPaymentDialogProps) {
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('CASH')
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [chequeNumber, setChequeNumber] = useState('')
  const [loading, setLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setAmount('')
      setMethod('CASH')
      setProofFile(null)
      setChequeNumber('')
    }
  }, [open])

  const requiresProof = METHODS_REQUIRING_PROOF.includes(method as 'BANK_TRANSFER' | 'CARD_PAYMENT')
  const requiresCheque = method === 'CHEQUE'
  const isCredit = method === 'CREDIT'
  const parsedAmount = parseFloat(amount) || 0

  const handleSubmit = async () => {
    if (isCredit) {
      if (parsedAmount <= 0) {
        toast.error('Enter a valid amount')
        return
      }
      if (parsedAmount > customerAdvanceBalance) {
        toast.error('Amount exceeds available advance balance')
        return
      }
      setLoading(true)
      try {
        await onUseAdvance(parsedAmount)
        setAmount('')
        setMethod('CASH')
      } catch {
        // error handled by parent
      } finally {
        setLoading(false)
      }
      return
    }

    if (parsedAmount <= 0) {
      toast.error('Enter a valid amount')
      return
    }

    if (requiresProof && !proofFile) {
      toast.error('Receipt/proof is required for ' + METHOD_LABELS[method])
      return
    }

    if (requiresCheque && !chequeNumber.trim()) {
      toast.error('Cheque number is required')
      return
    }

    setLoading(true)
    try {
      await onRecordPayment(parsedAmount, method)
      setAmount('')
      setMethod('CASH')
      setProofFile(null)
      setChequeNumber('')
    } catch {
      // error handled by parent
    } finally {
      setLoading(false)
    }
  }

  const handleClose = (isOpen: boolean) => {
    if (!isOpen) {
      setAmount('')
      setMethod('CASH')
      setProofFile(null)
      setChequeNumber('')
    }
    onOpenChange(isOpen)
  }

  const maxAmount = isCredit ? customerAdvanceBalance : order.outstandingBalance

  return (
    <Dialog open={open} onOpenChange={handleClose}>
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
                <SelectItem value="CREDIT">Credit (Customer Advance)</SelectItem>
                <SelectItem value="CHEQUE">Cheque</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isCredit && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm">
              <p className="text-emerald-700 font-medium">Customer Advance Balance</p>
              <p className="text-emerald-600 text-lg font-bold">LKR {customerAdvanceBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
              {customerAdvanceBalance < order.outstandingBalance && (
                <p className="text-xs text-amber-600 mt-1">Note: Advance balance is less than outstanding amount</p>
              )}
            </div>
          )}

          {requiresProof && (
            <div className="space-y-2">
              <Label htmlFor="proof-upload" className="text-xs text-muted-foreground mb-1.5 block">
                Payment Receipt/Proof *
              </Label>
              <div className="border-2 border-dashed border-border rounded-lg p-4 text-center hover:border-primary/50 transition-colors cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                <input
                  ref={fileInputRef}
                  id="proof-upload"
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) setProofFile(file)
                  }}
                />
                {proofFile ? (
                  <div className="flex items-center justify-center gap-2">
                    <span className="text-sm text-emerald-600 font-medium">{proofFile.name}</span>
                    <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setProofFile(null) }}>Remove</Button>
                  </div>
                ) : (
                  <div className="text-sm text-muted-foreground">
                    <p>Click to upload receipt or proof</p>
                    <p className="text-xs mt-1">JPG, PNG, PDF accepted</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {requiresCheque && (
            <div className="space-y-2">
              <Label htmlFor="cheque-number" className="text-xs text-muted-foreground mb-1.5 block">Cheque Number *</Label>
              <Input
                id="cheque-number"
                value={chequeNumber}
                onChange={(e) => setChequeNumber(e.target.value)}
                placeholder="Enter cheque number"
                className="h-9 text-sm"
              />
            </div>
          )}

          <div>
            <Label htmlFor="payment-amount" className="text-xs text-muted-foreground mb-1.5 block">Amount *</Label>
            <Input
              id="payment-amount"
              type="number"
              min="0.01"
              max={maxAmount}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={isCredit ? 'Use advance balance' : 'Enter amount'}
              className={cn('h-8 text-sm', amount && parsedAmount > maxAmount ? 'border-destructive' : '')}
            />
            {amount && parsedAmount > maxAmount && (
              <p className="text-xs text-destructive mt-1" role="alert">
                Amount exceeds {isCredit ? 'available advance' : 'outstanding'} balance
              </p>
            )}
            {isCredit && customerAdvanceBalance > 0 && (
              <div className="flex gap-2 mt-2">
                <Button variant="outline" size="sm" className="text-xs h-7" onClick={() => setAmount(String(Math.min(order.outstandingBalance, customerAdvanceBalance)))}>
                  Max ({Math.min(order.outstandingBalance, customerAdvanceBalance).toLocaleString()})
                </Button>
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => handleClose(false)}>Cancel</Button>
          <Button
            onClick={handleSubmit}
            disabled={loading || !amount || parsedAmount <= 0 || parsedAmount > maxAmount || (requiresProof && !proofFile) || (requiresCheque && !chequeNumber.trim())}
          >
            {loading ? (isCredit ? 'Applying...' : 'Recording...') : (isCredit ? 'Apply Advance' : 'Record Payment')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

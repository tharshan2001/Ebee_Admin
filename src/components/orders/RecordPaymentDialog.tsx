import { useState, useRef, useEffect } from 'react'
import AccountSelect from '@/components/finance/AccountSelect'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { toast } from '@/lib/toast'
import { UploadIcon, XIcon } from 'lucide-react'
import orderService from '../../services/orderService'
import type { OrderResponse, PaymentMethod } from '../../services/orderService'

interface RecordPaymentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  order: OrderResponse
  customerAdvanceBalance?: number
  onRecordPayment: (amount: number, method: PaymentMethod, chequeNumber?: string, proofFileUrl?: string, accountId?: string) => Promise<void>
  onUseAdvance?: (amount: number) => Promise<void>
}

const METHODS_REQUIRING_PROOF = ['BANK_TRANSFER', 'CARD_PAYMENT'] as const
const METHOD_LABELS: Record<string, string> = {
  CASH: 'Cash',
  COD: 'COD',
  BANK_TRANSFER: 'Bank Transfer',
  CREDIT: 'Credit (Customer Advance)',
  CARD_PAYMENT: 'Card Payment',
  CHEQUE: 'Cheque',
  DISCOUNT: 'Discount',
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
  const [accountId, setAccountId] = useState('')
  const [proofPreview, setProofPreview] = useState<string | null>(null)
  const [uploadingProof, setUploadingProof] = useState(false)
  const [loading, setLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setAmount('')
      setMethod('CASH')
      setProofFile(null)
      setChequeNumber('')
      setProofPreview(null)
    }
  }, [open])

  const isProofRequired = METHODS_REQUIRING_PROOF.includes(method as 'BANK_TRANSFER' | 'CARD_PAYMENT')
  const requiresCheque = method === 'CHEQUE'
  const isCredit = method === 'CREDIT'
  const parsedAmount = parseFloat(amount) || 0
  const maxAmount = isCredit ? customerAdvanceBalance : order.outstandingBalance

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      toast.error('Choose a picture or a PDF')
      removeProof()
      return
    }
    setProofFile(file)
    if (file.type.startsWith('image/')) {
      const reader = new FileReader()
      reader.onload = () => setProofPreview(reader.result as string)
      reader.readAsDataURL(file)
    } else {
      setProofPreview(null)
    }
  }

  const removeProof = () => {
    setProofFile(null)
    setProofPreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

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
      if (!onUseAdvance) return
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

    if (isProofRequired && !proofFile) {
      toast.error('Receipt/proof is required for ' + METHOD_LABELS[method])
      return
    }

    if (requiresCheque && !chequeNumber.trim()) {
      toast.error('Cheque number is required')
      return
    }

    setLoading(true)
    try {
      let proofUrl: string | undefined
      if (isProofRequired && proofFile) {
        setUploadingProof(true)
        try {
          proofUrl = await orderService.uploadPaymentProof(proofFile)
        } catch (e) {
          toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "Couldn't upload the proof. Nothing was recorded.")
          return
        }
        setUploadingProof(false)
      }
      // Paying from the customer's advance (CREDIT) moves no real money, so no account.
      await onRecordPayment(parsedAmount, method, requiresCheque ? chequeNumber.trim() : undefined, proofUrl,
        !isCredit && accountId ? accountId : undefined)
      setAccountId('')
      setAmount('')
      setMethod('CASH')
      setProofFile(null)
      setChequeNumber('')
      removeProof()
    } catch {
      // error handled by parent
    } finally {
      setLoading(false)
      setUploadingProof(false)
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

  const canSubmit = amount && parseFloat(amount) > 0 &&
    (!isCredit || (parsedAmount <= customerAdvanceBalance && onUseAdvance)) &&
    (!requiresCheque || chequeNumber.trim()) &&
    (!isProofRequired || proofFile) &&
    !uploadingProof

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
            <Select value={method} onValueChange={(v) => { setMethod(v as PaymentMethod); removeProof() }}>
              <SelectTrigger id="payment-method" className="h-9 text-sm">
                <SelectValue>{METHOD_LABELS[method]}</SelectValue>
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

          {!isCredit && (
            <AccountSelect value={accountId} onChange={setAccountId} label="Money goes into" />
          )}

          {isCredit && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm">
              <p className="text-emerald-700 font-medium">Customer Advance Balance</p>
              <p className="text-emerald-700 text-lg font-bold">LKR {customerAdvanceBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
              {customerAdvanceBalance < order.outstandingBalance && (
                <p className="text-xs text-amber-700 mt-1">Note: Advance balance is less than outstanding amount</p>
              )}
            </div>
          )}

          {isProofRequired && (
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Bank Transfer Proof (Slip/Receipt) *</Label>
              <input aria-label="Bank Transfer Proof (Slip/Receipt)"
                ref={fileInputRef}
                type="file"
                accept="image/*,.pdf"
                onChange={handleFileSelect}
                className="hidden"
              />
              {!proofFile ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full border border-dashed border-border rounded-lg p-4 flex flex-col items-center gap-1.5 hover:bg-muted/50 transition-colors"
                >
                  <UploadIcon className="h-5 w-5 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">Click to upload slip or receipt</span>
                  <span className="text-xs text-muted-foreground/70">JPG, PNG, or PDF (max 10MB)</span>
                </button>
              ) : (
                <div className="border border-border rounded-lg p-3 flex items-center gap-3">
                  {proofPreview ? (
                    <img src={proofPreview} alt="Proof preview" className="h-12 w-12 rounded object-cover" />
                  ) : (
                    <div className="h-12 w-12 rounded bg-muted flex items-center justify-center text-xs text-muted-foreground">PDF</div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate">{proofFile.name}</p>
                    <p className="text-xs text-muted-foreground">{(proofFile.size / 1024).toFixed(1)} KB</p>
                  </div>
                  <Button aria-label="Remove" variant="ghost" size="icon" className="size-7" onClick={removeProof}>
                    <XIcon className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </div>
          )}

          {requiresCheque && (
            <div className="space-y-2">
              <Label htmlFor="cheque-number" className="text-xs text-muted-foreground mb-1.5 block">Cheque Number *</Label>
              <Input
                id="cheque-number"
                type="text"
                value={chequeNumber}
                onChange={(e) => setChequeNumber(e.target.value)}
                placeholder="Enter cheque number"
                className="h-8 text-sm"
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
                  Max ({Math.min(order.outstandingBalance, customerAdvanceBalance).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                </Button>
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => handleClose(false)}>Cancel</Button>
          <Button
            onClick={handleSubmit}
            disabled={!canSubmit}
            mark={loading && 'busy'}
          >
            {uploadingProof ? 'Uploading proof...' : loading ? (isCredit ? 'Applying...' : 'Recording...') : (isCredit ? 'Apply Advance' : 'Record Payment')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

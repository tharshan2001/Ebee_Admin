import { useState, useRef } from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { UploadIcon, XIcon } from 'lucide-react'
import orderService from '../../services/orderService'
import type { OrderResponse, PaymentMethod } from '../../services/orderService'

interface RecordPaymentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  order: OrderResponse
  onRecordPayment: (amount: number, method: PaymentMethod, chequeNumber?: string, proofFileUrl?: string) => Promise<void>
}

export default function RecordPaymentDialog({ open, onOpenChange, order, onRecordPayment }: RecordPaymentDialogProps) {
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('CASH')
  const [chequeNumber, setChequeNumber] = useState('')
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [proofPreview, setProofPreview] = useState<string | null>(null)
  const [uploadingProof, setUploadingProof] = useState(false)
  const [loading, setLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const isCheque = method === 'CHEQUE'
  const isProofRequired = method === 'BANK_TRANSFER' || method === 'CARD_PAYMENT'

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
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
    const parsed = parseFloat(amount)
    if (parsed <= 0) return
    if (isCheque && !chequeNumber.trim()) return
    if (isProofRequired && !proofFile) return
    setLoading(true)
    try {
      let proofUrl: string | undefined
      if (isProofRequired && proofFile) {
        setUploadingProof(true)
        proofUrl = await orderService.uploadPaymentProof(proofFile)
        setUploadingProof(false)
      }
      await onRecordPayment(parsed, method, isCheque ? chequeNumber.trim() : undefined, proofUrl)
      setAmount('')
      setMethod('CASH')
      setChequeNumber('')
      removeProof()
    } finally {
      setLoading(false)
      setUploadingProof(false)
    }
  }

  const canSubmit = amount && parseFloat(amount) > 0 && (!isCheque || chequeNumber.trim()) && (!isProofRequired || proofFile) && !uploadingProof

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
            <Select value={method} onValueChange={(v) => { setMethod(v as PaymentMethod); removeProof() }}>
              <SelectTrigger id="payment-method" className="h-9 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CASH">Cash</SelectItem>
                <SelectItem value="COD">COD</SelectItem>
                <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                <SelectItem value="CARD_PAYMENT">Card Payment</SelectItem>
                <SelectItem value="CHEQUE">Cheque</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {isCheque && (
            <div>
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
          {isProofRequired && (
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Bank Transfer Proof (Slip/Receipt) *</Label>
              <input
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
                  <span className="text-[10px] text-muted-foreground/70">JPG, PNG, or PDF (max 10MB)</span>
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
                    <p className="text-[10px] text-muted-foreground">{(proofFile.size / 1024).toFixed(1)} KB</p>
                  </div>
                  <Button variant="ghost" size="icon" className="size-7" onClick={removeProof}>
                    <XIcon className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </div>
          )}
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
          <Button onClick={handleSubmit} disabled={!canSubmit || loading}>
            {uploadingProof ? 'Uploading proof...' : loading ? 'Recording...' : 'Record Payment'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from '@/lib/toast'
import { financeService, type PaymentAccount } from '@/services/financeService'

const SELECT = 'h-8 w-full rounded-md border border-border bg-background px-2 text-sm'
const money = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

interface Props {
  open: boolean
  /** What the return shows as still due; pre-fills the amount. */
  suggested: number
  onClose: () => void
  onPaid: () => void
}

/** Record VAT paid to the tax authority: the money leaves the chosen account and lowers the VAT owed. */
export function VatPaymentDialog({ open, suggested, onClose, onPaid }: Props) {
  const [accounts, setAccounts] = useState<PaymentAccount[]>([])
  const [accountId, setAccountId] = useState('')
  const [amount, setAmount] = useState('')
  const [reference, setReference] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    financeService.listAccounts()
      .then(a => { if (!cancelled) setAccounts(a.filter(x => x.active)) })
      .catch(() => { if (!cancelled) toast.error("Couldn't load your accounts") })
    return () => { cancelled = true }
  }, [open])

  useEffect(() => {
    if (open) { setAmount(suggested > 0 ? suggested.toFixed(2) : ''); setReference(''); setAccountId('') }
  }, [open, suggested])

  const value = Number(amount)
  const valid = value > 0 && !!accountId

  const submit = async () => {
    if (!valid) return
    setSaving(true)
    try {
      await financeService.recordVatPayment({ amount: value, accountId, reference: reference.trim() || undefined })
      toast.success('VAT payment recorded')
      onPaid()
      onClose()
    } catch (err) {
      toast.error((err as { response?: { data?: { message?: string } } }).response?.data?.message || 'Could not record the VAT payment.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Record VAT payment</DialogTitle>
          <DialogDescription>
            Money you paid to the tax authority. It leaves the account you pick and lowers the VAT you owe. You cannot pay more than is currently due.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor="vat-pay-amount" className="text-xs text-muted-foreground mb-1 block">Amount (LKR)</Label>
            <Input id="vat-pay-amount" type="number" min="0" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} data-testid="vat-pay-amount" />
          </div>
          <div>
            <Label htmlFor="vat-pay-account" className="text-xs text-muted-foreground mb-1 block">Pay from</Label>
            <select id="vat-pay-account" className={SELECT} value={accountId} onChange={e => setAccountId(e.target.value)} data-testid="vat-pay-account">
              <option value="">Choose an account</option>
              {accounts.map(a => <option key={a.id} value={a.id}>{a.name} · {money(a.balance)}</option>)}
            </select>
          </div>
          <div>
            <Label htmlFor="vat-pay-ref" className="text-xs text-muted-foreground mb-1 block">Reference (optional)</Label>
            <Input id="vat-pay-ref" maxLength={100} value={reference} onChange={e => setReference(e.target.value)} placeholder="e.g. November return" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={!valid || saving} data-testid="vat-pay-confirm">
            {saving && <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />}
            Record payment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

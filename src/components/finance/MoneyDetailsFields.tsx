import AccountSelect from '@/components/finance/AccountSelect'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { MoneyDetails, MoneyMethod } from '@/hooks/useMoneyDetails'

const LABELS: Record<MoneyMethod, string> = {
  CASH: 'Cash', COD: 'COD', BANK_TRANSFER: 'Bank transfer', CARD_PAYMENT: 'Card payment', CHEQUE: 'Cheque',
  NONE: 'No money moved (correction)',
}

/** Payment method, the cheque number or slip it needs, and the account the money went into. */
export function MoneyDetailsFields({ details: d, allowNone = false, accountLabel = 'Money goes into' }: {
  details: MoneyDetails
  /** Offer "no money moved" for corrections. */
  allowNone?: boolean
  accountLabel?: string
}) {
  const methods = (Object.keys(LABELS) as MoneyMethod[]).filter(m => m !== 'NONE' || allowNone)
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="money-method">Payment method</Label>
        <Select value={d.method} onValueChange={v => d.setMethod(v as MoneyMethod)}>
          <SelectTrigger id="money-method" className="h-9 w-full text-sm"><SelectValue>{LABELS[d.method]}</SelectValue></SelectTrigger>
          <SelectContent>
            {methods.map(m => <SelectItem key={m} value={m}>{LABELS[m]}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {d.needsCheque && (
        <div className="space-y-2">
          <Label htmlFor="money-cheque">Cheque number</Label>
          <Input id="money-cheque" value={d.chequeNumber} onChange={e => d.setChequeNumber(e.target.value)} />
        </div>
      )}
      {d.needsProof && (
        <div className="space-y-2">
          <Label htmlFor="money-proof">Slip or receipt</Label>
          <Input key={d.method} id="money-proof" type="file" accept="image/*,.pdf" onChange={e => d.setProof(e.target.files?.[0] ?? null)} />
        </div>
      )}
      {d.method !== 'NONE' && <AccountSelect id="money-account" value={d.accountId} onChange={d.setAccountId} label={accountLabel} />}
    </>
  )
}

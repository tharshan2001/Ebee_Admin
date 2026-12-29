import { useEffect, useState } from 'react'
import { Label } from '@/components/ui/label'
import { financeService, type PaymentAccount } from '@/services/financeService'

interface Props {
  /** '' = let the backend use the default account for the payment method. */
  value: string
  onChange: (accountId: string) => void
  label?: string
  id?: string
  /** Wording of the empty choice. */
  emptyLabel?: string
}

/**
 * Which bank / cash account a payment went into (or came out of). Hidden when no accounts are set up
 * or the user can't read them; an empty choice means "default account for this payment method".
 */
export default function AccountSelect({ value, onChange, label = 'Account', id = 'payment-account', emptyLabel = 'Default account for this method' }: Props) {
  const [accounts, setAccounts] = useState<PaymentAccount[]>([])

  useEffect(() => {
    let cancelled = false
    financeService.listAccounts()
      .then(list => { if (!cancelled) setAccounts(list.filter(a => a.active)) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  if (accounts.length === 0) return null
  return (
    <div>
      <Label htmlFor={id} className="text-xs text-muted-foreground mb-1.5 block">{label}</Label>
      <select id={id} data-testid={id} value={value} onChange={(e) => onChange(e.target.value)}
        className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm">
        <option value="">{emptyLabel}</option>
        {accounts.map(a => <option key={a.id} value={a.id}>{a.name}{a.bankName ? ` — ${a.bankName}` : ''}</option>)}
      </select>
    </div>
  )
}

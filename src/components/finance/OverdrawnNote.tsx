import { money } from '@/components/expenses/expenseFormat'

/** A warning only: the entry can still be saved. */
export function OverdrawnNote({ account, amount }: { account?: { name: string; balance: number }; amount: number }) {
  if (!account || !(amount > account.balance)) return null
  return (
    <p role="alert" className="text-xs text-amber-700">
      {account.name} holds {money(account.balance)}. This takes it to {money(account.balance - amount)}.
    </p>
  )
}

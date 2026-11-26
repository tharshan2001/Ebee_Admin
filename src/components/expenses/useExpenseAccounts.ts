import { useEffect, useState } from 'react'
import { financeService, type PaymentAccount } from '@/services/financeService'

/** Active bank and cash accounts, plus the account set as the default for expenses. */
export function useExpenseAccounts() {
  const [accounts, setAccounts] = useState<PaymentAccount[]>([])
  const [defaultId, setDefaultId] = useState('')
  useEffect(() => {
    let cancelled = false
    Promise.all([financeService.listAccounts(), financeService.getDefaults()])
      .then(([a, d]) => { if (!cancelled) { setAccounts(a.filter(x => x.active)); setDefaultId(d.EXPENSE ?? '') } })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])
  return { accounts, defaultId }
}

import { useEffect, useState } from 'react'
import { financeService, type PaymentAccount } from '@/services/financeService'

/** Active bank and cash accounts, plus the account set as the default for expenses. Only admins may read them. */
export function useExpenseAccounts(enabled = true) {
  const [accounts, setAccounts] = useState<PaymentAccount[]>([])
  const [defaultId, setDefaultId] = useState('')
  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    Promise.all([financeService.listAccounts(), financeService.getDefaults()])
      .then(([a, d]) => { if (!cancelled) { setAccounts(a.filter(x => x.active)); setDefaultId(d.EXPENSE ?? '') } })
      .catch(() => {})
    return () => { cancelled = true }
  }, [enabled])
  return { accounts, defaultId }
}

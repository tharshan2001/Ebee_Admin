import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { TriangleAlert } from 'lucide-react'
import { stockControlService } from '@/services/stockControlService'

/**
 * Shown on pages that report what customers owe: if the ledger, the orders and the stored balances
 * disagree for any customer, say so (and link to the check) instead of letting pages quietly differ.
 */
export function BalanceMismatchBanner() {
  const [count, setCount] = useState(0)
  useEffect(() => {
    let cancelled = false
    stockControlService.reconcileCustomers(true).then(r => { if (!cancelled) setCount(r.length) }).catch(() => {})
    return () => { cancelled = true }
  }, [])
  if (count === 0) return null
  return (
    <div role="status" className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-50 px-3 py-2 text-sm text-amber-900" data-testid="balance-mismatch-banner">
      <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>
        {count} customer{count === 1 ? "'s balances don't" : "s' balances don't"} agree between the ledger, their orders and their account, so totals here can differ from other pages.
      </span>
      <Link to="/accounting/checks" className="ml-auto shrink-0 font-medium underline underline-offset-2">Check balances</Link>
    </div>
  )
}

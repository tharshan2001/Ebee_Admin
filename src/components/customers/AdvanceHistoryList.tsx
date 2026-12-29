import { Loader2 } from 'lucide-react'
import { TablePager } from '@/components/finance/TablePager'
import { useServerPage } from '@/hooks/useServerPage'
import { formatDateTime } from '@/lib/date'
import { cn } from '@/lib/utils'
import { customerService } from '@/services/customerService'

const money = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/** Every advance a customer paid in or used, newest first, a page at a time. */
export function AdvanceHistoryList({ customerId }: { customerId: string }) {
  const { result, loading, failed, pager } = useServerPage(
    async (page, size) => ({ page: await customerService.getAdvanceHistory(customerId, page, size) }),
    customerId, "Couldn't load advance history", undefined, 5)
  const rows = result?.page.content ?? []

  if (loading) return <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground text-center py-6">{failed ? "Couldn't load advance history" : 'No advance transactions yet'}</p>
  }
  return (
    <div>
      <div className="max-h-[50vh] overflow-y-auto space-y-2 pb-2">
        {rows.map(tx => (
          <div key={tx.id} className="flex items-start justify-between p-3 rounded-lg border">
            <div className="space-y-0.5">
              <p className="text-sm font-medium">{tx.description}</p>
              <p className="text-xs text-muted-foreground">{formatDateTime(tx.createdAt)}</p>
            </div>
            <div className="text-right">
              <p className={cn('text-sm font-semibold tabular-nums', tx.amount >= 0 ? 'text-emerald-700' : 'text-destructive')}>
                {tx.amount >= 0 ? '+' : ''}{money(tx.amount)}
              </p>
              <p className="text-xs text-muted-foreground">Bal: {money(tx.balanceAfter)}</p>
            </div>
          </div>
        ))}
      </div>
      {pager.pages > 1 && <TablePager {...pager} />}
    </div>
  )
}

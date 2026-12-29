import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Coins, XCircle } from 'lucide-react'
import { CreditCardIcon, PlayIcon } from '@animateicons/react/lucide'
import { TablePager } from '@/components/finance/TablePager'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { useServerPage } from '@/hooks/useServerPage'
import { formatDate } from '@/lib/date'
import { commissionService, type CommissionResponse } from '@/services/commissionService'

const STATUS_BADGES: Record<string, { variant: "success" | "warning" | "error" | "info" | "neutral"; label: string }> = {
  CALCULATED: { variant: 'info', label: 'Calculated' },
  APPROVED: { variant: 'warning', label: 'Approved' },
  PROCESSING: { variant: 'info', label: 'Processing' },
  PAID: { variant: 'success', label: 'Paid' },
  REJECTED: { variant: 'error', label: 'Rejected' },
  CANCELLED: { variant: 'neutral', label: 'Cancelled' },
};

interface Props {
  /** null for the signed-in agent, who may only read. */
  agentId: string | null
  /** Goes up when something changed. */
  version: number
  busy: boolean
  onAction: (action: 'process' | 'pay' | 'reject', commission: CommissionResponse) => void
}

/** One agent's commissions, newest first, a page at a time. */
export function AgentCommissionHistory({ agentId, version, busy, onAction }: Props) {
  const [searchParams, setSearchParams] = useSearchParams()
  const { ref, result, loading, reload, pager } = useServerPage(
    async (page, size) => ({ page: await commissionService.getAgentPage(agentId, page, size) }),
    agentId ?? 'own', "Couldn't load commissions",
    {
      page: parseInt(searchParams.get('cp') || '1', 10) - 1,
      setPage: page => setSearchParams(prev => {
        const next = new URLSearchParams(prev)
        if (page > 0) next.set('cp', String(page + 1)); else next.delete('cp')
        return next
      }, { replace: true }),
    })

  useEffect(() => { if (version) reload() }, [version, reload])

  return (
    <>
      <div ref={ref} className="flex-1 overflow-y-auto min-h-0">
        <DataTable
            rows={(result?.page.content ?? []).map(c => ({ c, badge: STATUS_BADGES[c.status] ?? { variant: 'neutral' as const, label: c.status } }))}
            getRowKey={({ c }) => c.id}
            loading={loading}
            rowClassName={() => 'group has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50'}
            empty={<EmptyState icon={Coins} title="No commissions found for this agent" size="sm" />}
            columns={[
              { id: 'order', header: 'Order', className: 'tabular-nums',
                cell: ({ c }) => (
                  <>
                    {c.orderNumber}
                  </>
                ) },
              { id: 'order-amount', header: 'Order Amount', align: 'right', className: 'tabular-nums',
                cell: ({ c }) => (
                  <>
                    LKR {c.orderAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </>
                ) },
              { id: 'rate', header: 'Rate', align: 'right', className: 'tabular-nums',
                cell: ({ c }) => (
                  <>
                    {c.commissionRate}%
                  </>
                ) },
              { id: 'commission', header: 'Commission', align: 'right', className: 'tabular-nums font-medium',
                cell: ({ c }) => (
                  <>
                    LKR {c.commissionAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </>
                ) },
              { id: 'status', header: 'Status',
                cell: ({ badge }) => (
                  <>
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </>
                ) },
              { id: 'date', header: 'Date', className: 'text-xs',
                cell: ({ c }) => (
                  <>
                    {formatDate(c.createdAt)}
                  </>
                ) },
              { id: 'action', header: 'Action', align: 'right', width: 'w-24', hidden: !agentId,
                cell: ({ c }) => (
                  <>
                    <div className="flex items-center justify-end gap-0.5">
                      {c.status === 'CALCULATED' && (
                        <Button variant="ghost" size="sm" aria-label={`Reject commission for ${c.orderNumber}`} onClick={() => onAction('reject', c)} disabled={busy} className="h-auto flex-col gap-0.5 px-1.5 py-1">
                          <XCircle className="size-3.5 text-destructive" />
                          <span className="text-xs leading-none text-destructive font-medium">Reject</span>
                        </Button>
                      )}
                      {c.status === 'APPROVED' && (
                        <Button variant="ghost" size="sm" aria-label={`Mark commission for ${c.orderNumber} as processing`} onClick={() => onAction('process', c)} disabled={busy} className="h-auto flex-col gap-0.5 px-1.5 py-1">
                          <PlayIcon className="size-3.5 text-purple-600" />
                          <span className="text-xs leading-none text-purple-600 font-medium">Process</span>
                        </Button>
                      )}
                      {c.status === 'PROCESSING' && (
                        <Button variant="ghost" size="sm" aria-label={`Pay commission for ${c.orderNumber}`} onClick={() => onAction('pay', c)} disabled={busy} className="h-auto flex-col gap-0.5 px-1.5 py-1">
                          <CreditCardIcon className="size-3.5 text-emerald-700" />
                          <span className="text-xs leading-none text-emerald-700 font-medium">Pay</span>
                        </Button>
                      )}
                    </div>
                  </>
                ) },
            ]}
          />
      </div>
      <TablePager {...pager} />
    </>
  )
}

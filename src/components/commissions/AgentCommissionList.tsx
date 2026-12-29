import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { SearchIcon, UsersIcon } from '@animateicons/react/lucide'
import { TablePager } from '@/components/finance/TablePager'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { useDebounced } from '@/hooks/useDebounced'
import { useLiveSignal } from '@/hooks/useLiveSignal'
import { useServerPage } from '@/hooks/useServerPage'
import { agentService, type AgentResponse } from '@/services/agentService'

/** Every agent with what they sold and earned, a page at a time. */
export function AgentCommissionList({ onOpen }: { onOpen: (agent: AgentResponse) => void }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const search = searchParams.get('search') || ''
  const query = useDebounced(search.trim())
  const update = (changes: { search?: string; page?: number }) => setSearchParams(prev => {
    const next = new URLSearchParams(prev)
    if (changes.search !== undefined) { if (changes.search) next.set('search', changes.search); else next.delete('search') }
    if (changes.page) next.set('page', String(changes.page + 1)); else next.delete('page')
    return next
  }, { replace: true })

  const { ref, result, loading, reload, pager } = useServerPage(
    async (page, size) => ({ page: await agentService.getAllAgentsPaginated({ page, size, sort: 'createdAt,desc', search: query || undefined }) }),
    query, "Couldn't load agents",
    { page: parseInt(searchParams.get('page') || '1', 10) - 1, setPage: page => update({ page }) })
  const [counts, setCounts] = useState<Awaited<ReturnType<typeof agentService.getCounts>> | null>(null)
  const loadCounts = useCallback(() => { agentService.getCounts().then(setCounts).catch(() => {}) }, [])
  useEffect(loadCounts, [loadCounts])
  useLiveSignal('/topic/commissions', () => { reload(); loadCounts() })

  return (
    <>
      <div className="flex shrink-0 items-center gap-3 pb-3">
        <div className="relative flex-1 max-w-sm">
          <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input aria-label="Search by agent code or name" value={search} onChange={e => update({ search: e.target.value })}
            placeholder="Search by agent code or name..." className="pl-8 h-8 text-sm" />
        </div>
        {counts && (
          <p className="text-xs text-muted-foreground">
            {counts.total} agents · {counts.active} active · LKR {counts.totalCommission.toLocaleString(undefined, { minimumFractionDigits: 2 })} earned in total
          </p>
        )}
      </div>
      <div ref={ref} data-tour="commissions-breakdown" className="flex-1 overflow-y-auto min-h-0">
        <DataTable
            rows={result?.page.content ?? []}
            loading={loading}
            getRowKey={(agent) => agent.id}
            rowClassName={() => 'group has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50'}
            empty={<EmptyState icon={UsersIcon} title="No agents found" size="sm" />}
            columns={[
              { id: 'agent-code', header: 'Agent',
                cell: (agent) => (
                  <>
                    <p className="text-sm font-medium text-foreground">{agent.fullName || agent.agentCode}</p>
                    <p className="text-xs text-muted-foreground">{agent.agentCode}</p>
                  </>
                ) },
              { id: 'rate', header: 'Rate', align: 'right', className: 'tabular-nums',
                cell: (agent) => (
                  <>
                    {(agent.effectiveCommissionRate ?? agent.commissionRate)}%
                  </>
                ) },
              { id: 'total-sales', header: 'Total Sales', align: 'right', className: 'tabular-nums',
                cell: (agent) => (
                  <>
                    LKR {agent.totalSales.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </>
                ) },
              { id: 'total-commission', header: 'Total Commission', align: 'right', className: 'tabular-nums font-medium',
                cell: (agent) => (
                  <>
                    LKR {agent.totalCommission.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </>
                ) },
              { id: 'status', header: 'Status',
                cell: (agent) => (
                  <>
                    <Badge variant="outline" className={agent.isActive ? 'text-brand-green-deep border-brand-green/30' : 'text-muted-foreground border-gray-300'}>
                      {agent.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </>
                ) },
              { id: 'action', header: 'Action', align: 'right', width: 'w-16',
                cell: (agent) => (
                  <>
                    <div className="flex justify-end opacity-70 group-hover:opacity-100 transition-opacity">
                      <Button aria-label="Open history" variant="ghost" size="icon-sm" onClick={() => onOpen(agent)}>
                        <ArrowRight className="size-3.5" />
                      </Button>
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

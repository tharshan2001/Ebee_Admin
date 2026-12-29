import { useState, useEffect, useCallback } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { FileText, RefreshCw } from 'lucide-react'
import { PlusIcon, SearchIcon, UsersIcon, UserCheckIcon, UserXIcon, ExternalLinkIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { KpiStrip } from '@/components/ui/kpi-strip'
import { EmptyState } from '@/components/ui/empty-state'
import { DataTable } from '@/components/ui/data-table'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { TablePager } from '@/components/finance/TablePager'
import { useServerPage } from '@/hooks/useServerPage'
import { agentService, agentApplicationService, type AgentResponse } from '../services'
import AgentCreateModal from '../components/agents/AgentCreateModal'
import AgentCommissionDialog from '../components/agents/AgentCommissionDialog'
import AgentEditModal from '../components/agents/AgentEditModal'

type StatusFilter = 'all' | 'active' | 'suspended'

export default function Agents() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const search = searchParams.get('search') || ''
  const currentPage = parseInt(searchParams.get('page') || '1', 10)
  const status: StatusFilter = searchParams.get('status') === 'active' ? 'active' : searchParams.get('status') === 'suspended' ? 'suspended' : 'all'
  const mode = searchParams.get('mode')
  const agentIdParam = searchParams.get('agentId')

  const [pendingApplications, setPendingApplications] = useState<number | null>(null)
  const [selectedAgent, setSelectedAgent] = useState<AgentResponse | null>(null)
  const [searchInput, setSearchInput] = useState(search)

  const updateSearchParams = useCallback((updates: Record<string, string | undefined>) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      for (const [key, value] of Object.entries(updates)) {
        if (value === undefined || value === '') next.delete(key)
        else next.set(key, value)
      }
      return next
    }, { replace: true })
  }, [setSearchParams])

  const { ref, result, loading, failed: error, reload, pager } = useServerPage(
    async (page, size) => ({ page: await agentService.getAllAgentsPaginated({
      page, size, sort: 'createdAt,desc', search: search || undefined, active: status === 'all' ? undefined : status === 'active',
    }) }),
    `${search}|${status}`, "Couldn't load agents",
    { page: currentPage - 1, setPage: page => updateSearchParams({ page: page > 0 ? String(page + 1) : undefined }) })
  const [counts, setCounts] = useState<Awaited<ReturnType<typeof agentService.getCounts>> | null>(null)
  const loadCounts = useCallback(() => { agentService.getCounts().then(setCounts).catch(() => {}) }, [])
  useEffect(loadCounts, [loadCounts])
  const refresh = () => { reload(); loadCounts() }

  useEffect(() => {
    let cancelled = false
    agentApplicationService.getPage(0, 1)
      .then(list => { if (!cancelled) setPendingApplications(list.totalElements) })
      .catch(() => { if (!cancelled) setPendingApplications(null) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    if (agentIdParam && mode && mode !== 'create') {
      agentService.getAgentById(agentIdParam)
        .then(a => { if (!cancelled) setSelectedAgent(a) })
        .catch(() => { if (!cancelled) setSelectedAgent(null) })
    } else {
      Promise.resolve().then(() => { if (!cancelled) setSelectedAgent(null) })
    }
    return () => { cancelled = true }
  }, [agentIdParam, mode])

  useEffect(() => {
    const timer = setTimeout(() => {
      // Someone who has already clicked through to another page must not be pulled back here.
      if (window.location.pathname !== '/agents') return
      if (searchInput !== search) updateSearchParams({ search: searchInput || undefined, page: undefined })
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput, search, updateSearchParams])

  const filtersOn = searchInput.trim() !== '' || status !== 'all'

  const buildListParams = () => {
    const p = new URLSearchParams()
    if (search) p.set('search', search)
    if (status !== 'all') p.set('status', status)
    if (currentPage > 1) p.set('page', String(currentPage))
    return p.toString()
  }

  const openCreate = () => navigate(`/agents?mode=create&${buildListParams()}`)
  const closeModal = () => navigate(`/agents?${buildListParams()}`)
  const viewAgent = (agent: AgentResponse) => navigate(`/agents/${agent.id}`)
  const setStatus = (next: StatusFilter) => updateSearchParams({ status: next === 'all' || next === status ? undefined : next, page: undefined })
  const clearFilters = () => { setSearchInput(''); updateSearchParams({ search: undefined, status: undefined, page: undefined }) }

  const showCreateModal = mode === 'create'
  const showEditModal = mode === 'edit' && !!selectedAgent
  const showCommissionDialog = mode === 'commission' && !!selectedAgent

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="shrink-0 pb-4 space-y-3 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="relative max-w-xs flex-1">
            <SearchIcon className="absolute left-2.5 top-1/2 w-3.5 h-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              aria-label="Search agents"
              placeholder="Search name, code, phone or NIC..."
              className="w-full pl-8 h-8 text-sm"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <Button variant="outline" onClick={() => navigate('/agent-applications')}>
            <FileText className="h-4 w-4" />
            Applications
            {pendingApplications != null && pendingApplications > 0 && (
              <span className="ml-0.5 rounded-full bg-primary px-1.5 text-xs font-medium tabular-nums text-primary-foreground">{pendingApplications}</span>
            )}
          </Button>
          <Button onClick={openCreate} className="ml-auto">
            <PlusIcon className="h-4 w-4" />
            Add agent
          </Button>
        </div>

        <KpiStrip items={[
          {
            label: 'All agents', value: counts?.total ?? '—', icon: UsersIcon, tone: 'info',
            onClick: () => updateSearchParams({ status: undefined, page: undefined }), pressed: status === 'all',
          },
          {
            label: 'Active', value: counts?.active ?? '—', icon: UserCheckIcon, tone: 'success',
            onClick: () => setStatus('active'), pressed: status === 'active',
          },
          {
            label: 'Suspended', value: counts?.suspended ?? '—', icon: UserXIcon, tone: 'danger',
            onClick: () => setStatus('suspended'), pressed: status === 'suspended',
          },
        ]} />
      </div>

      <div ref={ref} className="flex-1 overflow-y-auto min-h-0">
        {error && !loading && (
          <div role="alert" className="m-4 flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
            <span className="text-destructive">Couldn't load agents.</span>
            <Button variant="outline" size="sm" onClick={refresh}>
              <RefreshCw className="h-3.5 w-3.5" /> Try again
            </Button>
          </div>
        )}
        <DataTable
          rows={result?.page.content ?? []}
          getRowKey={(agent) => agent.id}
          onRowClick={viewAgent}
          loading={loading}
          empty={
            <div className="rounded-xl border border-border/50">
              <EmptyState
                icon={UsersIcon}
                title={error ? 'No agents to show' : filtersOn ? 'No agents match' : 'No agents yet'}
                size="sm"
                action={filtersOn && !error ? <Button variant="outline" size="sm" onClick={clearFilters}>Clear search and filters</Button> : undefined}
              />
            </div>
          }
          columns={[
            {
              id: 'agent', header: 'Agent',
              cell: (agent) => (
                <div className="flex items-center gap-3">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="bg-brand-green/20 text-brand-green-deep text-xs font-medium">
                      {agent.firstName?.[0] || agent.agentCode[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate text-foreground">{agent.fullName || agent.agentCode}</p>
                    <p className="truncate text-xs text-muted-foreground">{agent.email}</p>
                  </div>
                </div>
              ),
            },
            { id: 'code', header: 'Code', className: 'tabular-nums', cell: (agent) => agent.agentCode },
            { id: 'phone', header: 'Phone', cell: (agent) => agent.phoneNumber || <span className="text-muted-foreground">Not set</span> },
            { id: 'district', header: 'District', cell: (agent) => agent.district || <span className="text-muted-foreground">Not set</span> },
            {
              id: 'commission', header: 'Commission',
              cell: (agent) => (
                <>
                  <span className="tabular-nums">{agent.effectiveCommissionRate ?? agent.commissionRate}%</span>
                  {agent.commissionType === 'PERFORMANCE' && <span className="ml-1.5 text-xs text-muted-foreground">performance-based</span>}
                </>
              ),
            },
            {
              id: 'status', header: 'Status',
              cell: (agent) => (
                <Badge variant="outline" className={agent.isActive ? 'border-brand-green/30 text-brand-green-deep' : 'border-destructive/30 text-destructive'}>
                  {agent.isActive ? 'Active' : 'Suspended'}
                </Badge>
              ),
            },
            {
              id: 'open', header: 'Open', srOnlyHeader: true, align: 'right',
              cell: (agent) => (
                <Button variant="ghost" size="icon-sm" aria-label={`Open ${agent.fullName || agent.agentCode}`} onClick={() => viewAgent(agent)}>
                  <ExternalLinkIcon className="size-3.5" />
                </Button>
              ),
            },
          ]}
        />
      </div>

      <TablePager {...pager} />

      {showCreateModal && (
        <AgentCreateModal isOpen={true} onClose={closeModal} onSuccess={() => { refresh(); closeModal() }} />
      )}
      {showEditModal && selectedAgent && (
        <AgentEditModal isOpen={true} onClose={closeModal} onSuccess={() => { refresh(); closeModal() }} agent={selectedAgent} />
      )}
      {showCommissionDialog && selectedAgent && (
        <AgentCommissionDialog isOpen={true} onClose={closeModal} agent={selectedAgent} onUpdate={() => { refresh(); closeModal() }} />
      )}
    </div>
  )
}

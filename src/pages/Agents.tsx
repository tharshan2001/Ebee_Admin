import { useState, useEffect, useCallback, useMemo } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { FileText, RefreshCw } from 'lucide-react'
import { PlusIcon, SearchIcon, ChevronLeftIcon, ChevronRightIcon, UsersIcon, UserCheckIcon, UserXIcon, ExternalLinkIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { KpiStrip } from '@/components/ui/kpi-strip'
import { EmptyState } from '@/components/ui/empty-state'
import { DataTable } from '@/components/ui/data-table'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { agentService, agentApplicationService, type AgentResponse } from '../services'
import AgentCreateModal from '../components/agents/AgentCreateModal'
import AgentCommissionDialog from '../components/agents/AgentCommissionDialog'
import AgentEditModal from '../components/agents/AgentEditModal'

const ITEMS_PER_PAGE = 10
/** The list endpoint caps a page at 200. Agents are few, so one load serves search, filter and counts. */
const LOAD_SIZE = 200

type StatusFilter = 'all' | 'active' | 'suspended'

export default function Agents() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const search = searchParams.get('search') || ''
  const currentPage = parseInt(searchParams.get('page') || '1', 10)
  const status: StatusFilter = searchParams.get('status') === 'active' ? 'active' : searchParams.get('status') === 'suspended' ? 'suspended' : 'all'
  const mode = searchParams.get('mode')
  const agentIdParam = searchParams.get('agentId')

  const [agents, setAgents] = useState<AgentResponse[]>([])
  const [totalOnServer, setTotalOnServer] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [reloadToken, setReloadToken] = useState(0)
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

  useEffect(() => {
    let cancelled = false
    agentService.getAllAgentsPaginated({ page: 0, size: LOAD_SIZE })
      .then(res => {
        if (cancelled) return
        setAgents(res.content)
        setTotalOnServer(res.totalElements)
        setError(false)
      })
      .catch(err => {
        if (cancelled) return
        setError(true)
        toast.error("Couldn't load agents")
        console.error(err)
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [reloadToken])

  useEffect(() => {
    let cancelled = false
    agentApplicationService.getAll()
      .then(list => { if (!cancelled) setPendingApplications(list.length) })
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

  const counts = useMemo(() => {
    const active = agents.filter(a => a.isActive).length
    return { all: agents.length, active, suspended: agents.length - active }
  }, [agents])

  const filtered = useMemo(() => {
    const q = searchInput.trim().toLowerCase()
    return agents.filter(a => {
      if (status === 'active' && !a.isActive) return false
      if (status === 'suspended' && a.isActive) return false
      if (!q) return true
      return [a.fullName, a.firstName, a.lastName, a.agentCode, a.phoneNumber, a.nicNumber, a.email, a.district]
        .some(v => v?.toLowerCase().includes(q))
    })
  }, [agents, searchInput, status])

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE))
  const page = Math.min(Math.max(currentPage, 1), totalPages)
  const pageRows = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE)
  const filtersOn = searchInput.trim() !== '' || status !== 'all'

  const buildListParams = () => {
    const p = new URLSearchParams()
    if (search) p.set('search', search)
    if (status !== 'all') p.set('status', status)
    if (page > 1) p.set('page', String(page))
    return p.toString()
  }

  const openCreate = () => navigate(`/agents?mode=create&${buildListParams()}`)
  const closeModal = () => navigate(`/agents?${buildListParams()}`)
  const viewAgent = (agent: AgentResponse) => navigate(`/agents/${agent.id}`)
  const setStatus = (next: StatusFilter) => updateSearchParams({ status: next === 'all' || next === status ? undefined : next, page: undefined })
  const setAgentPage = (p: number) => updateSearchParams({ page: p > 1 ? String(p) : undefined })
  const clearFilters = () => { setSearchInput(''); updateSearchParams({ search: undefined, status: undefined, page: undefined }) }

  const getPageNumbers = () => {
    const pages: (number | string)[] = []
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i)
    } else {
      pages.push(1)
      if (page > 3) pages.push('...')
      for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i)
      if (page < totalPages - 2) pages.push('...')
      pages.push(totalPages)
    }
    return pages
  }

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
            label: 'All agents', value: error ? '—' : counts.all, icon: UsersIcon, tone: 'info',
            onClick: () => updateSearchParams({ status: undefined, page: undefined }), pressed: status === 'all',
          },
          {
            label: 'Active', value: error ? '—' : counts.active, icon: UserCheckIcon, tone: 'success',
            onClick: () => setStatus('active'), pressed: status === 'active',
          },
          {
            label: 'Suspended', value: error ? '—' : counts.suspended, icon: UserXIcon, tone: 'danger',
            onClick: () => setStatus('suspended'), pressed: status === 'suspended',
          },
        ]} />
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        {error && !loading && (
          <div role="alert" className="m-4 flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
            <span className="text-destructive">Couldn't load agents.</span>
            <Button variant="outline" size="sm" onClick={() => { setLoading(true); setReloadToken(t => t + 1) }}>
              <RefreshCw className="h-3.5 w-3.5" /> Try again
            </Button>
          </div>
        )}
        <DataTable
          rows={pageRows}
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
        {totalOnServer > agents.length && (
          <p className="px-4 py-2 text-xs text-muted-foreground">Showing the first {agents.length} of {totalOnServer} agents. Narrow the search to find the rest.</p>
        )}
      </div>

      {!loading && filtered.length > 0 && (
        <div className="shrink-0 border-t border-border py-3 pr-12 flex items-center justify-between text-sm text-muted-foreground">
          <p>
            Showing {(page - 1) * ITEMS_PER_PAGE + 1}&ndash;{Math.min(page * ITEMS_PER_PAGE, filtered.length)} of {filtered.length} {filtersOn ? 'matching agents' : 'agents'}
          </p>
          {totalPages > 1 && (
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" className="h-8" disabled={page === 1} onClick={() => setAgentPage(page - 1)}>
                <ChevronLeftIcon className="size-4" /> Previous
              </Button>
              {getPageNumbers().map((p, i) =>
                typeof p === 'string' ? (
                  <span key={`ellipsis-${i}`} className="px-1 text-muted-foreground">...</span>
                ) : (
                  <Button key={p} variant={p === page ? 'default' : 'outline'} size="sm" className="min-w-9 h-8 text-xs" onClick={() => setAgentPage(p)}>
                    {p}
                  </Button>
                )
              )}
              <Button variant="outline" size="sm" className="h-8" disabled={page >= totalPages} onClick={() => setAgentPage(page + 1)}>
                Next <ChevronRightIcon className="size-4" />
              </Button>
            </div>
          )}
        </div>
      )}

      {showCreateModal && (
        <AgentCreateModal isOpen={true} onClose={closeModal} onSuccess={() => { setReloadToken(t => t + 1); closeModal() }} />
      )}
      {showEditModal && selectedAgent && (
        <AgentEditModal isOpen={true} onClose={closeModal} onSuccess={(updated) => { setAgents(prev => prev.map(a => a.id === updated.id ? updated : a)); closeModal() }} agent={selectedAgent} />
      )}
      {showCommissionDialog && selectedAgent && (
        <AgentCommissionDialog isOpen={true} onClose={closeModal} agent={selectedAgent} onUpdate={(updated) => { setAgents(prev => prev.map(a => a.id === updated.id ? updated : a)); closeModal() }} />
      )}
    </div>
  )
}

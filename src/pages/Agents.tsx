import { useState, useEffect } from 'react'
import { Plus, Search, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Users, UserCheck, UserX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { agentService, type AgentResponse } from '../services'
import AgentCreateModal from '../components/agents/AgentCreateModal'
import AgentCommissionDialog from '../components/agents/AgentCommissionDialog'

const ITEMS_PER_PAGE = 10

export default function Agents() {
  const [agents, setAgents] = useState<AgentResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expandedAgent, setExpandedAgent] = useState<string | null>(null)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [commissionDialogAgent, setCommissionDialogAgent] = useState<AgentResponse | null>(null)
  const [search, setSearch] = useState('')
  const [currentPage, setCurrentPage] = useState(1)

  useEffect(() => {
    fetchAgents()
  }, [])

  const fetchAgents = async () => {
    try {
      setLoading(true)
      const data = await agentService.getAllAgents()
      setAgents(data)
    } catch (err) {
      setError('Failed to load agents')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const toggleExpand = (id: string) => {
    setExpandedAgent(expandedAgent === id ? null : id)
  }

  const filteredAgents = agents.filter((a) => {
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return (
      a.agentCode.toLowerCase().includes(q) ||
      a.fullName.toLowerCase().includes(q) ||
      a.firstName.toLowerCase().includes(q) ||
      a.lastName.toLowerCase().includes(q) ||
      a.phoneNumber?.toLowerCase().includes(q) ||
      a.nicNumber?.toLowerCase().includes(q) ||
      a.district?.toLowerCase().includes(q)
    )
  })

  const totalPages = Math.ceil(filteredAgents.length / ITEMS_PER_PAGE)
  const paginatedAgents = filteredAgents.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  )

  const totalActive = agents.filter(a => a.isActive).length
  const totalSuspended = agents.filter(a => !a.isActive).length

  const getPageNumbers = () => {
    const pages: (number | string)[] = []
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i)
    } else {
      pages.push(1)
      if (currentPage > 3) pages.push('...')
      const start = Math.max(2, currentPage - 1)
      const end = Math.min(totalPages - 1, currentPage + 1)
      for (let i = start; i <= end; i++) pages.push(i)
      if (currentPage < totalPages - 2) pages.push('...')
      pages.push(totalPages)
    }
    return pages
  }

  if (loading) return <div className="p-8 text-center text-muted-foreground">Loading agents...</div>
  if (error) return <div className="p-8 text-center text-destructive">{error}</div>

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="shrink-0 pb-4 space-y-4 bg-background">
        <div className="flex items-center justify-between">

          <Button
            variant="outline"
            onClick={() => setIsCreateModalOpen(true)}
            className="ml-auto"
          >
            <Plus className="h-4 w-4" />
            Add Agent
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2">
                <Users className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Agents</p>
                <p className="text-2xl font-semibold tabular-nums">{agents.length}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="rounded-lg bg-emerald-500/10 p-2">
                <UserCheck className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Active</p>
                <p className="text-2xl font-semibold tabular-nums">{totalActive}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="rounded-lg bg-destructive/10 p-2">
                <UserX className="h-5 w-5 text-destructive" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Suspended</p>
                <p className="text-2xl font-semibold tabular-nums">{totalSuspended}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search by code, phone, or NIC..."
            className="w-full pl-10"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setCurrentPage(1) }}
          />
        </div>
      </div>

      {/* Table area */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Agent Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>District</TableHead>
                  <TableHead>NIC</TableHead>
                  <TableHead>Commission</TableHead>
                  <TableHead>Sales</TableHead>
                  <TableHead>Bank</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedAgents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={10} className="h-32 text-center text-muted-foreground">
                      No agents found
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedAgents.map((agent) => (
                    <TableRow key={agent.id}>
                      <TableCell className="pl-4 sm:pl-6 lg:pl-8">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8">
                            <AvatarFallback className="bg-primary text-xs text-primary-foreground">
                              {agent.firstName?.[0] || agent.agentCode[0]}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="text-foreground">{agent.fullName || agent.agentCode}</p>
                            <p className="text-xs text-muted-foreground">{agent.firstName} {agent.lastName}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="tabular-nums text-muted-foreground">
                        {agent.agentCode}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {agent.phoneNumber || '-'}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {agent.district || '-'}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {agent.nicNumber || '-'}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <Badge variant="secondary">
                            {agent.commissionRate}%
                          </Badge>
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5 font-normal text-muted-foreground">
                            {agent.commissionType}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell className="tabular-nums text-foreground">
                        LKR {agent.totalSales?.toLocaleString() || '0'}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {agent.bankName ? (
                          <div>
                            <p className="text-xs">{agent.bankName}</p>
                            <p className="text-xs text-muted-foreground">{agent.bankAccountNumber || ''}</p>
                          </div>
                        ) : '-'}
                      </TableCell>
                      <TableCell>
                        <Badge variant={agent.isActive ? 'default' : 'destructive'} className={agent.isActive ? 'bg-emerald-500/10 text-emerald-600' : ''}>
                          {agent.isActive ? 'active' : 'suspended'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <button
                          onClick={() => toggleExpand(agent.id)}
                          className="text-primary hover:text-primary/80"
                        >
                          {expandedAgent === agent.id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        </button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
              {/* Expandable detail rows (rendered outside TableBody hack) */}
            </Table>
          </CardContent>
        </Card>

        {/* Expandable details */}
        {paginatedAgents.map((agent) =>
          expandedAgent === agent.id && (
            <Card key={`${agent.id}-details`} className="mt-0 rounded-t-none border-t-0">
              <CardContent className="p-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-lg border border-border p-4">
                    <p className="text-sm text-muted-foreground">NIC Information</p>
                    <p className="mt-1 text-sm text-foreground">{agent.nicNumber || 'Not provided'}</p>
                    {agent.address && <p className="text-xs text-muted-foreground mt-1">Address: {agent.address}</p>}
                    {agent.district && <p className="text-xs text-muted-foreground">District: {agent.district}</p>}
                    {agent.nicDocumentUrl && (
                      <a href={agent.nicDocumentUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs text-primary hover:underline">
                        View NIC Document ({agent.nicDocumentName})
                      </a>
                    )}
                  </div>

                  <div className="rounded-lg border border-border p-4">
                    <p className="text-sm text-muted-foreground">Bank Information</p>
                    <p className="mt-1 text-sm text-foreground">{agent.bankName || 'Not provided'}</p>
                    <p className="text-xs text-muted-foreground">Account: {agent.bankAccountNumber || '-'}</p>
                    <p className="text-xs text-muted-foreground">Branch: {agent.bankBranch || '-'}</p>
                    {agent.bankPassbookDocumentUrl && (
                      <a href={agent.bankPassbookDocumentUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs text-primary hover:underline">
                        View Passbook ({agent.bankPassbookDocumentName})
                      </a>
                    )}
                  </div>

                  <div className="rounded-lg border border-border p-4">
                    <p className="text-sm text-muted-foreground">Commission Details</p>
                    <p className="mt-1 text-sm text-foreground">Rate: {agent.commissionRate}%</p>
                    <p className="text-xs text-muted-foreground">Total Earned: LKR {agent.totalCommission?.toLocaleString() || '0'}</p>
                    <p className="text-xs text-muted-foreground">Total Sales: LKR {agent.totalSales?.toLocaleString() || '0'}</p>
                    <p className="text-xs text-muted-foreground">Created: {new Date(agent.createdAt).toLocaleDateString()}</p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-3 w-full"
                      onClick={() => setCommissionDialogAgent(agent)}
                    >
                      Edit Commission
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        )}

        {/* Pagination */}
        {filteredAgents.length > 0 && (
          <div className="flex items-center justify-between px-2 py-4">
            <p className="text-sm text-muted-foreground">
              Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1}&ndash;{Math.min(currentPage * ITEMS_PER_PAGE, filteredAgents.length)} of {filteredAgents.length} agents
            </p>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              {getPageNumbers().map((page, i) =>
                typeof page === 'string' ? (
                  <span key={`ellipsis-${i}`} className="px-1 text-muted-foreground">...</span>
                ) : (
                  <Button
                    key={page}
                    variant={page === currentPage ? 'default' : 'outline'}
                    size="icon"
                    className="h-8 w-8 text-xs"
                    onClick={() => setCurrentPage(page)}
                  >
                    {page}
                  </Button>
                )
              )}
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Create Agent Modal */}
      <AgentCreateModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={fetchAgents}
      />

      {/* Commission Dialog */}
      {commissionDialogAgent && (
        <AgentCommissionDialog
          isOpen={commissionDialogAgent !== null}
          onClose={() => setCommissionDialogAgent(null)}
          agent={commissionDialogAgent}
          onUpdate={(updated) => {
            setAgents(prev => prev.map(a => a.id === updated.id ? updated : a))
            setCommissionDialogAgent(null)
          }}
        />
      )}
    </div>
  )
}

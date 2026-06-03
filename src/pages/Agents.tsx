import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { Plus, Search, ChevronLeft, ChevronRight, Users, UserCheck, UserX, ExternalLink, X, User, MapPin, Building, Banknote, Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { agentService, type AgentResponse } from '../services'
import AgentCreateModal from '../components/agents/AgentCreateModal'
import AgentCommissionDialog from '../components/agents/AgentCommissionDialog'
import AgentEditModal from '../components/agents/AgentEditModal'

const ITEMS_PER_PAGE = 10

export default function Agents() {
  const [agents, setAgents] = useState<AgentResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [viewingAgent, setViewingAgent] = useState<AgentResponse | null>(null)
  const [editAgent, setEditAgent] = useState<AgentResponse | null>(null)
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
                          onClick={() => setViewingAgent(agent)}
                          className="text-primary hover:text-primary/80"
                        >
                          <ExternalLink className="h-4 w-4" />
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

        </div>

        {/* Pagination */}
        {filteredAgents.length > 0 && (
          <div className="shrink-0 bg-background pt-3 pb-1 flex items-center justify-between text-sm text-muted-foreground">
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

      {/* View Agent Dialog */}
      <Dialog open={!!viewingAgent} onOpenChange={(open) => { if (!open) setViewingAgent(null); }}>
        <DialogContent className="sm:max-w-3xl p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-3 border-b border-border">
            <div>
              <DialogTitle className="text-base">{viewingAgent?.fullName || viewingAgent?.agentCode}</DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Code: {viewingAgent?.agentCode}</p>
            </div>
            <Button variant="ghost" size="icon" className="size-7" onClick={() => setViewingAgent(null)}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          {viewingAgent && (
            <div className="px-6 py-4 space-y-3 max-h-[70vh] overflow-y-auto">
              {/* Personal Information */}
              <section>
                <div className="flex items-center gap-2 mb-2">
                  <User className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Personal Information</span>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Email:</span>
                    <span className="font-medium text-right">{viewingAgent.email}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Phone:</span>
                    <span className="font-medium text-right">{viewingAgent.phoneNumber || '-'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">First Name:</span>
                    <span className="font-medium text-right">{viewingAgent.firstName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Last Name:</span>
                    <span className="font-medium text-right">{viewingAgent.lastName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Status:</span>
                    <span className="font-medium text-right">
                      <Badge variant={viewingAgent.isActive ? 'default' : 'destructive'} className={viewingAgent.isActive ? 'bg-emerald-500/10 text-emerald-600' : ''}>
                        {viewingAgent.isActive ? 'Active' : 'Suspended'}
                      </Badge>
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">User Status:</span>
                    <span className="font-medium text-right">{viewingAgent.userStatus}</span>
                  </div>
                </div>
              </section>

              <Separator />

              {/* Identity & Address */}
              <section>
                <div className="flex items-center gap-2 mb-2">
                  <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Identity &amp; Address</span>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">NIC Number:</span>
                    <span className="font-medium text-right">{viewingAgent.nicNumber || '-'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">District:</span>
                    <span className="font-medium text-right">{viewingAgent.district}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Address:</span>
                    <span className="font-medium text-right max-w-[200px] truncate" title={viewingAgent.address || ''}>{viewingAgent.address || '-'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">NIC Document:</span>
                    <span className="font-medium text-right">
                      {viewingAgent.nicDocumentUrl ? (
                        <a href={viewingAgent.nicDocumentUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                          {viewingAgent.nicDocumentName || 'View'}
                        </a>
                      ) : '-'}
                    </span>
                  </div>
                </div>
              </section>

              <Separator />

              {/* Bank Information */}
              <section>
                <div className="flex items-center gap-2 mb-2">
                  <Building className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Bank Information</span>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Bank Name:</span>
                    <span className="font-medium text-right">{viewingAgent.bankName || '-'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Account Number:</span>
                    <span className="font-medium text-right">{viewingAgent.bankAccountNumber || '-'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Branch:</span>
                    <span className="font-medium text-right">{viewingAgent.bankBranch || '-'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Passbook:</span>
                    <span className="font-medium text-right">
                      {viewingAgent.bankPassbookDocumentUrl ? (
                        <a href={viewingAgent.bankPassbookDocumentUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                          {viewingAgent.bankPassbookDocumentName || 'View'}
                        </a>
                      ) : '-'}
                    </span>
                  </div>
                </div>
              </section>

              <Separator />

              {/* Commission Details */}
              <section>
                <div className="flex items-center gap-2 mb-2">
                  <Banknote className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Commission Details</span>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Commission Rate:</span>
                    <span className="font-medium text-right">{viewingAgent.commissionRate}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Commission Type:</span>
                    <span className="font-medium text-right">{viewingAgent.commissionType}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Earned:</span>
                    <span className="font-medium text-right">LKR {viewingAgent.totalCommission?.toLocaleString() || '0'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Sales:</span>
                    <span className="font-medium text-right">LKR {viewingAgent.totalSales?.toLocaleString() || '0'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Created:</span>
                    <span className="font-medium text-right">{new Date(viewingAgent.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
              </section>

              <div className="flex gap-2 pt-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => { setEditAgent(viewingAgent); setViewingAgent(null); }}
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => { setCommissionDialogAgent(viewingAgent); setViewingAgent(null); }}
                >
                  Edit Commission
                </Button>
                {viewingAgent.isActive ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive border-destructive/30 hover:bg-destructive/10"
                    onClick={async () => {
                      if (!window.confirm(`Deactivate agent ${viewingAgent.agentCode}?`)) return
                      try {
                        const updated = await agentService.deactivateAgent(viewingAgent.id)
                        setAgents(prev => prev.map(a => a.id === updated.id ? updated : a))
                        setViewingAgent(updated)
                        toast.success(`${updated.agentCode} deactivated`)
                      } catch {
                        toast.error('Failed to deactivate agent')
                      }
                    }}
                  >
                    Deactivate
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-emerald-600 border-emerald-600/30 hover:bg-emerald-500/10"
                    onClick={async () => {
                      if (!window.confirm(`Activate agent ${viewingAgent.agentCode}?`)) return
                      try {
                        const updated = await agentService.activateAgent(viewingAgent.id)
                        setAgents(prev => prev.map(a => a.id === updated.id ? updated : a))
                        setViewingAgent(updated)
                        toast.success(`${updated.agentCode} activated`)
                      } catch {
                        toast.error('Failed to activate agent')
                      }
                    }}
                  >
                    Activate
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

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

      {/* Edit Agent Modal */}
      {editAgent && (
        <AgentEditModal
          isOpen={editAgent !== null}
          onClose={() => setEditAgent(null)}
          agent={editAgent}
          onSuccess={(updated) => {
            setAgents(prev => prev.map(a => a.id === updated.id ? updated : a))
            setEditAgent(null)
          }}
        />
      )}
    </div>
  )
}

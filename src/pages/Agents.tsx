import { useState, useEffect, useCallback } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { Building, Banknote, Pencil, FileText } from 'lucide-react'
import { PlusIcon, SearchIcon, ChevronLeftIcon, ChevronRightIcon, UsersIcon, UserCheckIcon, UserXIcon, ExternalLinkIcon, XIcon, UserIcon, MapPinIcon, KeyRoundIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { MetricCard } from '@/components/ui/metric-card'
import { KpiSquircleIcon } from '@/components/dashboard/KpiSquircleIcon'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableHeader , TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { SkeletonStat, SkeletonTable } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog'
import { agentService, type AgentResponse } from '../services'
import AgentCreateModal from '../components/agents/AgentCreateModal'
import AgentCommissionDialog from '../components/agents/AgentCommissionDialog'
import AgentEditModal from '../components/agents/AgentEditModal'
import { motion, useReducedMotion } from 'motion/react'
import { staggerContainer } from '../lib/animation'

const ITEMS_PER_PAGE = 10

export default function Agents() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const search = searchParams.get('search') || ''
  const currentPage = parseInt(searchParams.get('page') || '1', 10)
  const mode = searchParams.get('mode')
  const agentIdParam = searchParams.get('agentId')

  const [agents, setAgents] = useState<AgentResponse[]>([])
  const [totalElements, setTotalElements] = useState(0)
  const [totalPagesState, setTotalPagesState] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedAgent, setSelectedAgent] = useState<AgentResponse | null>(null)

  const updateSearchParams = useCallback((updates: Record<string, string | undefined>) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      for (const [key, value] of Object.entries(updates)) {
        if (value === undefined || value === '') {
          next.delete(key)
        } else {
          next.set(key, value)
        }
      }
      return next
    }, { replace: true })
  }, [setSearchParams])

  const fetchAgents = useCallback(async (p: number, s: string) => {
    try {
      setLoading(true)
      const res = await agentService.getAllAgentsPaginated({
        page: p - 1,
        size: ITEMS_PER_PAGE,
        search: s || undefined,
      })
      setAgents(res.content)
      setTotalElements(res.totalElements)
      setTotalPagesState(res.totalPages)
    } catch (err) {
      setError('Failed to load agents')
      toast.error('Could not load agents.')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAgents(currentPage, search) // eslint-disable-line react-hooks/set-state-in-effect
  }, [currentPage, search, fetchAgents])

  const fetchAgentById = async (id: string) => {
    try {
      const agent = await agentService.getAgentById(id)
      setSelectedAgent(agent)
    } catch {
      setSelectedAgent(null)
    }
  }

  useEffect(() => {
    if (agentIdParam && mode && mode !== 'create') {
      fetchAgentById(agentIdParam) // eslint-disable-line react-hooks/set-state-in-effect
    } else {
      setSelectedAgent(null)
    }
  }, [agentIdParam, mode])

  const buildListParams = () => {
    const p = new URLSearchParams()
    if (search) p.set('search', search)
    if (currentPage > 1) p.set('page', String(currentPage))
    return p.toString()
  }

  const viewAgent = (agent: AgentResponse) => {
    navigate(`/agents?mode=view&agentId=${agent.id}&${buildListParams()}`)
  }

  const openCreate = () => {
    navigate(`/agents?mode=create&${buildListParams()}`)
  }

  const openEdit = () => {
    if (!selectedAgent) return
    navigate(`/agents?mode=edit&agentId=${selectedAgent.id}&${buildListParams()}`)
  }

  const openCommission = () => {
    if (!selectedAgent) return
    navigate(`/agents?mode=commission&agentId=${selectedAgent.id}&${buildListParams()}`)
  }

  const closeModal = () => {
    navigate(`/agents?${buildListParams()}`)
  }

  const handleSearchChange = (value: string) => {
    updateSearchParams({ search: value || undefined, page: undefined })
  }

  const setAgentPage = (page: number) => {
    updateSearchParams({ page: page > 1 ? String(page) : undefined })
  }

  const totalActive = agents.filter(a => a.isActive).length
  const totalSuspended = agents.filter(a => !a.isActive).length

  const getPageNumbers = () => {
    const pages: (number | string)[] = []
    if (totalPagesState <= 7) {
      for (let i = 1; i <= totalPagesState; i++) pages.push(i)
    } else {
      pages.push(1)
      if (currentPage > 3) pages.push('...')
      const start = Math.max(2, currentPage - 1)
      const end = Math.min(totalPagesState - 1, currentPage + 1)
      for (let i = start; i <= end; i++) pages.push(i)
      if (currentPage < totalPagesState - 2) pages.push('...')
      pages.push(totalPagesState)
    }
    return pages
  }

  const showCreateModal = mode === 'create'
  const showViewDialog = mode === 'view' && !!selectedAgent
  const [agentConfirm, setAgentConfirm] = useState<{ action: 'reset-password' | 'activate' | 'deactivate'; agent: AgentResponse } | null>(null)
  const showEditModal = mode === 'edit' && !!selectedAgent
  const showCommissionDialog = mode === 'commission' && !!selectedAgent

  if (loading) return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <SkeletonStat /><SkeletonStat /><SkeletonStat />
      </div>
      <SkeletonTable rows={8} />
    </div>
  )
  if (error) return <div className="p-8 text-center text-destructive">{error}</div>

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="shrink-0 pb-4 space-y-3 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="relative max-w-xs">
            <SearchIcon className="absolute left-2.5 top-1/2 w-3.5 h-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search by code, phone, or NIC..."
              className="w-full pl-8 h-8 text-sm"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
            />
          </div>
          <Button
            variant="outline"
            onClick={() => navigate('/agent-applications')}
          >
            <FileText className="h-4 w-4" />
            Applications
          </Button>
          <Button
            onClick={openCreate}
            className="ml-auto"
          >
            <PlusIcon className="h-4 w-4" />
            Add Agent
          </Button>
        </div>

        {/* Stats */}
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid grid-cols-3 gap-4">
          <motion.div>
            <MetricCard icon={() => <KpiSquircleIcon icon={UsersIcon} gradient="from-blue-400 to-blue-600" />} variant="squircle" label="Total Agents" value={totalElements} />
           </motion.div>
           <motion.div>
            <MetricCard icon={() => <KpiSquircleIcon icon={UserCheckIcon} gradient="from-emerald-400 to-emerald-600" />} variant="squircle" label="Active" value={totalActive} />
           </motion.div>
           <motion.div>
            <MetricCard icon={() => <KpiSquircleIcon icon={UserXIcon} gradient="from-red-400 to-red-600" />} variant="squircle" label="Suspended" value={totalSuspended} />
          </motion.div>
        </motion.div>
      </div>

      {/* Table area */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <Card className="border-0 overflow-visible">
            <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Agent Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>District</TableHead>
                  <TableHead>Commission</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <tbody className="[&_tr:last-child]:border-0">
                {agents.length === 0 ? (
                <tr>
                    <TableCell colSpan={7} className="h-32 text-center"><EmptyState icon={UsersIcon} title="No agents found" size="sm" className="py-0" /></TableCell>
                  </tr>
                ) : (
                  agents.map((agent) => (
                    <tr key={agent.id}>
                      <TableCell className="pl-4 sm:pl-6 lg:pl-8">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8">
                            <AvatarFallback className="bg-brand-green/20 text-brand-green-deep text-xs font-medium">
                              {agent.firstName?.[0] || agent.agentCode[0]}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="text-foreground">{agent.fullName || agent.agentCode}</p>
                            <p className="text-xs text-muted-foreground">{agent.firstName} {agent.lastName}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {agent.agentCode}
                      </TableCell>
                      <TableCell>
                        {agent.phoneNumber || '-'}
                      </TableCell>
                      <TableCell>
                        {agent.district || '-'}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <Badge variant="secondary">
                            {(agent.effectiveCommissionRate ?? agent.commissionRate)}%
                          </Badge>
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5 font-normal text-muted-foreground">
                            {agent.commissionType}
                          </Badge>
                        </div>
                      </TableCell>

                      <TableCell>
                        <Badge variant="outline" className={agent.isActive ? 'border-brand-green/30 text-brand-green-deep' : 'border-destructive/30 text-destructive'}>
                          {agent.isActive ? 'active' : 'suspended'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon-sm" onClick={() => viewAgent(agent)}>
                          <ExternalLinkIcon className="size-3.5" />
                        </Button>
                      </TableCell>
                    </tr>
                  ))
                )}
              </tbody>
              {/* Expandable detail rows (rendered outside TableBody hack) */}
            </Table>
          </CardContent>
        </Card>

        </div>

        {/* Pagination */}
        {totalElements > 0 && (
          <div className="shrink-0 border-t border-border py-3 flex items-center justify-between text-sm text-muted-foreground">
            <p className="text-sm text-muted-foreground">
              Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1}&ndash;{Math.min(currentPage * ITEMS_PER_PAGE, totalElements)} of {totalElements} agents
            </p>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                className="h-8"
                disabled={currentPage === 1}
                onClick={() => setAgentPage(Math.max(1, currentPage - 1))}
              >
                <ChevronLeftIcon className="size-4" /> Previous
              </Button>
              {getPageNumbers().map((page, i) =>
                typeof page === 'string' ? (
                  <span key={`ellipsis-${i}`} className="px-1 text-muted-foreground">...</span>
                ) : (
                  <Button
                    key={page}
                    variant={page === currentPage ? 'default' : 'outline'}
                    size="sm"
                    className="min-w-9 h-8 text-xs"
                    onClick={() => setAgentPage(page)}
                  >
                    {page}
                  </Button>
                )
              )}
              <Button
                variant="outline"
                size="sm"
                className="h-8"
                disabled={currentPage >= totalPagesState}
                onClick={() => setAgentPage(Math.min(totalPagesState, currentPage + 1))}
              >
                Next <ChevronRightIcon className="size-4" />
              </Button>
            </div>
          </div>
        )}

      {/* View Agent Dialog */}
      <Dialog open={showViewDialog} onOpenChange={(open) => { if (!open) closeModal() }}>
        <DialogContent className="sm:max-w-3xl p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-3 border-b border-border">
            <div>
              <DialogTitle className="text-base">{selectedAgent?.fullName || selectedAgent?.agentCode}</DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Code: {selectedAgent?.agentCode}</p>
            </div>
            <Button variant="ghost" size="icon" className="size-7" onClick={closeModal}>
              <XIcon className="h-4 w-4" />
            </Button>
          </div>

          {selectedAgent && (
            <div className="px-6 py-4 space-y-3 max-h-[70vh] overflow-y-auto">
              {/* Personal Information */}
              <section>
                <div className="flex items-center gap-2 mb-2">
                  <UserIcon className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Personal Information</span>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Email:</span>
                    <span className="font-medium text-right">{selectedAgent.email}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Phone:</span>
                    <span className="font-medium text-right">{selectedAgent.phoneNumber || '-'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">First Name:</span>
                    <span className="font-medium text-right">{selectedAgent.firstName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Last Name:</span>
                    <span className="font-medium text-right">{selectedAgent.lastName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Status:</span>
                    <span className="font-medium text-right">
                      <Badge variant={selectedAgent.isActive ? 'default' : 'destructive'} className={selectedAgent.isActive ? 'bg-emerald-500/10 text-emerald-600' : ''}>
                        {selectedAgent.isActive ? 'Active' : 'Suspended'}
                      </Badge>
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">User Status:</span>
                    <span className="font-medium text-right">{selectedAgent.userStatus}</span>
                  </div>
                </div>
              </section>

              <Separator />

              {/* Identity & Address */}
              <section>
                <div className="flex items-center gap-2 mb-2">
                  <MapPinIcon className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Identity &amp; Address</span>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">NIC Number:</span>
                    <span className="font-medium text-right">{selectedAgent.nicNumber || '-'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">District:</span>
                    <span className="font-medium text-right">{selectedAgent.district}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Address:</span>
                    <span className="font-medium text-right max-w-[200px] truncate" title={selectedAgent.address || ''}>{selectedAgent.address || '-'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">NIC Document:</span>
                    <span className="font-medium text-right">
                      {selectedAgent.nicDocumentUrl ? (
                        <a href={selectedAgent.nicDocumentUrl} target="_blank" rel="noopener noreferrer" className="text-brand-green hover:underline">
                          {selectedAgent.nicDocumentName || 'View'}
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
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Bank Information</span>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Bank Name:</span>
                    <span className="font-medium text-right">{selectedAgent.bankName || '-'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Account Number:</span>
                    <span className="font-medium text-right">{selectedAgent.bankAccountNumber || '-'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Branch:</span>
                    <span className="font-medium text-right">{selectedAgent.bankBranch || '-'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Passbook:</span>
                    <span className="font-medium text-right">
                      {selectedAgent.bankPassbookDocumentUrl ? (
                        <a href={selectedAgent.bankPassbookDocumentUrl} target="_blank" rel="noopener noreferrer" className="text-brand-green hover:underline">
                          {selectedAgent.bankPassbookDocumentName || 'View'}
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
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Commission Details</span>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Commission Rate:</span>
                    <span className="font-medium text-right">{(selectedAgent.effectiveCommissionRate ?? selectedAgent.commissionRate)}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Commission Type:</span>
                    <span className="font-medium text-right">{selectedAgent.commissionType}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Earned:</span>
                    <span className="font-medium text-right">LKR {selectedAgent.totalCommission?.toLocaleString() || '0'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Sales:</span>
                    <span className="font-medium text-right">LKR {selectedAgent.totalSales?.toLocaleString() || '0'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Created:</span>
                    <span className="font-medium text-right">{new Date(selectedAgent.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
              </section>

              <div className="flex gap-2 pt-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={openEdit}
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={openCommission}
                >
                  Edit Commission
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-amber-600 border-amber-600/30 hover:bg-amber-500/10"
                  onClick={() => setAgentConfirm({ action: 'reset-password', agent: selectedAgent })}
                >
                  <KeyRoundIcon className="h-3.5 w-3.5" /> Reset Password
                </Button>
                {selectedAgent.isActive ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive border-destructive/30 hover:bg-destructive/10"
                    onClick={() => setAgentConfirm({ action: 'deactivate', agent: selectedAgent })}
                  >
                    Deactivate
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-emerald-600 border-emerald-600/30 hover:bg-emerald-500/10"
                    onClick={() => setAgentConfirm({ action: 'activate', agent: selectedAgent })}
                  >
                    Activate
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!agentConfirm} onOpenChange={(open) => { if (!open) setAgentConfirm(null); }}>
        {agentConfirm && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {agentConfirm.action === 'reset-password'
                  ? 'Reset Password'
                  : agentConfirm.action === 'deactivate'
                    ? 'Deactivate Agent'
                    : 'Activate Agent'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {agentConfirm.action === 'reset-password'
                  ? `Reset password for ${agentConfirm.agent.agentCode}? The new password will be sent to their email.`
                  : agentConfirm.action === 'deactivate'
                    ? `Are you sure you want to deactivate agent ${agentConfirm.agent.agentCode}?`
                    : `Are you sure you want to activate agent ${agentConfirm.agent.agentCode}?`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction variant={agentConfirm.action === 'deactivate' ? 'destructive' : 'default'} onClick={async () => {
                try {
                  if (agentConfirm.action === 'reset-password') {
                    await agentService.resetPassword(agentConfirm.agent.id);
                    toast.success(`Password reset for ${agentConfirm.agent.agentCode}. New password sent to email.`);
                  } else {
                    const updated = agentConfirm.action === 'deactivate'
                      ? await agentService.deactivateAgent(agentConfirm.agent.id)
                      : await agentService.activateAgent(agentConfirm.agent.id);
                    setAgents(prev => prev.map(a => a.id === updated.id ? updated : a));
                    setSelectedAgent(updated);
                    toast.success(`${updated.agentCode} ${agentConfirm.action === 'deactivate' ? 'deactivated' : 'activated'}`);
                  }
                } catch {
                  toast.error(`Failed to ${agentConfirm.action === 'reset-password' ? 'reset password' : agentConfirm.action + ' agent'}`);
                } finally {
                  setAgentConfirm(null);
                }
              }}>
                {agentConfirm.action === 'reset-password' ? 'Reset' : agentConfirm.action === 'deactivate' ? 'Deactivate' : 'Activate'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>

      {showCreateModal && (
        <AgentCreateModal isOpen={true} onClose={closeModal} onSuccess={() => { fetchAgents(currentPage, search); closeModal() }} />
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

import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { Banknote, Pencil, FileText, UserCheck, UserX, KeyRound, Award } from 'lucide-react'
import { ChevronRightIcon, ExternalLinkIcon, UserIcon, MapPinIcon, CreditCardIcon } from '@animateicons/react/lucide'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog'
import { agentService, type AgentResponse } from '../services'
import AgentCommissionDialog from '../components/agents/AgentCommissionDialog'

function buildTabs() {
  return [
    { key: 'basic', label: 'Metadata', icon: FileText },
    { key: 'commission', label: 'Commission', icon: Award },
  ]
}

export default function AgentDetailPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [agent, setAgent] = useState<AgentResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('basic')
  const [showCommissionDialog, setShowCommissionDialog] = useState(false)
  const [agentConfirm, setAgentConfirm] = useState<{ action: 'reset-password' | 'activate' | 'deactivate'; agent: AgentResponse } | null>(null)

  useEffect(() => {
    if (!id) return
    setLoading(true)
    agentService.getAgentById(id)
      .then(setAgent)
      .catch(() => {
        toast.error('Failed to load agent')
        navigate('/agents', { replace: true })
      })
      .finally(() => setLoading(false))
  }, [id, navigate])

  const handleConfirmAction = async () => {
    if (!agentConfirm) return
    try {
      if (agentConfirm.action === 'reset-password') {
        await agentService.resetPassword(agentConfirm.agent.id)
        toast.success(`Password reset for ${agentConfirm.agent.agentCode}. New password sent to email.`)
      } else {
        const updated = agentConfirm.action === 'deactivate'
          ? await agentService.deactivateAgent(agentConfirm.agent.id)
          : await agentService.activateAgent(agentConfirm.agent.id)
        setAgent(updated)
        toast.success(`${updated.agentCode} ${agentConfirm.action === 'deactivate' ? 'deactivated' : 'activated'}`)
      }
    } catch {
      toast.error(`Failed to ${agentConfirm.action === 'reset-password' ? 'reset password' : agentConfirm.action + ' agent'}`)
    } finally {
      setAgentConfirm(null)
    }
  }

  const tabs = buildTabs()

  if (loading) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex items-center gap-3 mb-6 shrink-0">
          <Skeleton className="size-8 rounded-lg" />
          <div><Skeleton className="h-6 w-48" /><Skeleton className="h-3 w-24 mt-1" /></div>
        </div>
        <div className="flex-1 space-y-4"><Skeleton className="h-32 w-full rounded-lg" /><Skeleton className="h-48 w-full rounded-lg" /></div>
      </div>
    )
  }

  if (!agent) return null

  return (
    <div className="h-full flex flex-col">
      {/* Top bar */}
      <div className="flex items-center justify-between shrink-0 mb-2">
        <div className="flex items-center gap-1.5 text-sm">
          <button onClick={() => navigate('/agents')} className="text-muted-foreground hover:text-foreground transition-colors">
            <ChevronRightIcon size={14} className="rotate-180" />
          </button>
          <span className="text-foreground">{agent.fullName}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" className="h-8 gap-1 rounded-md" onClick={() => navigate(`/agents/${agent.id}/edit`)}>
            <Pencil size={14} /> Edit
          </Button>
          <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-md" onClick={() => setShowCommissionDialog(true)}>
            <Banknote size={15} /> Commission
          </Button>
        </div>
      </div>

      <hr className="border-border mb-4" />

      {/* Record header */}
      <div className="flex items-start justify-between shrink-0 mb-4 py-3">
        <div className="flex items-start gap-5">
          <div className="flex size-20 items-center justify-center rounded-xl bg-gradient-to-br from-brand-green to-brand-green-deep text-white shadow-sm overflow-hidden shrink-0">
            <span className="text-lg font-bold">{agent.firstName[0]}{agent.lastName[0]}</span>
          </div>
          <div className="min-w-0 space-y-1">
            <h1 className="text-xl font-semibold text-foreground tracking-tight">{agent.fullName}</h1>
            <p className="text-xs text-muted-foreground font-medium">{agent.agentCode}</p>
          </div>
        </div>
        <Badge variant="outline" className={`text-[10px] px-2 py-0.5 font-medium ${agent.isActive ? 'border-emerald-500/30 text-emerald-600' : 'border-destructive/30 text-destructive'}`}>
          {agent.isActive ? 'Active' : 'Suspended'}
        </Badge>
      </div>

      {/* Tabs */}
      <div className="flex shrink-0 border-t border-b border-border/50 mb-4 bg-card">
        {tabs.map(tab => {
          const isActive = activeTab === tab.key
          const Icon = tab.icon
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex-1 flex items-center justify-center py-2 rounded-lg transition-colors ${
                isActive
                  ? 'text-brand-green-deep bg-brand-green/10'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
              }`}
            >
              {Icon ? <Icon size={22} /> : <span className="text-sm font-medium">{tab.label}</span>}
            </button>
          )
        })}
      </div>

      {/* Scrollable body */}
      <div className="flex-1 min-h-0 flex flex-col">
        {/* Basic Information */}
        {activeTab === 'basic' && (
          <div className="flex-1 overflow-y-auto pb-4">
            {/* Personal Information */}
            <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-5">
              <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
                <UserIcon className="h-3 w-3" /> Personal Information
              </dt>
              <dt className="text-sm font-medium text-muted-foreground self-center">Email</dt>
              <dd className="text-sm text-foreground font-medium">{agent.email}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">First Name</dt>
              <dd className="text-sm text-foreground font-medium">{agent.firstName}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Last Name</dt>
              <dd className="text-sm text-foreground font-medium">{agent.lastName}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Phone</dt>
              <dd className="text-sm text-foreground font-medium">{agent.phoneNumber || <span className="text-muted-foreground/40 font-normal">—</span>}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Status</dt>
              <dd>
                <Badge variant="outline" className={`text-[10px] px-2 py-0.5 font-semibold ${agent.isActive ? 'border-emerald-500/30 text-emerald-600' : 'border-destructive/30 text-destructive'}`}>
                  {agent.isActive ? 'Active' : 'Suspended'}
                </Badge>
              </dd>
            </dl>

            <hr className="border-border mx-5" />

            {/* Address */}
            <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-4">
              <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
                <MapPinIcon className="h-3 w-3" /> Address
              </dt>
              <dt className="text-sm font-medium text-muted-foreground self-center">Address Line 1</dt>
              <dd className="text-sm text-foreground font-medium">{agent.addressLine1 || <span className="text-muted-foreground/40 font-normal">—</span>}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Address Line 2</dt>
              <dd className="text-sm text-foreground font-medium">{agent.addressLine2 || <span className="text-muted-foreground/40 font-normal">—</span>}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">City</dt>
              <dd className="text-sm text-foreground font-medium">{agent.city || <span className="text-muted-foreground/40 font-normal">—</span>}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">District</dt>
              <dd className="text-sm text-foreground font-medium">{agent.district}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Postal Code</dt>
              <dd className="text-sm text-foreground font-medium">{agent.postalCode || <span className="text-muted-foreground/40 font-normal">—</span>}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Country</dt>
              <dd className="text-sm text-foreground font-medium">{agent.country || <span className="text-muted-foreground/40 font-normal">—</span>}</dd>
            </dl>

            <hr className="border-border mx-5" />

            {/* Identity */}
            <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-4">
              <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
                <FileText className="h-3 w-3" /> Identity
              </dt>
              <dt className="text-sm font-medium text-muted-foreground self-center">NIC Number</dt>
              <dd className="text-sm text-foreground font-medium">{agent.nicNumber || <span className="text-muted-foreground/40 font-normal">—</span>}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">NIC Document</dt>
              <dd className="text-sm text-foreground font-medium">
                {agent.nicDocumentUrl ? (
                  <a href={agent.nicDocumentUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-brand-green hover:underline text-sm">
                    <ExternalLinkIcon className="h-3.5 w-3.5" /> View Document
                  </a>
                ) : <span className="text-muted-foreground/40 font-normal">—</span>}
              </dd>
            </dl>

            <hr className="border-border mx-5" />

            {/* Bank Details */}
            <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-4">
              <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
                <CreditCardIcon className="h-3 w-3" /> Bank Details
              </dt>
              <dt className="text-sm font-medium text-muted-foreground self-center">Bank Name</dt>
              <dd className="text-sm text-foreground font-medium">{agent.bankName || <span className="text-muted-foreground/40 font-normal">—</span>}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Branch</dt>
              <dd className="text-sm text-foreground font-medium">{agent.bankBranch || <span className="text-muted-foreground/40 font-normal">—</span>}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Account Number</dt>
              <dd className="text-sm text-foreground font-medium">{agent.bankAccountNumber || <span className="text-muted-foreground/40 font-normal">—</span>}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Passbook</dt>
              <dd className="text-sm text-foreground font-medium">
                {agent.bankPassbookDocumentUrl ? (
                  <a href={agent.bankPassbookDocumentUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-brand-green hover:underline text-sm">
                    <ExternalLinkIcon className="h-3.5 w-3.5" /> View Document
                  </a>
                ) : <span className="text-muted-foreground/40 font-normal">—</span>}
              </dd>
            </dl>
          </div>
        )}

        {/* Commission */}
        {activeTab === 'commission' && (
          <div className="flex-1 overflow-y-auto pb-4">
            <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-5">
              <dt className="text-sm font-medium text-muted-foreground self-center">Commission Type</dt>
              <dd className="text-sm text-foreground font-medium">{agent.commissionType}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Commission Rate</dt>
              <dd className="text-sm text-foreground font-medium">{(agent.effectiveCommissionRate ?? agent.commissionRate)}%</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Total Earned</dt>
              <dd className="text-sm text-foreground font-medium">LKR {agent.totalCommission?.toLocaleString() || '0'}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Total Sales</dt>
              <dd className="text-sm text-foreground font-medium">LKR {agent.totalSales?.toLocaleString() || '0'}</dd>
            </dl>
          </div>
        )}
      </div>

      {/* Action buttons */}
      <div className="shrink-0 border-t border-border bg-muted/30 py-3 px-5 flex items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground mr-auto">Danger Zone</span>
        <Button
          size="sm"
          variant="outline"
          className="text-amber-600 border-amber-600/30 hover:bg-amber-500/10"
          onClick={() => setAgentConfirm({ action: 'reset-password', agent })}
        >
          <KeyRound className="h-3.5 w-3.5" /> Reset Password
        </Button>
        {agent.isActive ? (
          <Button
            size="sm"
            variant="outline"
            className="text-destructive border-destructive/30 hover:bg-destructive/10"
            onClick={() => setAgentConfirm({ action: 'deactivate', agent })}
          >
            <UserX className="h-3.5 w-3.5" /> Deactivate
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            className="text-emerald-600 border-emerald-600/30 hover:bg-emerald-500/10"
            onClick={() => setAgentConfirm({ action: 'activate', agent })}
          >
            <UserCheck className="h-3.5 w-3.5" /> Activate
          </Button>
        )}
      </div>

      {/* Commission Dialog */}
      {showCommissionDialog && (
        <AgentCommissionDialog
          isOpen={true}
          onClose={() => setShowCommissionDialog(false)}
          agent={agent}
          onUpdate={(updated) => { setAgent(updated); setShowCommissionDialog(false) }}
        />
      )}

      {/* Confirmation AlertDialog */}
      <AlertDialog open={!!agentConfirm} onOpenChange={(open) => { if (!open) setAgentConfirm(null) }}>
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
              <AlertDialogAction variant={agentConfirm.action === 'deactivate' ? 'destructive' : 'default'} onClick={handleConfirmAction}>
                {agentConfirm.action === 'reset-password' ? 'Reset' : agentConfirm.action === 'deactivate' ? 'Deactivate' : 'Activate'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </div>
  )
}

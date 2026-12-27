import { useState, useEffect } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { isServerFailure } from '@/lib/pageLoad'
import { Banknote, ExternalLink, Pencil, FileText, UserCheck, UserX, KeyRound } from 'lucide-react'
import { ChevronRightIcon, UserIcon, MapPinIcon, CreditCardIcon } from '@animateicons/react/lucide'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog'
import { agentService, type AgentResponse } from '../services'
import AgentCommissionDialog from '../components/agents/AgentCommissionDialog'

const money = (n: number | null | undefined) => `LKR ${(n ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const day = (s: string | null | undefined) => s ? new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(s)) : '—'

/** One labelled value in a details card. */
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground uppercase tracking-wider mb-1">{label}</dt>
      <dd className="text-sm text-foreground">{children || <span className="text-muted-foreground">—</span>}</dd>
    </div>
  )
}

/** A details card with the standard header row. */
function Section({ icon: Icon, title, children }: { icon: React.ComponentType<{ size?: number; className?: string }>; title: string; children: React.ReactNode }) {
  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <h3 className="type-card-title text-foreground flex items-center gap-1.5"><Icon size={14} className="text-muted-foreground" /> {title}</h3>
      </div>
      <dl className="p-4 grid grid-cols-2 gap-x-6 gap-y-4">{children}</dl>
    </div>
  )
}

const DocLink = ({ url }: { url?: string }) => url
  ? <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline underline-offset-2"><ExternalLink size={14} /> View document</a>
  : null

export default function AgentDetailPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [agent, setAgent] = useState<AgentResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [showCommissionDialog, setShowCommissionDialog] = useState(false)
  const [agentConfirm, setAgentConfirm] = useState<{ action: 'reset-password' | 'activate' | 'deactivate'; agent: AgentResponse } | null>(null)

  useEffect(() => {
    if (!id) return
    setLoading(true)
    agentService.getAgentById(id)
      .then(setAgent)
      .catch((err: unknown) => {
        toast.error("Couldn't load agent")
        if (isServerFailure(err)) return
        navigate('/agents', { replace: true })
      })
      .finally(() => setLoading(false))
  }, [id, navigate])

  const handleConfirmAction = async () => {
    if (!agentConfirm) return
    try {
      if (agentConfirm.action === 'reset-password') {
        await agentService.resetPassword(agentConfirm.agent.id)
        toast.success(`${agentConfirm.agent.agentCode} password reset`)
      } else {
        const updated = agentConfirm.action === 'deactivate'
          ? await agentService.deactivateAgent(agentConfirm.agent.id)
          : await agentService.activateAgent(agentConfirm.agent.id)
        setAgent(updated)
        toast.success(`${updated.agentCode} ${agentConfirm.action === 'deactivate' ? 'deactivated' : 'activated'}`)
      }
    } catch {
      toast.error(`Couldn't ${agentConfirm.action === 'reset-password' ? 'reset password' : agentConfirm.action + ' agent'}`)
    } finally {
      setAgentConfirm(null)
    }
  }


  if (loading) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex items-center gap-2 pb-2 shrink-0">
          <Skeleton className="size-9 rounded-lg" />
          <Skeleton className="h-5 w-40" />
        </div>
        <div className="flex-1 space-y-3"><Skeleton className="h-20 w-full rounded-xl" /><Skeleton className="h-48 w-full rounded-xl" /></div>
      </div>
    )
  }

  if (!agent) return null

  const rate = agent.effectiveCommissionRate ?? agent.commissionRate

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Top bar */}
      <div className="flex items-center justify-between shrink-0 mb-4">
        <div className="flex items-start gap-3 min-w-0">
          <button onClick={() => navigate('/agents')} className="flex items-center justify-center size-9 rounded-lg border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors shrink-0 mt-0.5" aria-label="Back to agents">
            <ChevronRightIcon size={16} className="rotate-180" />
          </button>
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="type-page-title text-foreground truncate">{agent.fullName}</h2>
              <Badge variant={agent.isActive ? 'success' : 'error'}>{agent.isActive ? 'Active' : 'Suspended'}</Badge>
            </div>
            <p className="text-xs font-medium cursor-pointer hover:text-foreground transition-colors" onClick={() => { navigator.clipboard.writeText(agent.agentCode); toast.success('Agent code copied') }}>
              <span className="text-muted-foreground">Agent Code: </span><span className="text-foreground">{agent.agentCode}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button size="sm" className="h-8 gap-1.5 rounded-md" onClick={() => navigate(`/agents/${agent.id}/edit`)}>
            <Pencil size={14} /> Edit
          </Button>
          <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-md" onClick={() => setShowCommissionDialog(true)}>
            <Banknote size={14} /> Commission rate
          </Button>
          <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-md" onClick={() => setAgentConfirm({ action: 'reset-password', agent })}>
            <KeyRound size={14} /> Reset password
          </Button>
          {agent.isActive ? (
            <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-md text-destructive hover:text-destructive" onClick={() => setAgentConfirm({ action: 'deactivate', agent })}>
              <UserX size={14} /> Deactivate
            </Button>
          ) : (
            <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-md" onClick={() => setAgentConfirm({ action: 'activate', agent })}>
              <UserCheck size={14} /> Activate
            </Button>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-5 pb-6">
        {/* Summary strip */}
        <div className="grid grid-cols-5 gap-3 bg-card border border-border rounded-xl p-4" data-testid="agent-summary">
          <div className="flex flex-col border-r border-border pr-2">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Commission rate</span>
            <span className="text-lg font-semibold text-foreground tabular-nums">{rate}%</span>
            <span className="text-xs text-muted-foreground">{agent.commissionType === 'PERFORMANCE' ? 'Performance tiers' : 'Default rate'}</span>
          </div>
          <div className="flex flex-col border-r border-border px-2">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Total sales</span>
            <span className="text-lg font-semibold text-foreground tabular-nums">{money(agent.totalSales)}</span>
          </div>
          <div className="flex flex-col border-r border-border px-2">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Commission earned</span>
            <span className="text-lg font-semibold text-foreground tabular-nums">{money(agent.totalCommission)}</span>
            <Link to={`/commissions/${agent.id}`} className="text-xs text-primary hover:underline underline-offset-2">See commissions</Link>
          </div>
          <div className="flex flex-col border-r border-border px-2">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">District</span>
            <span className="text-lg font-semibold text-foreground">{agent.district || '—'}</span>
            {agent.locationName && <span className="text-xs text-muted-foreground">Ships from {agent.locationName}</span>}
          </div>
          <div className="flex flex-col pl-2">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Joined</span>
            <span className="text-lg font-semibold text-foreground">{day(agent.createdAt)}</span>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-5 items-start">
          <div className="col-span-7 flex flex-col gap-5">
            <Section icon={UserIcon} title="Contact">
              <Field label="First name">{agent.firstName}</Field>
              <Field label="Last name">{agent.lastName}</Field>
              <Field label="Email">{agent.email}</Field>
              <Field label="Phone">{agent.phoneNumber}</Field>
            </Section>
            <Section icon={MapPinIcon} title="Address">
              <Field label="Address line 1">{agent.addressLine1}</Field>
              <Field label="Address line 2">{agent.addressLine2}</Field>
              <Field label="City">{agent.city}</Field>
              <Field label="District">{agent.district}</Field>
              <Field label="Postal code">{agent.postalCode}</Field>
              <Field label="Country">{agent.country}</Field>
            </Section>
          </div>
          <div className="col-span-5 flex flex-col gap-5">
            <Section icon={FileText} title="Identity">
              <Field label="NIC number">{agent.nicNumber}</Field>
              <Field label="NIC document"><DocLink url={agent.nicDocumentUrl} /></Field>
            </Section>
            <Section icon={CreditCardIcon} title="Bank details">
              <Field label="Bank">{agent.bankName}</Field>
              <Field label="Branch">{agent.bankBranch}</Field>
              <Field label="Account number">{agent.bankAccountNumber}</Field>
              <Field label="Passbook"><DocLink url={agent.bankPassbookDocumentUrl} /></Field>
            </Section>
          </div>
        </div>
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
                  ? 'Reset password?'
                  : agentConfirm.action === 'deactivate'
                    ? 'Deactivate this agent?'
                    : 'Activate this agent?'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {agentConfirm.action === 'reset-password'
                  ? `New password will be sent to ${agentConfirm.agent.agentCode}'s email.`
                  : agentConfirm.action === 'deactivate'
                    ? `${agentConfirm.agent.agentCode} won't be able to sign in or place orders until reactivated.`
                    : `${agentConfirm.agent.agentCode} can sign in and place orders again.`}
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

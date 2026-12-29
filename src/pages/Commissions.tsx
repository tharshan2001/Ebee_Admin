import { RollingCount } from '@/components/ui/rolling-count'
import { moneyToAgents } from '@/components/commissions/moneyToAgents'
import { GlideHighlight } from '@/components/ui/glide-highlight'
import { useLiveSignal } from '@/hooks/useLiveSignal'
import { useState, useEffect, useCallback } from 'react';
import { useAuthStore } from '@/stores/authStore'
import { useKnownValue } from '@/hooks/useKnownValue'
import { useTourStep } from '@/hooks/useTourStep'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { commissionService, type CommissionResponse, type PendingPaymentResponse, type PayBatchResponse } from '../services/commissionService';
import { agentService, type AgentResponse } from '../services/agentService';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { KpiStrip } from '@/components/ui/kpi-strip';
import { EmptyState } from '@/components/ui/empty-state';
import { DataTable } from '@/components/ui/data-table'
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { SkeletonCard, SkeletonTable } from '@/components/ui/skeleton';
import { CommissionStage, PayoutsPanel } from '@/components/commissions/CommissionStages';
import { STAGES } from '@/components/commissions/stages';
import { cn } from '@/lib/utils';
import { ArrowLeft, ArrowRight, XCircle, Clock, Coins } from 'lucide-react'
import { SearchIcon, ChevronLeftIcon, ChevronRightIcon, PlayIcon, CreditCardIcon, WalletIcon, UsersIcon, ShieldCheckIcon, CheckCheckIcon } from '@animateicons/react/lucide';
import { formatDate } from '@/lib/date'

const STATUS_BADGES: Record<string, { variant: "success" | "warning" | "error" | "info" | "neutral"; label: string }> = {
  CALCULATED: { variant: 'info', label: 'Calculated' },
  APPROVED: { variant: 'warning', label: 'Approved' },
  PROCESSING: { variant: 'info', label: 'Processing' },
  PAID: { variant: 'success', label: 'Paid' },
  REJECTED: { variant: 'error', label: 'Rejected' },
  CANCELLED: { variant: 'neutral', label: 'Cancelled' },
};

/** Stands for the signed-in agent, who may not look anyone up by id. */
const OWN = 'me';
const loadHistory = (agentId: string) => Promise.all(agentId === OWN
  ? [agentService.getMe(), commissionService.getMyCommissions(), commissionService.getMyPendingPayment()] as const
  : [agentService.getAgentById(agentId), commissionService.getCommissionsByAgent(agentId), commissionService.getPendingPayment(agentId)] as const);

const AGENTS_PER_PAGE = 10;
const COMMISSIONS_PER_PAGE = 10;

export default function Commissions() {
  useTourStep('/commissions')
  const { agentId } = useParams();
  // Agents see their own commissions, whatever the address says, and only to read.
  const isAgent = useAuthStore(st => st.user?.role === 'AGENT');
  const agentIdParam = isAgent ? OWN : agentId;
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const isHistoryView = !!agentIdParam;
  const search = searchParams.get('search') || '';
  const agentPage = parseInt(searchParams.get('page') || '1', 10);
  const commissionPage = parseInt(searchParams.get('cp') || '1', 10);
  // List view tab: agents, one of the commission stages, or payout statements.
  const view = searchParams.get('view') || 'agents';
  const [stageCounts, setStageCounts] = useState<Record<string, { n: number; total: number }>>({});
  const loadStageCounts = useCallback(() => {
    Promise.allSettled(STAGES.map(st => commissionService.getCommissionsByStatus(st.status))).then(results => {
      const next: Record<string, { n: number; total: number }> = {};
      results.forEach((r, i) => {
        if (r.status === 'fulfilled') next[STAGES[i].key] = { n: r.value.length, total: STAGES[i].status === 'PROCESSING' ? moneyToAgents(r.value) : r.value.reduce((s, c) => s + c.commissionAmount, 0) };
      });
      setStageCounts(next);
    });
  }, []);
  useEffect(() => { if (!agentIdParam) loadStageCounts(); }, [agentIdParam, loadStageCounts]);

  const [agents, setAgents] = useState<AgentResponse[]>([]);
  const [agentsLoading, setAgentsLoading] = useState(true);
  const [selectedAgent, setSelectedAgent] = useState<AgentResponse | null>(null);
  const [agentCommissions, setAgentCommissions] = useState<CommissionResponse[]>([]);
  const [commissionsLoading, setCommissionsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [commissionAction, setCommissionAction] = useState<{ action: 'process' | 'pay' | 'reject'; commission: CommissionResponse } | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [allCommissions, setAllCommissions] = useState<CommissionResponse[]>([]);
  const [pendingPayment, setPendingPayment] = useState<PendingPaymentResponse | null>(null);
  const [pendingPaymentLoading, setPendingPaymentLoading] = useState(false);
  const [payDialogOpen, setPayDialogOpen] = useState(false);
  const [dialogView, setDialogView] = useState<'select' | 'result'>('select');
  const [selectedPayIds, setSelectedPayIds] = useState<string[]>([]);
  const [payResult, setPayResult] = useState<PayBatchResponse | null>(null);
  const [batchPaying, setBatchPaying] = useState(false);

  const known = useKnownValue();
  const [live, setLive] = useState(0);
  useLiveSignal('/topic/commissions', () => {
    setLive(n => n + 1);
    if (!agentIdParam) loadStageCounts();
    if (!isAgent) commissionService.getAllCommissions().then(setAllCommissions).catch(() => {});
    if (agentIdParam) loadHistory(agentIdParam).then(([, commissions, pending]) => { setAgentCommissions(commissions); setPendingPayment(pending); }).catch(() => {});
  });

  const loadAgentHistory = async (agentId: string) => {
    setCommissionsLoading(true);
    setPendingPaymentLoading(true);
    try {
      const [agent, commissions, pending] = await loadHistory(agentId);
      setSelectedAgent(agent);
      setAgentCommissions(commissions);
      setPendingPayment(pending);
    } catch {
      setSelectedAgent(null);
      setAgentCommissions([]);
      setPendingPayment(null);
    } finally {
      setCommissionsLoading(false);
      setPendingPaymentLoading(false);
    }
  };

  useEffect(() => {
    if (isAgent) return;
    let cancelled = false;
    const loadAgents = async () => {
      try {
        const data = await agentService.getAllAgents();
        if (!cancelled) {
          setAgents(data);
          setAgentsLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Failed to load agents:', err);
          setAgentsLoading(false);
        }
      }
    };
    const loadCommissions = async () => {
      try {
        const data = await commissionService.getAllCommissions();
        if (!cancelled) setAllCommissions(data);
      } catch {
        if (!cancelled) console.error('Failed to load commissions');
      }
    };
    loadAgents();
    loadCommissions();
    return () => { cancelled = true; };
  }, [isAgent]);

  useEffect(() => {
    if (!agentIdParam) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        setCommissionsLoading(true);
        setPendingPaymentLoading(true);
      }
    });
    loadHistory(agentIdParam).then(([agent, commissions, pending]) => {
      if (cancelled) return;
      setSelectedAgent(agent);
      setAgentCommissions(commissions);
      setPendingPayment(pending);
    }).catch(() => {
      if (cancelled) return;
      setSelectedAgent(null);
      setAgentCommissions([]);
      setPendingPayment(null);
    }).finally(() => {
      if (cancelled) return;
      setCommissionsLoading(false);
      setPendingPaymentLoading(false);
    });
    return () => { cancelled = true; };
  }, [agentIdParam]);

  const updateSearchParams = useCallback((updates: Record<string, string | undefined>) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      for (const [key, value] of Object.entries(updates)) {
        if (value === undefined || value === '') {
          next.delete(key);
        } else {
          next.set(key, value);
        }
      }
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  const viewAgentHistory = (agent: AgentResponse) => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (agentPage > 1) params.set('page', String(agentPage));
    navigate(`/commissions/${agent.id}?${params.toString()}`, { replace: true });
  };

  const backToList = () => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (agentPage > 1) params.set('page', String(agentPage));
    navigate(`/commissions?${params.toString()}`, { replace: true });
  };

  const handleSearchChange = (value: string) => {
    updateSearchParams({ search: value || undefined, page: undefined });
  };

  const setAgentPage = (page: number) => {
    updateSearchParams({ page: page > 1 ? String(page) : undefined });
  };

  const setCommissionPage = (page: number) => {
    updateSearchParams({ cp: page > 1 ? String(page) : undefined });
  };

  const openCommissionAction = (action: 'process' | 'pay' | 'reject', commission: CommissionResponse) => {
    setRejectReason('');
    setCommissionAction({ action, commission });
  };

  const confirmCommissionAction = async () => {
    if (!commissionAction || actionLoading) return;
    if (commissionAction.action === 'reject' && !rejectReason.trim()) return;
    const { action, commission } = commissionAction;
    setActionLoading(true);
    try {
      if (action === 'process') {
        await commissionService.markAsProcessing(commission.id);
        toast.success('Commission marked as processing');
      } else if (action === 'pay') {
        await commissionService.markAsPaid(commission.id);
        toast.success('Commission paid');
      } else {
        await commissionService.rejectCommission(commission.id, rejectReason.trim());
        toast.success('Commission rejected');
      }
      const data = await commissionService.getCommissionsByAgent(selectedAgent!.id);
      setAgentCommissions(data);
      setCommissionAction(null);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || `Failed to ${action} commission`);
    } finally {
      setActionLoading(false);
    }
  };

  const togglePaySelection = (id: string) => {
    setSelectedPayIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const handlePayBatch = async () => {
    if (selectedPayIds.length === 0) return;
    setBatchPaying(true);
    try {
      const result = await commissionService.payBatch({ commissionIds: selectedPayIds });
      setPayResult(result);
      setDialogView('result');
      toast.success(`Batch payment completed: ${result.commissionsPaid} commissions paid`);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Batch payment failed');
    } finally {
      setBatchPaying(false);
    }
  };

  const handleClosePayDialog = () => {
    setPayDialogOpen(false);
    setDialogView('select');
    setSelectedPayIds([]);
    setPayResult(null);
    if (agentIdParam) loadAgentHistory(agentIdParam);
  };

  // --- Agent List View ---

  const agentSalesMap = new Map<string, number>();
  for (const c of allCommissions) {
    const existing = agentSalesMap.get(c.agentId);
    if (c.agentTotalSales !== undefined && (existing === undefined || c.agentTotalSales > existing)) {
      agentSalesMap.set(c.agentId, c.agentTotalSales);
    }
  }

  const filteredAgents = agents.filter(a => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return a.agentCode.toLowerCase().includes(q) || a.fullName.toLowerCase().includes(q);
  });

  const agentTotalPages = Math.ceil(filteredAgents.length / AGENTS_PER_PAGE);
  const paginatedAgents = filteredAgents.slice(
    (agentPage - 1) * AGENTS_PER_PAGE,
    agentPage * AGENTS_PER_PAGE
  );

  if (!isHistoryView) {
    if (agentsLoading) {
      return (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <SkeletonCard /><SkeletonCard /><SkeletonCard /><SkeletonCard />
          </div>
          <SkeletonTable rows={8} />
        </div>
      );
    }

    const totalActive = agents.filter(a => a.isActive).length;
    const totalAgentsCommission = agents.reduce((s, a) => s + a.totalCommission, 0);

    return (
      <div className="flex flex-col h-full overflow-hidden">
        <div className="shrink-0 pb-4 space-y-3">
          <div role="tablist" aria-label="Commissions" className="flex flex-wrap gap-1">
            {[{ key: 'agents', label: 'Agents' }, ...STAGES.map(st => ({ key: st.key, label: st.label })), { key: 'payouts', label: 'Payouts' }].map(t => {
              const c = stageCounts[t.key];
              return (
                <button key={t.key} type="button" role="tab" aria-selected={view === t.key}
                  onClick={() => updateSearchParams({ view: t.key === 'agents' ? undefined : t.key, search: undefined, page: undefined })}
                  className={cn('relative isolate h-8 px-3 rounded-lg border text-sm transition-colors whitespace-nowrap',
                    view === t.key ? 'border-transparent text-primary font-medium' : 'border-border text-muted-foreground hover:text-foreground hover:bg-muted/50')}>
                  {view === t.key && <GlideHighlight group="commissions" radius={12} className="-inset-px border border-primary/40 bg-primary/8 shadow-none" />}
                  {t.label}{c && c.n > 0 && <span className="ml-1.5 text-xs tabular-nums"><RollingCount value={c.n} /></span>}
                </button>
              );
            })}
          </div>
          {view === 'agents' && (
            <div className="flex items-center gap-3">
              <div className="relative flex-1 max-w-sm">
                <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input aria-label="Search by agent code or name"
                  value={search}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Search by agent code or name..."
                  className="pl-8 h-8 text-sm"
                />
              </div>
              <p className="text-xs text-muted-foreground">{known(agents.length)} agents · {known(totalActive)} active · {known(`LKR ${totalAgentsCommission.toLocaleString(undefined, { minimumFractionDigits: 2 })}`)} earned in total</p>
            </div>
          )}
        </div>

        {view !== 'agents' && (
          <div className="flex-1 overflow-y-auto min-h-0">
            {view === 'payouts' ? <PayoutsPanel /> : (() => {
              const st = STAGES.find(x => x.key === view);
              return st ? <CommissionStage live={live} key={st.key} stage={st} onChanged={loadStageCounts} /> : null;
            })()}
          </div>
        )}

        {view === 'agents' && <>
        <div data-tour="commissions-breakdown" className="flex-1 overflow-y-auto min-h-0">
          <DataTable
            rows={paginatedAgents}
            getRowKey={(agent) => agent.id}
            rowClassName={() => 'group has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50'}
            empty={
              <EmptyState icon={UsersIcon} title="No agents found" size="sm" />
            }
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
                    LKR {(agentSalesMap.get(agent.id) ?? agent.totalSales).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
                      <Button aria-label="Open history" variant="ghost" size="icon-sm" onClick={() => viewAgentHistory(agent)}>
                        <ArrowRight className="size-3.5" />
                      </Button>
                    </div>
                  </>
                ) },
            ]}
          />
        </div>

        {agentTotalPages > 1 && (
          <div className="shrink-0 border-t border-border py-3 flex items-center justify-between text-sm text-muted-foreground">
            <p>
              Showing {(agentPage - 1) * AGENTS_PER_PAGE + 1}&ndash;
              {Math.min(agentPage * AGENTS_PER_PAGE, filteredAgents.length)} of {filteredAgents.length}
            </p>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" onClick={() => setAgentPage(Math.max(1, agentPage - 1))} disabled={agentPage === 1} className="h-8">
                <ChevronLeftIcon className="size-4" /> Previous
              </Button>
              {(() => {
                const pages: (number | string)[] = [];
                if (agentTotalPages <= 5) {
                  for (let i = 1; i <= agentTotalPages; i++) pages.push(i);
                } else {
                  pages.push(1);
                  if (agentPage > 3) pages.push('...');
                  const start = Math.max(2, agentPage - 1);
                  const end = Math.min(agentTotalPages - 1, agentPage + 1);
                  for (let i = start; i <= end; i++) pages.push(i);
                  if (agentPage < agentTotalPages - 2) pages.push('...');
                  pages.push(agentTotalPages);
                }
                return pages.map((page, i) =>
                  typeof page === 'string' ? (
                    <span key={`e${i}`} className="px-1">...</span>
                  ) : (
                    <Button key={page} variant={page === agentPage ? 'default' : 'outline'} size="sm" className="min-w-9 h-8 text-xs" onClick={() => setAgentPage(page)}>
                      {page}
                    </Button>
                  )
                );
              })()}
              <Button variant="outline" size="sm" onClick={() => setAgentPage(Math.min(agentTotalPages, agentPage + 1))} disabled={agentPage === agentTotalPages} className="h-8">
                Next <ChevronRightIcon className="size-4" />
              </Button>
            </div>
          </div>
        )}
        </>}
      </div>
    );
  }

  // --- Commission History View ---

  const totalCalculated = agentCommissions.filter(c => c.status === 'CALCULATED').reduce((s, c) => s + c.commissionAmount, 0);
  const totalApprovedProcessing = agentCommissions.filter(c => c.status === 'APPROVED' || c.status === 'PROCESSING').reduce((s, c) => s + c.commissionAmount, 0);
  const totalPaid = agentCommissions.filter(c => c.status === 'PAID').reduce((s, c) => s + c.commissionAmount, 0);

  const commissionTotalPages = Math.ceil(agentCommissions.length / COMMISSIONS_PER_PAGE);
  const paginatedCommissions = agentCommissions.slice(
    (commissionPage - 1) * COMMISSIONS_PER_PAGE,
    commissionPage * COMMISSIONS_PER_PAGE
  );

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="shrink-0 pb-4 space-y-3 border-b border-border">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {!isAgent && <Button variant="ghost" size="sm" onClick={backToList} className="-ml-2">
              <ArrowLeft className="size-4 mr-1" /> All Agents
            </Button>}
            <div className="text-sm">
              <span className="font-semibold text-primary">{selectedAgent?.agentCode}</span>
              {selectedAgent?.fullName && <span className="text-muted-foreground"> · {selectedAgent.fullName}</span>}
            </div>
          </div>
          {!isAgent && (pendingPayment?.processingCount ?? 0) > 0 && (
            <Button variant="outline" size="sm" onClick={() => { setSelectedPayIds([]); setDialogView('select'); setPayResult(null); setPayDialogOpen(true); }} className="gap-1">
              <CreditCardIcon className="size-3.5" /> Pay Batch
            </Button>
          )}
        </div>

        <KpiStrip items={[
          { label: 'Pending Approval', value: `LKR ${totalCalculated.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, icon: Clock, tone: 'info' },
          { label: 'Approved / Processing', value: `LKR ${totalApprovedProcessing.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, icon: ShieldCheckIcon, tone: 'warning' },
          { label: 'Pending Payment', value: pendingPaymentLoading ? '...' : `LKR ${(pendingPayment?.totalAvailable ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`, icon: WalletIcon, tone: 'purple' },
          { label: 'Total Paid', value: `LKR ${totalPaid.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, icon: CheckCheckIcon, tone: 'success' },
        ]} />
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        <DataTable
            rows={paginatedCommissions.map((c) => {
          const badge = STATUS_BADGES[c.status];
          return { c, badge }
        })}
            getRowKey={({ c }) => c.id}
            loading={commissionsLoading}
            rowClassName={() => 'group has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50'}
            empty={
              <EmptyState icon={Coins} title="No commissions found for this agent" size="sm" />
            }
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
              { id: 'action', header: 'Action', align: 'right', width: 'w-24', hidden: isAgent,
                cell: ({ c }) => (
                  <>
                    <div className="flex items-center justify-end gap-0.5">
                      {c.status === 'CALCULATED' && (
                        <Button variant="ghost" size="sm" aria-label={`Reject commission for ${c.orderNumber}`} onClick={() => openCommissionAction('reject', c)} disabled={actionLoading} className="h-auto flex-col gap-0.5 px-1.5 py-1">
                          <XCircle className="size-3.5 text-destructive" />
                          <span className="text-xs leading-none text-destructive font-medium">Reject</span>
                        </Button>
                      )}
                      {c.status === 'APPROVED' && (
                        <Button variant="ghost" size="sm" aria-label={`Mark commission for ${c.orderNumber} as processing`} onClick={() => openCommissionAction('process', c)} disabled={actionLoading} className="h-auto flex-col gap-0.5 px-1.5 py-1">
                          <PlayIcon className="size-3.5 text-purple-600" />
                          <span className="text-xs leading-none text-purple-600 font-medium">Process</span>
                        </Button>
                      )}
                      {c.status === 'PROCESSING' && (
                        <Button variant="ghost" size="sm" aria-label={`Pay commission for ${c.orderNumber}`} onClick={() => openCommissionAction('pay', c)} disabled={actionLoading} className="h-auto flex-col gap-0.5 px-1.5 py-1">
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

      {!commissionsLoading && commissionTotalPages > 1 && (
        <div className="shrink-0 border-t border-border py-3 flex items-center justify-between text-sm text-muted-foreground">
          <p>
            Showing {(commissionPage - 1) * COMMISSIONS_PER_PAGE + 1}&ndash;
            {Math.min(commissionPage * COMMISSIONS_PER_PAGE, agentCommissions.length)} of {agentCommissions.length}
          </p>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" onClick={() => setCommissionPage(Math.max(1, commissionPage - 1))} disabled={commissionPage === 1} className="h-8">
              <ChevronLeftIcon className="size-4" /> Previous
            </Button>
            {(() => {
              const pages: (number | string)[] = [];
              if (commissionTotalPages <= 5) {
                for (let i = 1; i <= commissionTotalPages; i++) pages.push(i);
              } else {
                pages.push(1);
                if (commissionPage > 3) pages.push('...');
                const start = Math.max(2, commissionPage - 1);
                const end = Math.min(commissionTotalPages - 1, commissionPage + 1);
                for (let i = start; i <= end; i++) pages.push(i);
                if (commissionPage < commissionTotalPages - 2) pages.push('...');
                pages.push(commissionTotalPages);
              }
              return pages.map((page, i) =>
                typeof page === 'string' ? (
                  <span key={`e${i}`} className="px-1">...</span>
                ) : (
                  <Button key={page} variant={page === commissionPage ? 'default' : 'outline'} size="sm" className="min-w-9 h-8 text-xs" onClick={() => setCommissionPage(page)}>
                    {page}
                  </Button>
                )
              );
            })()}
            <Button variant="outline" size="sm" onClick={() => setCommissionPage(Math.min(commissionTotalPages, commissionPage + 1))} disabled={commissionPage === commissionTotalPages} className="h-8">
              Next <ChevronRightIcon className="size-4" />
            </Button>
          </div>
        </div>
      )}

      <Dialog open={!!commissionAction} onOpenChange={(open) => { if (!open && !actionLoading) setCommissionAction(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {commissionAction?.action === 'reject' ? 'Reject commission' : commissionAction?.action === 'pay' ? 'Pay commission' : 'Mark as processing'}
            </DialogTitle>
            <DialogDescription>
              {commissionAction
                ? `${commissionAction.commission.orderNumber} · LKR ${commissionAction.commission.commissionAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                : ''}
            </DialogDescription>
          </DialogHeader>
          {commissionAction?.action === 'reject' && (
            <div className="space-y-1.5">
              <label htmlFor="commission-reject-reason" className="text-sm font-medium">Reason</label>
              <Textarea
                id="commission-reject-reason"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Explain why this commission is being rejected"
              />
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCommissionAction(null)} disabled={actionLoading}>Cancel</Button>
            <Button
              variant={commissionAction?.action === 'reject' ? 'destructive' : 'default'}
              onClick={confirmCommissionAction}
              disabled={commissionAction?.action === 'reject' && !rejectReason.trim()}
              mark={actionLoading && 'busy'}
            >
              Confirm
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={payDialogOpen} onOpenChange={(open) => { if (!open) handleClosePayDialog(); }}>
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{dialogView === 'select' ? 'Pay Batch' : 'Payment Result'}</DialogTitle>
          </DialogHeader>
          {dialogView === 'select' ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Select commissions to pay from <span className="font-semibold text-primary">{selectedAgent?.agentCode}</span>.
              </p>
              {pendingPayment && pendingPayment.commissions.length > 0 ? (
                <>
                  <ScrollArea className="max-h-80">
                    <DataTable
            rows={pendingPayment.commissions}
            getRowKey={(c) => c.id}
            rowClassName={(c) => (selectedPayIds.includes(c.id) ? 'bg-muted/50 ' : '') + 'border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50'}
            columns={[
              { id: 'c0', header: '', width: 'w-10',
                cell: (c) => (
                  <>
                    <input
                      type="checkbox"
                      checked={selectedPayIds.includes(c.id)}
                      onChange={() => togglePaySelection(c.id)}
                    />
                  </>
                ) },
              { id: 'order', header: 'Order', className: 'tabular-nums',
                cell: (c) => (
                  <>
                    {c.orderNumber}
                  </>
                ) },
              { id: 'amount', header: 'Amount', align: 'right', className: 'tabular-nums font-medium',
                cell: (c) => (
                  <>
                    LKR {c.commissionAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </>
                ) },
              { id: 'approved', header: 'Approved', className: 'text-xs',
                cell: (c) => (
                  <>
                    {c.approvedAt ? formatDate(c.approvedAt) : '-'}
                  </>
                ) },
            ]}
          />
                  </ScrollArea>
                  <div className="flex items-center justify-between pt-2 border-t border-border">
                    <p className="text-sm text-muted-foreground">
                      {selectedPayIds.length} of {pendingPayment.commissions.length} selected
                    </p>
                    <Button
                      onClick={handlePayBatch}
                      disabled={selectedPayIds.length === 0 || batchPaying}
                    >
                      {batchPaying ? 'Paying...' : `Pay LKR ${selectedPayIds.reduce((sum, id) => {
                        const c = pendingPayment.commissions.find(x => x.id === id);
                        return sum + (c?.commissionAmount ?? 0);
                      }, 0).toLocaleString(undefined, { minimumFractionDigits: 2 })} (${selectedPayIds.length})`}
                    </Button>
                  </div>
                </>
              ) : (
                <EmptyState icon={Coins} title="No commissions ready for payment" size="sm" className="py-4" />
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {payResult && (
                <>
                  <div className="grid grid-cols-3 gap-4">
                    <Card>
                      <CardContent className="p-4 text-center">
                        <p className="text-sm text-muted-foreground">Total Paid</p>
                        <p className="text-xl font-semibold tabular-nums text-emerald-700">
                          LKR {payResult.totalPaid.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4 text-center">
                        <p className="text-sm text-muted-foreground">Commissions Paid</p>
                        <p className="text-xl font-semibold tabular-nums">{payResult.commissionsPaid}</p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4 text-center">
                        <p className="text-sm text-muted-foreground">Still to pay them</p>
                        <p className="text-xl font-semibold tabular-nums text-purple-600">
                          LKR {payResult.remainingAvailable.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </p>
                      </CardContent>
                    </Card>
                  </div>
                  <ScrollArea className="max-h-60">
                    <DataTable
            rows={payResult.paidCommissions}
            getRowKey={(c) => c.id}
            rowClassName={() => 'has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50'}
            columns={[
              { id: 'order', header: 'Order', className: 'tabular-nums',
                cell: (c) => (
                  <>
                    {c.orderNumber}
                  </>
                ) },
              { id: 'amount', header: 'Amount', align: 'right', className: 'tabular-nums font-medium',
                cell: (c) => (
                  <>
                    LKR {c.commissionAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </>
                ) },
              { id: 'status', header: 'Status',
                cell: () => (
                  <>
                    <Badge variant="success">Paid</Badge>
                  </>
                ) },
            ]}
          />
                  </ScrollArea>
                  <div className="flex justify-end pt-2 border-t border-border">
                    <Button onClick={handleClosePayDialog}>Close</Button>
                  </div>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

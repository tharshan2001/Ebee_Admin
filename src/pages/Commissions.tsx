import { motion } from 'motion/react'
import { staggerContainer } from '../lib/animation'
import { useState, useEffect, useCallback } from 'react';
import { useTourStep } from '@/hooks/useTourStep'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { commissionService, type CommissionResponse, type PendingPaymentResponse, type PayBatchResponse } from '../services/commissionService';
import { agentService, type AgentResponse } from '../services/agentService';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { MetricCard } from '@/components/ui/metric-card';
import { KpiSquircleIcon } from '@/components/dashboard/KpiSquircleIcon';
import { EmptyState } from '@/components/ui/empty-state';
import { Table, TableHeader, TableHead, TableCell } from '@/components/ui/table';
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

const STATUS_BADGES: Record<string, { variant: "success" | "warning" | "error" | "info" | "neutral"; label: string }> = {
  CALCULATED: { variant: 'info', label: 'Calculated' },
  APPROVED: { variant: 'warning', label: 'Approved' },
  PROCESSING: { variant: 'info', label: 'Processing' },
  PAID: { variant: 'success', label: 'Paid' },
  REJECTED: { variant: 'error', label: 'Rejected' },
  CANCELLED: { variant: 'neutral', label: 'Cancelled' },
};

const AGENTS_PER_PAGE = 10;
const COMMISSIONS_PER_PAGE = 10;

export default function Commissions() {
  useTourStep('/commissions')
  const { agentId: agentIdParam } = useParams();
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
        if (r.status === 'fulfilled') next[STAGES[i].key] = { n: r.value.length, total: r.value.reduce((s, c) => s + c.commissionAmount, 0) };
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

  const loadAgentHistory = async (agentId: string) => {
    setCommissionsLoading(true);
    setPendingPaymentLoading(true);
    try {
      const [agent, commissions, pending] = await Promise.all([
        agentService.getAgentById(agentId),
        commissionService.getCommissionsByAgent(agentId),
        commissionService.getPendingPayment(agentId),
      ]);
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
  }, []);

  useEffect(() => {
    if (!agentIdParam) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        setCommissionsLoading(true);
        setPendingPaymentLoading(true);
      }
    });
    Promise.all([
      agentService.getAgentById(agentIdParam),
      commissionService.getCommissionsByAgent(agentIdParam),
      commissionService.getPendingPayment(agentIdParam),
    ]).then(([agent, commissions, pending]) => {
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
                  className={cn('h-8 px-3 rounded-lg border text-sm transition-colors whitespace-nowrap',
                    view === t.key ? 'border-primary/40 bg-primary/8 text-primary font-medium' : 'border-border text-muted-foreground hover:text-foreground hover:bg-muted/50')}>
                  {t.label}{c && c.n > 0 && <span className="ml-1.5 text-xs tabular-nums">{c.n}</span>}
                </button>
              );
            })}
          </div>
          {view === 'agents' && (
            <div className="flex items-center gap-3">
              <div className="relative flex-1 max-w-sm">
                <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Search by agent code or name..."
                  className="pl-8 h-8 text-sm"
                />
              </div>
              <p className="text-xs text-muted-foreground">{agents.length} agents · {totalActive} active · {`LKR ${totalAgentsCommission.toLocaleString(undefined, { minimumFractionDigits: 2 })}`} earned in total</p>
            </div>
          )}
        </div>

        {view !== 'agents' && (
          <div className="flex-1 overflow-y-auto min-h-0">
            {view === 'payouts' ? <PayoutsPanel /> : (() => {
              const st = STAGES.find(x => x.key === view);
              return st ? <CommissionStage key={st.key} stage={st} onChanged={loadStageCounts} /> : null;
            })()}
          </div>
        )}

        {view === 'agents' && <>
        <div data-tour="commissions-breakdown" className="flex-1 overflow-y-auto min-h-0">
          <Card className="border-0 overflow-visible">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <tr>
                    <TableHead>Agent Code</TableHead>
                    {/* Name & District */}
                    <TableHead className="text-right">Rate</TableHead>
                    <TableHead className="text-right">Total Sales</TableHead>
                    <TableHead className="text-right">Total Commission</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right w-16">Action</TableHead>
                  </tr>
                </TableHeader>
                <tbody className="[&_tr:last-child]:border-0">
                  {paginatedAgents.length === 0 ? (
                    <tr className="text-center text-muted-foreground py-8 border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                      <TableCell colSpan={6}><EmptyState icon={UsersIcon} title="No agents found" size="sm" /></TableCell>
                    </tr>
                  ) : paginatedAgents.map((agent) => (
                    <tr key={agent.id} className="group border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                      <TableCell className="font-semibold text-primary">{agent.agentCode}</TableCell>
                      {/* Name & District */}
                      <TableCell className="text-right tabular-nums">{(agent.effectiveCommissionRate ?? agent.commissionRate)}%</TableCell>
                      <TableCell className="text-right tabular-nums">LKR {(agentSalesMap.get(agent.id) ?? agent.totalSales).toLocaleString()}</TableCell>
                      <TableCell className="text-right tabular-nums font-medium">
                        LKR {agent.totalCommission.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={agent.isActive ? 'text-brand-green-deep border-brand-green/30' : 'text-muted-foreground border-gray-300'}>
                          {agent.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end opacity-70 group-hover:opacity-100 transition-opacity">
                          <Button variant="ghost" size="icon-sm" onClick={() => viewAgentHistory(agent)}>
                            <ArrowRight className="size-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </CardContent>
          </Card>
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
            <Button variant="ghost" size="sm" onClick={backToList} className="-ml-2">
              <ArrowLeft className="size-4 mr-1" /> All Agents
            </Button>
            <div className="text-sm">
              <span className="font-semibold text-primary">{selectedAgent?.agentCode}</span>
              {/* name & district comment out */}
            </div>
          </div>
          {(pendingPayment?.processingCount ?? 0) > 0 && (
            <Button variant="outline" size="sm" onClick={() => { setSelectedPayIds([]); setDialogView('select'); setPayResult(null); setPayDialogOpen(true); }} className="gap-1">
              <CreditCardIcon className="size-3.5" /> Pay Batch
            </Button>
          )}
        </div>

        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <motion.div>
            <MetricCard icon={() => <KpiSquircleIcon icon={Clock} gradient="from-blue-400 to-blue-600" />} variant="squircle" label="Pending Approval" value={`LKR ${totalCalculated.toLocaleString(undefined, { minimumFractionDigits: 2 })}`} />
           </motion.div>
           <motion.div>
            <MetricCard icon={() => <KpiSquircleIcon icon={ShieldCheckIcon} gradient="from-amber-400 to-amber-600" />} variant="squircle" label="Approved / Processing" value={`LKR ${totalApprovedProcessing.toLocaleString(undefined, { minimumFractionDigits: 2 })}`} />
           </motion.div>
           <motion.div>
            <MetricCard icon={() => <KpiSquircleIcon icon={WalletIcon} gradient="from-purple-400 to-purple-600" />} variant="squircle" label="Pending Payment" value={pendingPaymentLoading ? '...' : `LKR ${(pendingPayment?.totalAvailable ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`} />
           </motion.div>
           <motion.div>
            <MetricCard icon={() => <KpiSquircleIcon icon={CheckCheckIcon} gradient="from-emerald-400 to-emerald-600" />} variant="squircle" label="Total Paid" value={`LKR ${totalPaid.toLocaleString(undefined, { minimumFractionDigits: 2 })}`} />
          </motion.div>
        </motion.div>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        <Card className="border-0 overflow-visible">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <tr>
                  <TableHead>Order</TableHead>
                  <TableHead className="text-right">Order Amount</TableHead>
                  <TableHead className="text-right">Rate</TableHead>
                  <TableHead className="text-right">Commission</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right w-24">Action</TableHead>
                </tr>
              </TableHeader>
              <tbody className="[&_tr:last-child]:border-0">
                {commissionsLoading ? (
                  <tr className="text-center py-8 text-muted-foreground border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                    <TableCell colSpan={7}><SkeletonTable rows={5} /></TableCell>
                  </tr>
                ) : paginatedCommissions.length === 0 ? (
                  <tr className="text-center py-8 text-muted-foreground border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                    <TableCell colSpan={7}><EmptyState icon={Coins} title="No commissions found for this agent" size="sm" /></TableCell>
                  </tr>
                ) : paginatedCommissions.map((c) => {
                  const badge = STATUS_BADGES[c.status];
                  return (
                    <tr key={c.id} className="group border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                      <TableCell className="tabular-nums">{c.orderNumber}</TableCell>
                      <TableCell className="text-right tabular-nums">LKR {c.orderAmount.toLocaleString()}</TableCell>
                      <TableCell className="text-right tabular-nums">{c.commissionRate}%</TableCell>
                      <TableCell className="text-right tabular-nums font-medium">
                        LKR {c.commissionAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </TableCell>
                      <TableCell className="text-xs">
                        {new Date(c.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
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
                              <CreditCardIcon className="size-3.5 text-emerald-600" />
                              <span className="text-xs leading-none text-emerald-600 font-medium">Pay</span>
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </CardContent>
        </Card>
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
              disabled={actionLoading || (commissionAction?.action === 'reject' && !rejectReason.trim())}
            >
              {actionLoading ? 'Working…' : 'Confirm'}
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
                    <Table>
                      <TableHeader>
                        <tr>
                          <TableHead className="w-10"></TableHead>
                          <TableHead>Order</TableHead>
                          <TableHead className="text-right">Amount</TableHead>
                          <TableHead>Approved</TableHead>
                        </tr>
                      </TableHeader>
                      <tbody className="[&_tr:last-child]:border-0">
                        {pendingPayment.commissions.map((c) => (
                          <tr key={c.id} className={(selectedPayIds.includes(c.id) ? 'bg-muted/50 ' : '') + 'border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50'}>
                            <TableCell>
                              <input
                                type="checkbox"
                                checked={selectedPayIds.includes(c.id)}
                                onChange={() => togglePaySelection(c.id)}
                                className="accent-brand-green size-4"
                              />
                            </TableCell>
                            <TableCell className="tabular-nums">{c.orderNumber}</TableCell>
                            <TableCell className="text-right tabular-nums font-medium">
                              LKR {c.commissionAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </TableCell>
                            <TableCell className="text-xs">{c.approvedAt ? new Date(c.approvedAt).toLocaleDateString() : '-'}</TableCell>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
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
                        <p className="text-xl font-semibold tabular-nums text-emerald-600">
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
                        <p className="text-sm text-muted-foreground">Remaining</p>
                        <p className="text-xl font-semibold tabular-nums text-purple-600">
                          LKR {payResult.remainingAvailable.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </p>
                      </CardContent>
                    </Card>
                  </div>
                  <ScrollArea className="max-h-60">
                    <Table>
                      <TableHeader>
                        <tr>
                          <TableHead>Order</TableHead>
                          <TableHead className="text-right">Amount</TableHead>
                          <TableHead>Status</TableHead>
                        </tr>
                      </TableHeader>
                      <tbody className="[&_tr:last-child]:border-0">
                        {payResult.paidCommissions.map((c) => (
                          <tr key={c.id} className="border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                            <TableCell className="tabular-nums">{c.orderNumber}</TableCell>
                            <TableCell className="text-right tabular-nums font-medium">
                              LKR {c.commissionAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </TableCell>
                            <TableCell>
                              <Badge variant="success">Paid</Badge>
                            </TableCell>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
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

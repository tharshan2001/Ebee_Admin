import { RollingCount } from '@/components/ui/rolling-count'
import { GlideHighlight } from '@/components/ui/glide-highlight'
import { useLiveSignal } from '@/hooks/useLiveSignal'
import { useState, useEffect, useCallback } from 'react';
import { useAuthStore } from '@/stores/authStore'
import { useTourStep } from '@/hooks/useTourStep'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { commissionService, type CommissionResponse, type CommissionStatus, type StageTotals, type PendingPaymentResponse, type PayBatchResponse } from '../services/commissionService';
import { agentService, type AgentResponse } from '../services/agentService';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { KpiStrip } from '@/components/ui/kpi-strip';
import { EmptyState } from '@/components/ui/empty-state';
import { DataTable } from '@/components/ui/data-table'
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { CommissionStage, PayoutsPanel } from '@/components/commissions/CommissionStages';
import { AgentCommissionList } from '@/components/commissions/AgentCommissionList';
import { AgentCommissionHistory } from '@/components/commissions/AgentCommissionHistory';
import { STAGES } from '@/components/commissions/stages';
import { cn } from '@/lib/utils';
import { ArrowLeft, Clock, Coins } from 'lucide-react'
import { CreditCardIcon, WalletIcon, ShieldCheckIcon, CheckCheckIcon } from '@animateicons/react/lucide';
import { formatDate } from '@/lib/date'

/** Stands for the signed-in agent, who may not look anyone up by id. */
const OWN = 'me';
const loadHistory = (agentId: string) => Promise.all(agentId === OWN
  ? [agentService.getMe(), commissionService.getStageTotals({ mine: true }), commissionService.getMyPendingPayment()] as const
  : [agentService.getAgentById(agentId), commissionService.getStageTotals({ agentId }), commissionService.getPendingPayment(agentId)] as const);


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
  // List view tab: agents, one of the commission stages, or payout statements.
  const view = searchParams.get('view') || 'agents';
  const [stageTotals, setStageTotals] = useState<StageTotals | null>(null);
  const loadStageCounts = useCallback(() => {
    commissionService.getStageTotals().then(setStageTotals).catch(() => {});
  }, []);
  useEffect(() => { if (!agentIdParam) loadStageCounts(); }, [agentIdParam, loadStageCounts]);

  const [selectedAgent, setSelectedAgent] = useState<AgentResponse | null>(null);
  const [historyTotals, setHistoryTotals] = useState<StageTotals | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [commissionAction, setCommissionAction] = useState<{ action: 'process' | 'pay' | 'reject'; commission: CommissionResponse } | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [pendingPayment, setPendingPayment] = useState<PendingPaymentResponse | null>(null);
  const [pendingPaymentLoading, setPendingPaymentLoading] = useState(false);
  const [payDialogOpen, setPayDialogOpen] = useState(false);
  const [dialogView, setDialogView] = useState<'select' | 'result'>('select');
  const [selectedPayIds, setSelectedPayIds] = useState<string[]>([]);
  const [payResult, setPayResult] = useState<PayBatchResponse | null>(null);
  const [batchPaying, setBatchPaying] = useState(false);

  const [live, setLive] = useState(0);
  useLiveSignal('/topic/commissions', () => {
    setLive(n => n + 1);
    if (!agentIdParam) loadStageCounts();
    if (agentIdParam) loadHistory(agentIdParam).then(([, totals, pending]) => { setHistoryTotals(totals); setPendingPayment(pending); }).catch(() => {});
  });

  const loadAgentHistory = async (agentId: string) => {
    setPendingPaymentLoading(true);
    try {
      const [agent, totals, pending] = await loadHistory(agentId);
      setSelectedAgent(agent);
      setHistoryTotals(totals);
      setPendingPayment(pending);
    } catch {
      setSelectedAgent(null);
      setHistoryTotals(null);
      setPendingPayment(null);
    } finally {
      setPendingPaymentLoading(false);
    }
  };

  useEffect(() => {
    if (!agentIdParam) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        setPendingPaymentLoading(true);
      }
    });
    loadHistory(agentIdParam).then(([agent, totals, pending]) => {
      if (cancelled) return;
      setSelectedAgent(agent);
      setHistoryTotals(totals);
      setPendingPayment(pending);
    }).catch(() => {
      if (cancelled) return;
      setSelectedAgent(null);
      setHistoryTotals(null);
      setPendingPayment(null);
    }).finally(() => {
      if (cancelled) return;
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
      setCommissionAction(null);
      setLive(n => n + 1);
      loadHistory(selectedAgent!.id).then(([, totals, pending]) => { setHistoryTotals(totals); setPendingPayment(pending); }).catch(() => {});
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
    setLive(n => n + 1);
    if (agentIdParam) loadAgentHistory(agentIdParam);
  };

  // --- Agent List View ---

  if (!isHistoryView) {
    return (
      <div className="flex flex-col h-full overflow-hidden">
        <div className="shrink-0 pb-4 space-y-3">
          <div role="tablist" aria-label="Commissions" className="flex flex-wrap gap-1">
            {[{ key: 'agents', label: 'Agents' }, ...STAGES.map(st => ({ key: st.key, label: st.label })), { key: 'payouts', label: 'Payouts' }].map(t => {
              const stage = STAGES.find(st => st.key === t.key);
              const n = stage ? stageTotals?.[stage.status].count ?? 0 : 0;
              return (
                <button key={t.key} type="button" role="tab" aria-selected={view === t.key}
                  onClick={() => updateSearchParams({ view: t.key === 'agents' ? undefined : t.key, search: undefined, page: undefined })}
                  className={cn('relative isolate h-8 px-3 rounded-lg border text-sm transition-colors whitespace-nowrap',
                    view === t.key ? 'border-transparent text-primary font-medium' : 'border-border text-muted-foreground hover:text-foreground hover:bg-muted/50')}>
                  {view === t.key && <GlideHighlight group="commissions" radius={12} className="-inset-px border border-primary/40 bg-primary/8 shadow-none" />}
                  {t.label}{n > 0 && <span className="ml-1.5 text-xs tabular-nums"><RollingCount value={n} /></span>}
                </button>
              );
            })}
          </div>
        </div>

        {view !== 'agents' && (
          <div className="flex-1 min-h-0">
            {view === 'payouts' ? <PayoutsPanel /> : (() => {
              const st = STAGES.find(x => x.key === view);
              return st ? <CommissionStage live={live} key={st.key} stage={st} total={stageTotals?.[st.status].toPay} onChanged={loadStageCounts} /> : null;
            })()}
          </div>
        )}

        {view === 'agents' && <AgentCommissionList onOpen={viewAgentHistory} />}
      </div>
    );
  }

  // --- Commission History View ---

  const amount = (...stages: CommissionStatus[]) => stages.reduce((sum, st) => sum + (historyTotals?.[st].amount ?? 0), 0);
  const totalCalculated = amount('CALCULATED');
  const totalApprovedProcessing = amount('APPROVED', 'PROCESSING');
  const totalPaid = amount('PAID');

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

      <AgentCommissionHistory key={agentIdParam} agentId={isAgent ? null : agentIdParam} version={live} busy={actionLoading} onAction={openCommissionAction} />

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

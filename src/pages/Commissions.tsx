import { motion } from 'motion/react'
import { staggerContainer, staggerItem } from '../lib/animation'
import { useState, useEffect, useCallback } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { commissionService, type CommissionResponse, type PendingPaymentResponse, type PayBatchResponse } from '../services/commissionService';
import { agentService, type AgentResponse } from '../services/agentService';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableHeader, TableBody, TableHead, TableCell } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { DollarSign, Search, ChevronLeft, ChevronRight, ArrowLeft, ArrowRight, XCircle, Play, CreditCard, Wallet, Users, UserCheck, Clock, ShieldCheck, CheckCheck } from 'lucide-react';

const STATUS_BADGES: Record<string, { className: string; label: string }> = {
  CALCULATED: { className: 'text-blue-600 border-blue-200', label: 'Calculated' },
  APPROVED: { className: 'text-amber-600 border-amber-200', label: 'Approved' },
  PROCESSING: { className: 'text-purple-600 border-purple-200', label: 'Processing' },
  PAID: { className: 'text-emerald-600 border-emerald-200', label: 'Paid' },
  REJECTED: { className: 'text-destructive border-destructive/30', label: 'Rejected' },
  CANCELLED: { className: 'text-gray-500 border-gray-300', label: 'Cancelled' },
};

const AGENTS_PER_PAGE = 10;
const COMMISSIONS_PER_PAGE = 10;

export default function Commissions() {
  const { agentId: agentIdParam } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const isHistoryView = !!agentIdParam;
  const search = searchParams.get('search') || '';
  const agentPage = parseInt(searchParams.get('page') || '1', 10);
  const commissionPage = parseInt(searchParams.get('cp') || '1', 10);

  const [agents, setAgents] = useState<AgentResponse[]>([]);
  const [agentsLoading, setAgentsLoading] = useState(true);
  const [selectedAgent, setSelectedAgent] = useState<AgentResponse | null>(null);
  const [agentCommissions, setAgentCommissions] = useState<CommissionResponse[]>([]);
  const [commissionsLoading, setCommissionsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [allCommissions, setAllCommissions] = useState<CommissionResponse[]>([]);
  const [pendingPayment, setPendingPayment] = useState<PendingPaymentResponse | null>(null);
  const [pendingPaymentLoading, setPendingPaymentLoading] = useState(false);
  const [payDialogOpen, setPayDialogOpen] = useState(false);
  const [dialogView, setDialogView] = useState<'select' | 'result'>('select');
  const [selectedPayIds, setSelectedPayIds] = useState<string[]>([]);
  const [payResult, setPayResult] = useState<PayBatchResponse | null>(null);
  const [batchPaying, setBatchPaying] = useState(false);

  useEffect(() => {
    fetchAgents();
    fetchAllCommissions();
  }, []);

  useEffect(() => {
    if (agentIdParam) {
      loadAgentHistory(agentIdParam);
    } else {
      setSelectedAgent(null);
      setAgentCommissions([]);
    }
  }, [agentIdParam]);

  const fetchAgents = async () => {
    try {
      setAgentsLoading(true);
      const data = await agentService.getAllAgents();
      setAgents(data);
    } catch (err) {
      console.error('Failed to load agents:', err);
    } finally {
      setAgentsLoading(false);
    }
  };

  const fetchAllCommissions = async () => {
    try {
      const data = await commissionService.getAllCommissions();
      setAllCommissions(data);
    } catch {
      console.error('Failed to load commissions');
    }
  };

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

  const handleAction = async (action: string, commission: CommissionResponse) => {
    setActionLoading(true);
    try {
      switch (action) {
        case 'process':
          await commissionService.markAsProcessing(commission.id);
          toast.success('Commission marked as processing');
          break;
        case 'pay':
          await commissionService.markAsPaid(commission.id);
          toast.success('Commission paid');
          break;
        case 'reject': {
          const reason = prompt('Rejection reason:');
          if (!reason) { setActionLoading(false); return; }
          await commissionService.rejectCommission(commission.id, reason);
          toast.success('Commission rejected');
          break;
        }
      }
      const data = await commissionService.getCommissionsByAgent(selectedAgent!.id);
      setAgentCommissions(data);
    } catch (err: any) {
      toast.error(err.response?.data?.message || `Failed to ${action} commission`);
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
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Batch payment failed');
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
      return <div className="flex justify-center p-8 text-muted-foreground">Loading agents...</div>;
    }

    const totalActive = agents.filter(a => a.isActive).length;
    const totalAgentsCommission = agents.reduce((s, a) => s + a.totalCommission, 0);

    return (
      <div className="flex flex-col h-full overflow-hidden">
        <div className="shrink-0 pb-4 space-y-3 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Search by agent code or name..."
                className="pl-8 h-8 text-sm"
              />
            </div>

          </div>

           <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <motion.div variants={staggerItem}>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-blue-600/10 p-2">
                    <Users className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Total Agents</p>
                    <p className="text-2xl font-semibold tracking-tight tabular-nums">{agents.length}</p>
                  </div>
                </div>
              </CardContent>
            </Card></motion.div>
            <motion.div variants={staggerItem}>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-emerald-600/10 p-2">
                    <UserCheck className="h-5 w-5 text-emerald-600" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Active Agents</p>
                    <p className="text-2xl font-semibold tracking-tight tabular-nums">{totalActive}</p>
                  </div>
                </div>
              </CardContent>
            </Card></motion.div>
            <motion.div variants={staggerItem}>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-amber-600/10 p-2">
                    <DollarSign className="h-5 w-5 text-amber-600" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Total Commission (All)</p>
                    <p className="text-2xl font-semibold tracking-tight tabular-nums">
                      LKR {totalAgentsCommission.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card></motion.div>
          </motion.div>
        </div>

        <div className="flex-1 overflow-y-auto min-h-0">
          <Card className="border-0 overflow-visible">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <motion.tr>
                    <TableHead>Agent Code</TableHead>
                    {/* Name & District */}
                    <TableHead className="text-right">Rate</TableHead>
                    <TableHead className="text-right">Total Sales</TableHead>
                    <TableHead className="text-right">Total Commission</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right w-16">Action</TableHead>
                  </motion.tr>
                </TableHeader>
                <motion.tbody variants={staggerContainer} initial="hidden" animate="visible" className="[&_tr:last-child]:border-0">
                  {paginatedAgents.length === 0 ? (
                    <motion.tr variants={staggerItem} className="text-center text-muted-foreground py-8 border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-8">No agents found</TableCell>
                    </motion.tr>
                  ) : paginatedAgents.map((agent) => (
                    <motion.tr key={agent.id} variants={staggerItem} className="group border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                      <TableCell className="font-medium">{agent.agentCode}</TableCell>
                      {/* Name & District */}
                      <TableCell className="text-right tabular-nums">{agent.commissionRate}%</TableCell>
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
                    </motion.tr>
                  ))}
                </motion.tbody>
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
                <ChevronLeft className="size-4" /> Previous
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
                Next <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        )}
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
              <span className="font-semibold">{selectedAgent?.agentCode}</span>
              {/* name & district comment out */}
            </div>
          </div>
          {(pendingPayment?.processingCount ?? 0) > 0 && (
            <Button variant="outline" size="sm" onClick={() => { setSelectedPayIds([]); setDialogView('select'); setPayResult(null); setPayDialogOpen(true); }} className="gap-1">
              <CreditCard className="size-3.5" /> Pay Batch
            </Button>
          )}
        </div>

        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <motion.div variants={staggerItem}>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-blue-600/10 p-2">
                    <Clock className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Pending Approval</p>
                  <p className="text-2xl font-semibold tracking-tight tabular-nums text-blue-600">
                    LKR {totalCalculated.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </p>
                  <p className="text-xs text-muted-foreground">{agentCommissions.filter(c => c.status === 'CALCULATED').length} commission(s)</p>
                </div>
              </div>
            </CardContent>
            </Card></motion.div>
          <motion.div variants={staggerItem}>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-amber-600/10 p-2">
                    <ShieldCheck className="h-5 w-5 text-amber-600" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Approved / Processing</p>
                  <p className="text-2xl font-semibold tracking-tight tabular-nums text-amber-600">
                    LKR {totalApprovedProcessing.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </p>
                  <p className="text-xs text-muted-foreground">{agentCommissions.filter(c => c.status === 'APPROVED' || c.status === 'PROCESSING').length} commission(s)</p>
                </div>
              </div>
            </CardContent>
            </Card></motion.div>
          <motion.div variants={staggerItem}>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-purple-600/10 p-2">
                  <Wallet className="h-5 w-5 text-purple-600" />
                </div>
                <div className="flex-1">
                  <p className="text-sm text-muted-foreground">Pending Payment</p>
                  <p className="text-2xl font-semibold tracking-tight tabular-nums text-purple-600">
                    {pendingPaymentLoading ? '...' : `LKR ${(pendingPayment?.totalAvailable ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
                  </p>
                  <p className="text-xs text-muted-foreground">{pendingPayment?.processingCount ?? 0} commission(s) ready</p>
                </div>
              </div>
            </CardContent>
            </Card></motion.div>
          <motion.div variants={staggerItem}>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-emerald-600/10 p-2">
                    <CheckCheck className="h-5 w-5 text-emerald-600" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Total Paid</p>
                  <p className="text-2xl font-semibold tracking-tight tabular-nums text-emerald-600">
                    LKR {totalPaid.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </p>
                  <p className="text-xs text-muted-foreground">{agentCommissions.filter(c => c.status === 'PAID').length} commission(s)</p>
                </div>
              </div>
            </CardContent>
            </Card></motion.div>
        </motion.div>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        <Card className="border-0 overflow-visible">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <motion.tr>
                  <TableHead>Order</TableHead>
                  <TableHead className="text-right">Order Amount</TableHead>
                  <TableHead className="text-right">Rate</TableHead>
                  <TableHead className="text-right">Commission</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right w-24">Action</TableHead>
                </motion.tr>
              </TableHeader>
              <motion.tbody variants={staggerContainer} initial="hidden" animate="visible" className="[&_tr:last-child]:border-0">
                {commissionsLoading ? (
                  <motion.tr variants={staggerItem} className="text-center py-8 text-muted-foreground border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Loading commissions...</TableCell>
                  </motion.tr>
                ) : paginatedCommissions.length === 0 ? (
                  <motion.tr variants={staggerItem} className="text-center py-8 text-muted-foreground border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No commissions found for this agent</TableCell>
                  </motion.tr>
                ) : paginatedCommissions.map((c) => {
                  const badge = STATUS_BADGES[c.status];
                  return (
                    <motion.tr key={c.id} variants={staggerItem} className="group border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                      <TableCell className="tabular-nums">{c.orderNumber}</TableCell>
                      <TableCell className="text-right tabular-nums">LKR {c.orderAmount.toLocaleString()}</TableCell>
                      <TableCell className="text-right tabular-nums">{c.commissionRate}%</TableCell>
                      <TableCell className="text-right tabular-nums font-medium">
                        LKR {c.commissionAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={badge.className}>{badge.label}</Badge>
                      </TableCell>
                      <TableCell className="text-xs">
                        {new Date(c.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-0.5 opacity-70 group-hover:opacity-100 transition-opacity">
                          {c.status === 'CALCULATED' && (
                            <Button variant="ghost" size="sm" onClick={() => handleAction('reject', c)} disabled={actionLoading} className="h-auto flex-col gap-0.5 px-1.5 py-1">
                              <XCircle className="size-3.5 text-destructive" />
                              <span className="text-[10px] leading-none text-destructive font-medium">Reject</span>
                            </Button>
                          )}
                          {c.status === 'APPROVED' && (
                            <Button variant="ghost" size="sm" onClick={() => handleAction('process', c)} disabled={actionLoading} className="h-auto flex-col gap-0.5 px-1.5 py-1">
                              <Play className="size-3.5 text-purple-600" />
                              <span className="text-[10px] leading-none text-purple-600 font-medium">Process</span>
                            </Button>
                          )}
                          {c.status === 'PROCESSING' && (
                            <Button variant="ghost" size="sm" onClick={() => handleAction('pay', c)} disabled={actionLoading} className="h-auto flex-col gap-0.5 px-1.5 py-1">
                              <CreditCard className="size-3.5 text-emerald-600" />
                              <span className="text-[10px] leading-none text-emerald-600 font-medium">Pay</span>
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </motion.tr>
                  );
                })}
              </motion.tbody>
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
              <ChevronLeft className="size-4" /> Previous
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
              Next <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      <Dialog open={payDialogOpen} onOpenChange={(open) => { if (!open) handleClosePayDialog(); }}>
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{dialogView === 'select' ? 'Pay Batch' : 'Payment Result'}</DialogTitle>
          </DialogHeader>
          {dialogView === 'select' ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Select commissions to pay from <span className="font-medium text-foreground">{selectedAgent?.agentCode}</span>.
              </p>
              {pendingPayment && pendingPayment.commissions.length > 0 ? (
                <>
                  <ScrollArea className="max-h-80">
                    <Table>
                      <TableHeader>
                        <motion.tr>
                          <TableHead className="w-10"></TableHead>
                          <TableHead>Order</TableHead>
                          <TableHead className="text-right">Amount</TableHead>
                          <TableHead>Approved</TableHead>
                        </motion.tr>
                      </TableHeader>
                      <motion.tbody variants={staggerContainer} initial="hidden" animate="visible" className="[&_tr:last-child]:border-0">
                        {pendingPayment.commissions.map((c) => (
                          <motion.tr key={c.id} variants={staggerItem} className={(selectedPayIds.includes(c.id) ? 'bg-muted/50 ' : '') + 'border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50'}>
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
                          </motion.tr>
                        ))}
                      </motion.tbody>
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
                <p className="text-sm text-muted-foreground py-4">No commissions ready for payment.</p>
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
                        <motion.tr>
                          <TableHead>Order</TableHead>
                          <TableHead className="text-right">Amount</TableHead>
                          <TableHead>Status</TableHead>
                        </motion.tr>
                      </TableHeader>
                      <motion.tbody variants={staggerContainer} initial="hidden" animate="visible" className="[&_tr:last-child]:border-0">
                        {payResult.paidCommissions.map((c) => (
                          <motion.tr key={c.id} variants={staggerItem} className="border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50">
                            <TableCell className="tabular-nums">{c.orderNumber}</TableCell>
                            <TableCell className="text-right tabular-nums font-medium">
                              LKR {c.commissionAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-emerald-600 border-emerald-200">Paid</Badge>
                            </TableCell>
                          </motion.tr>
                        ))}
                      </motion.tbody>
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

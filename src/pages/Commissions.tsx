import { useState, useEffect } from 'react';
import { commissionService, type CommissionResponse, type CommissionStatus } from '../services/commissionService';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Lock, DollarSign, BarChart3, Eye, CheckCircle2, XCircle, Play, CreditCard, Search, ChevronLeft, ChevronRight } from 'lucide-react';

const STATUS_BADGES: Record<CommissionStatus, { className: string; label: string }> = {
  CALCULATED: { className: 'text-blue-600 border-blue-200', label: 'Calculated' },
  APPROVED: { className: 'text-amber-600 border-amber-200', label: 'Approved' },
  PROCESSING: { className: 'text-purple-600 border-purple-200', label: 'Processing' },
  PAID: { className: 'text-emerald-600 border-emerald-200', label: 'Paid' },
  REJECTED: { className: 'text-destructive border-destructive/30', label: 'Rejected' },
  CANCELLED: { className: 'text-gray-500 border-gray-300', label: 'Cancelled' },
};

const STATUS_FLOW: CommissionStatus[] = ['CALCULATED', 'APPROVED', 'PROCESSING', 'PAID'];

const ITEMS_PER_PAGE = 10;

export default function Commissions() {
  const [commissions, setCommissions] = useState<CommissionResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [viewingCommission, setViewingCommission] = useState<CommissionResponse | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    fetchCommissions();
  }, []);

  const fetchCommissions = async () => {
    try {
      setLoading(true);
      const data = await commissionService.getAllCommissions();
      setCommissions(data);
    } catch (err) {
      console.error('Failed to load commissions:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (action: string, commission: CommissionResponse) => {
    setActionLoading(true);
    try {
      switch (action) {
        case 'approve':
          await commissionService.approveCommission(commission.id);
          break;
        case 'process':
          await commissionService.markAsProcessing(commission.id);
          break;
        case 'pay':
          await commissionService.markAsPaid(commission.id);
          break;
        case 'reject': {
          const reason = prompt('Rejection reason:');
          if (!reason) { setActionLoading(false); return; }
          await commissionService.rejectCommission(commission.id, reason);
          break;
        }
      }
      fetchCommissions();
      setViewingCommission(null);
    } catch (err: any) {
      alert(err.response?.data?.message || `Failed to ${action} commission`);
    } finally {
      setActionLoading(false);
    }
  };

  const getNextAction = (status: CommissionStatus): { action: string; label: string; variant: 'default' | 'destructive' | 'secondary' } | null => {
    switch (status) {
      case 'CALCULATED': return { action: 'approve', label: 'Approve', variant: 'default' };
      case 'APPROVED': return { action: 'process', label: 'Mark Processing', variant: 'secondary' };
      case 'PROCESSING': return { action: 'pay', label: 'Mark Paid', variant: 'default' };
      default: return null;
    }
  };

  const totalCalculated = commissions.filter(c => c.status === 'CALCULATED').reduce((s, c) => s + c.commissionAmount, 0);
  const totalApproved = commissions.filter(c => c.status === 'APPROVED').reduce((s, c) => s + c.commissionAmount, 0);
  const totalPaid = commissions.filter(c => c.status === 'PAID').reduce((s, c) => s + c.commissionAmount, 0);

  const filteredCommissions = commissions.filter(c => {
    if (statusFilter && c.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!c.agentName.toLowerCase().includes(q) && !c.orderNumber.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const totalPages = Math.ceil(filteredCommissions.length / ITEMS_PER_PAGE);
  const paginatedCommissions = filteredCommissions.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  if (loading) return <div className="flex justify-center p-8 text-muted-foreground">Loading commissions...</div>;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="shrink-0 pb-4 space-y-4 bg-background">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-blue-600/10 p-2">
                  <BarChart3 className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Pending Approval</p>
                  <p className="text-2xl font-semibold tabular-nums text-blue-600">
                    LKR {totalCalculated.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </p>
                  <p className="text-xs text-muted-foreground">{commissions.filter(c => c.status === 'CALCULATED').length} commission(s)</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-amber-600/10 p-2">
                  <Lock className="h-5 w-5 text-amber-600" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Approved / Processing</p>
                  <p className="text-2xl font-semibold tabular-nums text-amber-600">
                    LKR {totalApproved.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </p>
                  <p className="text-xs text-muted-foreground">{commissions.filter(c => c.status === 'APPROVED' || c.status === 'PROCESSING').length} commission(s)</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-emerald-600/10 p-2">
                  <DollarSign className="h-5 w-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Paid</p>
                  <p className="text-2xl font-semibold tabular-nums text-emerald-600">
                    LKR {totalPaid.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </p>
                  <p className="text-xs text-muted-foreground">{commissions.filter(c => c.status === 'PAID').length} commission(s)</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex gap-4 items-center">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by agent or order number..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
              className="pl-10"
            />
          </div>
          <Select value={statusFilter} onValueChange={(v) => { if (v !== null) { setStatusFilter(v); setCurrentPage(1); } }}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Statuses</SelectItem>
              {Object.entries(STATUS_BADGES).map(([value, badge]) => (
                <SelectItem key={value} value={value}>{badge.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="font-normal text-muted-foreground">Agent</TableHead>
                  <TableHead className="font-normal text-muted-foreground">Order</TableHead>
                  <TableHead className="font-normal text-muted-foreground text-right">Order Amount</TableHead>
                  <TableHead className="font-normal text-muted-foreground text-right">Rate</TableHead>
                  <TableHead className="font-normal text-muted-foreground text-right">Commission</TableHead>
                  <TableHead className="font-normal text-muted-foreground">Status</TableHead>
                  <TableHead className="font-normal text-muted-foreground text-right w-16">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedCommissions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8">No commissions found</TableCell>
                  </TableRow>
                ) : paginatedCommissions.map((commission) => {
                  const badge = STATUS_BADGES[commission.status];
                  const nextAction = getNextAction(commission.status);
                  return (
                    <TableRow key={commission.id} className="group hover:bg-muted/50">
                      <TableCell className="font-medium text-foreground">{commission.agentName}</TableCell>
                      <TableCell className="text-muted-foreground tabular-nums">{commission.orderNumber}</TableCell>
                      <TableCell className="text-right tabular-nums">LKR {commission.orderAmount.toLocaleString()}</TableCell>
                      <TableCell className="text-right tabular-nums">{commission.commissionRate}%</TableCell>
                      <TableCell className="text-right tabular-nums font-medium">
                        LKR {commission.commissionAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={badge.className}>{badge.label}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1 opacity-70 group-hover:opacity-100 transition-opacity">
                          <Button variant="ghost" size="icon-sm" onClick={() => setViewingCommission(commission)}>
                            <Eye className="size-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {!loading && totalPages > 1 && (
        <div className="shrink-0 bg-background pt-3 pb-1 flex items-center justify-between text-sm text-muted-foreground">
          <p>
            Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1}&ndash;
            {Math.min(currentPage * ITEMS_PER_PAGE, filteredCommissions.length)} of {filteredCommissions.length}
          </p>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>
              <ChevronLeft className="size-4" /> Previous
            </Button>
            {(() => {
              const pages: (number | string)[] = [];
              if (totalPages <= 5) {
                for (let i = 1; i <= totalPages; i++) pages.push(i);
              } else {
                pages.push(1);
                if (currentPage > 3) pages.push('...');
                const start = Math.max(2, currentPage - 1);
                const end = Math.min(totalPages - 1, currentPage + 1);
                for (let i = start; i <= end; i++) pages.push(i);
                if (currentPage < totalPages - 2) pages.push('...');
                pages.push(totalPages);
              }
              return pages.map((page, i) =>
                typeof page === 'string' ? (
                  <span key={`e${i}`} className="px-1">...</span>
                ) : (
                  <Button key={page} variant={page === currentPage ? 'default' : 'outline'} size="sm" className="min-w-9" onClick={() => setCurrentPage(page)}>
                    {page}
                  </Button>
                )
              );
            })()}
            <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>
              Next <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      <Dialog open={!!viewingCommission} onOpenChange={(open) => { if (!open) setViewingCommission(null); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Commission Details</DialogTitle>
            {viewingCommission && (
              <DialogDescription>
                {viewingCommission.orderNumber} &middot; {viewingCommission.agentName}
              </DialogDescription>
            )}
          </DialogHeader>

          {viewingCommission && (
            <div className="space-y-4">
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Agent:</span>
                  <span className="font-medium">{viewingCommission.agentName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Order:</span>
                  <span className="font-medium tabular-nums">{viewingCommission.orderNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Order Amount:</span>
                  <span>LKR {viewingCommission.orderAmount.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Commission Rate:</span>
                  <span>{viewingCommission.commissionRate}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Commission Amount:</span>
                  <span className="font-bold text-emerald-600">
                    LKR {viewingCommission.commissionAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Status:</span>
                  <Badge variant="outline" className={STATUS_BADGES[viewingCommission.status].className}>
                    {STATUS_BADGES[viewingCommission.status].label}
                  </Badge>
                </div>
                {viewingCommission.calculatedAt && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Calculated:</span>
                    <span>{new Date(viewingCommission.calculatedAt).toLocaleString()}</span>
                  </div>
                )}
                {viewingCommission.approvedAt && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Approved:</span>
                    <span>{new Date(viewingCommission.approvedAt).toLocaleString()}</span>
                  </div>
                )}
                {viewingCommission.paidAt && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Paid:</span>
                    <span>{new Date(viewingCommission.paidAt).toLocaleString()}</span>
                  </div>
                )}
                {viewingCommission.errorMessage && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Error:</span>
                    <span className="text-destructive">{viewingCommission.errorMessage}</span>
                  </div>
                )}
                {viewingCommission.notes && (
                  <div>
                    <span className="text-muted-foreground">Notes:</span>
                    <p className="mt-1">{viewingCommission.notes}</p>
                  </div>
                )}
              </div>

              <div className="flex gap-2 flex-wrap">
                {viewingCommission.status === 'CALCULATED' && (
                  <>
                    <Button onClick={() => handleAction('approve', viewingCommission)} disabled={actionLoading}>
                      <CheckCircle2 /> Approve
                    </Button>
                    <Button variant="destructive" onClick={() => handleAction('reject', viewingCommission)} disabled={actionLoading}>
                      <XCircle /> Reject
                    </Button>
                  </>
                )}
                {viewingCommission.status === 'APPROVED' && (
                  <Button onClick={() => handleAction('process', viewingCommission)} disabled={actionLoading}>
                    <Play /> Mark Processing
                  </Button>
                )}
                {viewingCommission.status === 'PROCESSING' && (
                  <Button onClick={() => handleAction('pay', viewingCommission)} disabled={actionLoading}>
                    <CreditCard /> Mark Paid
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

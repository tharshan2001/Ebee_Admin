import { useState, useEffect, useRef, useMemo } from 'react';
import { commissionService, type CommissionResponse, type CommissionStatus } from '../services/commissionService';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Lock, DollarSign, BarChart3, Eye, Search, ChevronLeft, ChevronRight, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

const STATUS_BADGES: Record<CommissionStatus, { className: string; label: string }> = {
  CALCULATED: { className: 'text-blue-600 border-blue-200', label: 'Calculated' },
  APPROVED: { className: 'text-amber-600 border-amber-200', label: 'Approved' },
  PROCESSING: { className: 'text-purple-600 border-purple-200', label: 'Processing' },
  PAID: { className: 'text-emerald-600 border-emerald-200', label: 'Paid' },
  REJECTED: { className: 'text-destructive border-destructive/30', label: 'Rejected' },
  CANCELLED: { className: 'text-gray-500 border-gray-300', label: 'Cancelled' },
};

const ITEMS_PER_PAGE = 10;

export default function Commissions() {
  const [commissions, setCommissions] = useState<CommissionResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  const [viewingAgentCommissions, setViewingAgentCommissions] = useState<CommissionResponse[] | null>(null);
  const [viewingAgentName, setViewingAgentName] = useState('');
  const [dialogLoading, setDialogLoading] = useState(false);

  const [agentFilter, setAgentFilter] = useState<string>('');
  const [agentSearch, setAgentSearch] = useState('');
  const [showAgentDropdown, setShowAgentDropdown] = useState(false);
  const agentRef = useRef<HTMLDivElement>(null);

  const agentOptions = useMemo(() => {
    const map = new Map<string, { agentId: string; agentCode: string; agentName: string }>();
    commissions.forEach(c => {
      if (!map.has(c.agentId)) {
        map.set(c.agentId, { agentId: c.agentId, agentCode: c.agentCode, agentName: c.agentName });
      }
    });
    return [...map.values()].sort((a, b) => a.agentCode.localeCompare(b.agentCode));
  }, [commissions]);

  const filteredAgentOptions = agentOptions.filter(a => {
    if (!agentSearch.trim()) return true;
    const q = agentSearch.toLowerCase();
    return a.agentCode.toLowerCase().includes(q) || a.agentName.toLowerCase().includes(q);
  });

  useEffect(() => {
    fetchCommissions();
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (agentRef.current && !agentRef.current.contains(e.target as Node)) {
        setShowAgentDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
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

  const openAgentHistory = async (agentId: string, agentName: string) => {
    setDialogLoading(true);
    setViewingAgentName(agentName);
    try {
      const data = await commissionService.getCommissionsByAgent(agentId);
      setViewingAgentCommissions(data);
    } catch {
      setViewingAgentCommissions([]);
    } finally {
      setDialogLoading(false);
    }
  };

  const totalCalculated = commissions.filter(c => c.status === 'CALCULATED').reduce((s, c) => s + c.commissionAmount, 0);
  const totalApproved = commissions.filter(c => c.status === 'APPROVED').reduce((s, c) => s + c.commissionAmount, 0);
  const totalPaid = commissions.filter(c => c.status === 'PAID').reduce((s, c) => s + c.commissionAmount, 0);

  const filteredCommissions = commissions.filter(c => {
    if (statusFilter && c.status !== statusFilter) return false;
    if (agentFilter && c.agentId !== agentFilter) return false;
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

        <div className="flex items-center gap-2">
          <div ref={agentRef} className="relative w-72">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              value={agentSearch}
              onChange={(e) => { setAgentSearch(e.target.value); setShowAgentDropdown(true); setCurrentPage(1); }}
              onFocus={() => setShowAgentDropdown(true)}
              placeholder="Search agent by name or code..."
              className="pl-8 h-8 text-sm"
            />
            {showAgentDropdown && (
              <div className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-md max-h-48 overflow-y-auto">
                <button
                  type="button"
                  className={cn('w-full flex items-center gap-2 px-2.5 py-2 text-xs text-left hover:bg-accent', !agentFilter && 'bg-accent')}
                  onClick={() => { setAgentFilter(''); setAgentSearch(''); setShowAgentDropdown(false); setCurrentPage(1); }}
                >
                  <span className="font-medium">All Agents</span>
                </button>
                {filteredAgentOptions.slice(0, 20).map(a => (
                  <button
                    key={a.agentId}
                    type="button"
                    className={cn('w-full flex items-center gap-2 px-2.5 py-2 text-xs text-left hover:bg-accent', agentFilter === a.agentId && 'bg-accent')}
                    onClick={() => { setAgentFilter(a.agentId); setAgentSearch(`${a.agentCode} - ${a.agentName}`); setShowAgentDropdown(false); setCurrentPage(1); }}
                  >
                    <span className="font-medium">{a.agentCode}</span>
                    <span className="text-muted-foreground">- {a.agentName}</span>
                    {agentFilter === a.agentId && <Check className="h-3 w-3 ml-auto text-primary" />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <Select value={statusFilter} onValueChange={(v) => { if (v !== null) { setStatusFilter(v); setCurrentPage(1); } }}>
            <SelectTrigger className="w-[140px] h-8 text-xs">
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
                  <TableHead>Agent</TableHead>
                  <TableHead>Order</TableHead>
                  <TableHead className="text-right">Order Amount</TableHead>
                  <TableHead className="text-right">Rate</TableHead>
                  <TableHead className="text-right">Commission</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right w-16">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedCommissions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8">No commissions found</TableCell>
                  </TableRow>
                ) : paginatedCommissions.map((commission) => {
                  const badge = STATUS_BADGES[commission.status];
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
                          <Button variant="ghost" size="icon-sm" onClick={() => openAgentHistory(commission.agentId, commission.agentName)}>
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

      <Dialog open={viewingAgentCommissions !== null} onOpenChange={(open) => { if (!open) { setViewingAgentCommissions(null); setViewingAgentName(''); } }}>
        <DialogContent className="sm:max-w-lg max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-lg">{viewingAgentName}</DialogTitle>
            <p className="text-sm text-muted-foreground">
              Commission History
              {viewingAgentCommissions && ` (${viewingAgentCommissions.length} record${viewingAgentCommissions.length !== 1 ? 's' : ''})`}
            </p>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto min-h-0 -mx-6 px-6">
            {dialogLoading ? (
              <div className="flex justify-center py-8 text-sm text-muted-foreground">Loading commission history...</div>
            ) : viewingAgentCommissions && viewingAgentCommissions.length === 0 ? (
              <div className="flex justify-center py-8 text-sm text-muted-foreground">No commissions found for this agent.</div>
            ) : (
              <div className="space-y-2 pb-1">
                {viewingAgentCommissions?.map(c => {
                  const badge = STATUS_BADGES[c.status];
                  return (
                    <div key={c.id} className="bg-muted/30 rounded-lg p-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs tabular-nums text-muted-foreground">{c.orderNumber}</span>
                        <Badge variant="outline" className={badge.className}>{badge.label}</Badge>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-muted-foreground">
                          LKR {c.orderAmount.toLocaleString()} &middot; {c.commissionRate}%
                        </span>
                        <span className="text-sm font-semibold tabular-nums text-emerald-600">
                          LKR {c.commissionAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

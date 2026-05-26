import { Download, Send, Lock, DollarSign, BarChart3 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'

const commissions = [
  { id: '1', agentName: 'Sarah K.', orderId: 'ORD-1042', amount: 87.50, status: 'locked', lockedUntil: '2026-05-16' },
  { id: '2', agentName: 'Mike R.', orderId: 'ORD-1041', amount: 124.00, status: 'pending', lockedUntil: null },
  { id: '3', agentName: 'Lisa M.', orderId: 'ORD-1040', amount: 65.00, status: 'pending', lockedUntil: null },
  { id: '4', agentName: 'Sarah K.', orderId: 'ORD-1039', amount: 210.00, status: 'payable', lockedUntil: null },
  { id: '5', agentName: 'John D.', orderId: 'ORD-1036', amount: 130.00, status: 'paid', lockedUntil: null },
  { id: '6', agentName: 'Amy S.', orderId: 'ORD-1038', amount: 43.00, status: 'reversed', lockedUntil: null },
]

const statusBadges: Record<string, { className: string; label: string }> = {
  pending: { className: 'text-[#2fd6a1] border-[rgba(47,214,161,0.4)]', label: 'Pending' },
  locked: { className: 'text-amber-600 border-amber-200', label: 'Locked' },
  payable: { className: 'text-emerald-600 border-emerald-200', label: 'Payable' },
  paid: { className: 'text-emerald-600 border-emerald-200', label: 'Paid' },
  reversed: { className: 'text-destructive border-destructive/30', label: 'Reversed' },
}

export default function Commissions() {
  const totalLocked = commissions.filter(c => c.status === 'locked').reduce((sum, c) => sum + c.amount, 0)
  const totalPayable = commissions.filter(c => c.status === 'payable').reduce((sum, c) => sum + c.amount, 0)

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="shrink-0 pb-4 space-y-4 bg-background">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground">Commission Engine</h2>
            <p className="text-sm text-muted-foreground">
              Track commission lifecycle: Pending → Locked → Payable → Paid
            </p>
          </div>
          <div className="flex gap-3">
            <Button className="flex items-center gap-2">
              <Send className="h-4 w-4" />
              Run Payout Batch
            </Button>
            <Button variant="outline" className="flex items-center gap-2">
              <Download className="h-4 w-4" />
              Export
            </Button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-amber-600/10 p-2">
                  <Lock className="h-5 w-5 text-amber-600" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Locked</p>
                  <p className="text-2xl font-semibold tabular-nums text-amber-600">
                    LKR {totalLocked.toLocaleString(undefined, {minimumFractionDigits: 2})}
                  </p>
                  <p className="text-xs text-muted-foreground">10-day hold period</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-emerald-500/10 p-2">
                  <DollarSign className="h-5 w-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Available for Payout</p>
                  <p className="text-2xl font-semibold tabular-nums text-emerald-500">
                    LKR {totalPayable.toLocaleString(undefined, {minimumFractionDigits: 2})}
                  </p>
                  <p className="text-xs text-muted-foreground">Ready to process</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-primary/10 p-2">
                  <BarChart3 className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Liability</p>
                  <p className="text-2xl font-semibold tabular-nums text-foreground">
                    LKR {(totalLocked + totalPayable).toLocaleString(undefined, {minimumFractionDigits: 2})}
                  </p>
                  <p className="text-xs text-muted-foreground">Cash flow exposure</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Commissions Table */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="font-normal text-muted-foreground">Agent</TableHead>
                  <TableHead className="font-normal text-muted-foreground">Order ID</TableHead>
                  <TableHead className="font-normal text-muted-foreground text-right">Amount</TableHead>
                  <TableHead className="font-normal text-muted-foreground">Status</TableHead>
                  <TableHead className="font-normal text-muted-foreground">Locked Until</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {commissions.map((commission) => {
                  const badge = statusBadges[commission.status] || { className: '', label: commission.status }
                  return (
                    <TableRow key={commission.id}>
                      <TableCell className="font-medium text-foreground">{commission.agentName}</TableCell>
                      <TableCell className="tabular-nums text-muted-foreground">{commission.orderId}</TableCell>
                      <TableCell className="text-right tabular-nums text-foreground">
                        LKR {commission.amount.toFixed(2)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={badge.className}>
                          {badge.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {commission.lockedUntil || '—'}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

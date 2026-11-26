import { Trophy, BarChart3 } from 'lucide-react'
import { UsersIcon, ActivityIcon, DownloadIcon } from '@animateicons/react/lucide'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { exportTableToPDF, type ExportColumn } from '@/lib/pdf-export'
import { fmt, fmtPct } from './dashboard-utils'
import type { TopCustomer, ActivityAuditSummary, FailureReason, AgentLeaderboardEntry } from '@/services/reportService'

interface DashboardTablesProps {
  topCustomers: TopCustomer[]
  leaderboard: AgentLeaderboardEntry[]
  activityAudit: ActivityAuditSummary | null
  failureReasons: FailureReason[]
  period: string
}

function buildExportConfig(data: unknown[], columns: ExportColumn[], title: string, filename: string) {
  return { data, columns, title, filename }
}

function handleExport(config: ReturnType<typeof buildExportConfig>) {
  if (!config.data?.length) return
  const dateStr = new Date().toISOString().split('T')[0]
  exportTableToPDF(config.data, config.columns, config.title, `${config.filename}-${dateStr}.pdf`)
}

const TOP_CUSTOMERS_COLUMNS: ExportColumn[] = [
  { header: 'Rank', dataKey: 'rank' },
  { header: 'Name', dataKey: 'customerName' },
  { header: 'Phone', dataKey: 'phoneNumber' },
  { header: 'Orders', dataKey: 'orderCount' },
  { header: 'Total Spent', dataKey: 'totalSpent', formatter: (v: unknown) => `LKR ${fmt(v as number)}` },
  { header: 'Avg Order', dataKey: 'avgOrderValue', formatter: (v: unknown) => `LKR ${fmt(v as number)}` },
]

const ACTIVITY_COLUMNS: ExportColumn[] = [
  { header: 'Action', dataKey: 'action' },
  { header: 'Count', dataKey: 'count' },
  { header: 'Unique Users', dataKey: 'uniqueUsers' },
]

const FAILURE_COLUMNS: ExportColumn[] = [
  { header: 'Reason', dataKey: 'reason' },
  { header: 'Count', dataKey: 'count' },
  { header: 'Percentage', dataKey: 'percentage', formatter: (v: unknown) => `${(v as number).toFixed(1)}%` },
]

export default function DashboardTables({ topCustomers, leaderboard, activityAudit: aa, failureReasons, period }: DashboardTablesProps) {
  return (
    <>
      <Card className="relative group">
        <button
          onClick={() => handleExport(buildExportConfig(topCustomers, TOP_CUSTOMERS_COLUMNS, 'Top Customers', `report-top-customers-${period}`))}
          disabled={!topCustomers.length}
          className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground disabled:hidden"
          title="Export PDF"
          aria-label="Export Top Customers as PDF"
        >
          <DownloadIcon className="h-3.5 w-3.5" />
        </button>
        <CardHeader><CardTitle>Top Customers</CardTitle></CardHeader>
        <CardContent className="p-0">
          {topCustomers.length === 0 ? (
            <div className="p-6"><EmptyState icon={UsersIcon} title="No customer data" /></div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="text-right">Orders</TableHead>
                  <TableHead className="text-right">Spent</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topCustomers.map((c) => (
                  <TableRow key={c.customerId}>
                    <TableCell className="text-xs text-muted-foreground">{c.rank}</TableCell>
                    <TableCell className="text-xs font-medium">{c.customerName}</TableCell>
                    <TableCell className="text-xs text-right tabular-nums">{c.orderCount}</TableCell>
                    <TableCell className="text-xs text-right tabular-nums">LKR {fmt(c.totalSpent)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Top Agents</CardTitle></CardHeader>
        <CardContent className="p-0">
          {leaderboard.length === 0 ? (
            <div className="p-6"><EmptyState icon={Trophy} title="No leaderboard data" /></div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8">#</TableHead>
                  <TableHead>Agent</TableHead>
                  <TableHead className="text-right">Orders</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="text-right">Commission</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leaderboard.map((a) => (
                  <TableRow key={a.agentId} className={a.currentUser ? 'bg-primary/5' : ''}>
                    <TableCell className="text-xs">
                      {a.rank === 1 ? <Trophy className="h-3.5 w-3.5 text-yellow-500" /> :
                       a.rank === 2 ? <Trophy className="h-3.5 w-3.5 text-muted-foreground" /> :
                       a.rank === 3 ? <Trophy className="h-3.5 w-3.5 text-yellow-500" /> :
                       <span className="text-muted-foreground">{a.rank}</span>}
                    </TableCell>
                    <TableCell className="text-xs font-medium">
                      <div className="flex items-center gap-1.5">
                        {a.agentName}
                        {a.currentUser && <span className="text-xs px-1 py-0.5 rounded bg-primary/10 text-primary font-medium">You</span>}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-right tabular-nums">{a.totalOrders}</TableCell>
                    <TableCell className="text-xs text-right tabular-nums">LKR {fmt(a.totalRevenue)}</TableCell>
                    <TableCell className="text-xs text-right tabular-nums">LKR {fmt(a.totalCommission)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="relative group">
          <button
            onClick={() => handleExport(buildExportConfig(aa?.actionBreakdown ?? [], ACTIVITY_COLUMNS, 'Activity Audit', `report-activity-audit-${period}`))}
            disabled={!aa?.actionBreakdown?.length}
            className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground disabled:hidden"
            title="Export PDF"
            aria-label="Export Activity Audit as PDF"
          >
            <DownloadIcon className="h-3.5 w-3.5" />
          </button>
          <CardHeader><CardTitle>Activity &nbsp;<span className="text-muted-foreground font-normal">({aa?.totalActions ?? 0} actions)</span></CardTitle></CardHeader>
          <CardContent className="p-0">
            {!aa || aa.actionBreakdown.length === 0 ? (
              <div className="p-6"><EmptyState icon={ActivityIcon} title="No activity data" /></div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Action</TableHead>
                    <TableHead className="text-right">Count</TableHead>
                    <TableHead className="text-right">Users</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {aa.actionBreakdown.map((a, i) => (
                    <TableRow key={i}>
                      <TableCell className="text-xs font-medium">{a.action}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{a.count}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{a.uniqueUsers}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card className="relative group">
          <button
            onClick={() => handleExport(buildExportConfig(failureReasons, FAILURE_COLUMNS, 'Delivery Failure Reasons', `report-failure-reasons-${period}`))}
            disabled={!failureReasons.length}
            className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground disabled:hidden"
            title="Export PDF"
            aria-label="Export Delivery Failures as PDF"
          >
            <DownloadIcon className="h-3.5 w-3.5" />
          </button>
          <CardHeader><CardTitle>Delivery Failures</CardTitle></CardHeader>
          <CardContent className="p-0">
            {failureReasons.length === 0 ? (
              <div className="p-6"><EmptyState icon={BarChart3} title="No failure data" /></div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reason</TableHead>
                    <TableHead className="text-right">Count</TableHead>
                    <TableHead className="text-right">%</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {failureReasons.map((r, i) => (
                    <TableRow key={i}>
                      <TableCell className="text-xs">{r.reason}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{r.count}</TableCell>
                      <TableCell className="text-xs text-right tabular-nums">{fmtPct(r.percentage)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}

import { isoDay } from '@/lib/date'
import { Trophy, BarChart3 } from 'lucide-react'
import { UsersIcon, ActivityIcon, DownloadIcon } from '@animateicons/react/lucide'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { DataTable } from '@/components/ui/data-table'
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
  const dateStr = isoDay()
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
            <DataTable
              frame={false}
            rows={topCustomers}
            getRowKey={(c) => c.customerId}
            columns={[
              { id: 'c0', header: '#', className: 'text-xs text-muted-foreground',
                cell: (c) => (
                  <>
                    {c.rank}
                  </>
                ) },
              { id: 'name', header: 'Name', className: 'text-xs font-medium',
                cell: (c) => (
                  <>
                    {c.customerName}
                  </>
                ) },
              { id: 'orders', header: 'Orders', align: 'right', className: 'text-xs tabular-nums',
                cell: (c) => (
                  <>
                    {c.orderCount}
                  </>
                ) },
              { id: 'spent', header: 'Spent', align: 'right', className: 'text-xs tabular-nums',
                cell: (c) => (
                  <>
                    LKR {fmt(c.totalSpent)}
                  </>
                ) },
            ]}
          />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Top Agents</CardTitle></CardHeader>
        <CardContent className="p-0">
          {leaderboard.length === 0 ? (
            <div className="p-6"><EmptyState icon={Trophy} title="No leaderboard data" /></div>
          ) : (
            <DataTable
              frame={false}
            rows={leaderboard}
            getRowKey={(a) => a.agentId}
            rowClassName={(a) => a.currentUser ? 'bg-primary/5' : ''}
            columns={[
              { id: 'c0', header: '#', width: 'w-8', className: 'text-xs',
                cell: (a) => (
                  <>
                    {a.rank === 1 ? <Trophy className="h-3.5 w-3.5 text-yellow-500" /> :
                    a.rank === 2 ? <Trophy className="h-3.5 w-3.5 text-muted-foreground" /> :
                    a.rank === 3 ? <Trophy className="h-3.5 w-3.5 text-yellow-500" /> :
                    <span className="text-muted-foreground">{a.rank}</span>}
                  </>
                ) },
              { id: 'agent', header: 'Agent', className: 'text-xs font-medium',
                cell: (a) => (
                  <>
                    <div className="flex items-center gap-1.5">
                      {a.agentName}
                      {a.currentUser && <span className="text-xs px-1 py-0.5 rounded bg-primary/10 text-primary font-medium">You</span>}
                    </div>
                  </>
                ) },
              { id: 'orders', header: 'Orders', align: 'right', className: 'text-xs tabular-nums',
                cell: (a) => (
                  <>
                    {a.totalOrders}
                  </>
                ) },
              { id: 'revenue', header: 'Revenue', align: 'right', className: 'text-xs tabular-nums',
                cell: (a) => (
                  <>
                    LKR {fmt(a.totalRevenue)}
                  </>
                ) },
              { id: 'commission', header: 'Commission', align: 'right', className: 'text-xs tabular-nums',
                cell: (a) => (
                  <>
                    LKR {fmt(a.totalCommission)}
                  </>
                ) },
            ]}
          />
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
              <DataTable
                frame={false}
            rows={aa.actionBreakdown}
            getRowKey={(a, i) => i}
            columns={[
              { id: 'action', header: 'Action', className: 'text-xs font-medium',
                cell: (a) => (
                  <>
                    {a.action}
                  </>
                ) },
              { id: 'count', header: 'Count', align: 'right', className: 'text-xs tabular-nums',
                cell: (a) => (
                  <>
                    {a.count}
                  </>
                ) },
              { id: 'users', header: 'Users', align: 'right', className: 'text-xs tabular-nums',
                cell: (a) => (
                  <>
                    {a.uniqueUsers}
                  </>
                ) },
            ]}
          />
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
              <DataTable
                frame={false}
            rows={failureReasons}
            getRowKey={(r, i) => i}
            columns={[
              { id: 'reason', header: 'Reason', className: 'text-xs',
                cell: (r) => (
                  <>
                    {r.reason}
                  </>
                ) },
              { id: 'count', header: 'Count', align: 'right', className: 'text-xs tabular-nums',
                cell: (r) => (
                  <>
                    {r.count}
                  </>
                ) },
              { id: 'c2', header: '%', align: 'right', className: 'text-xs tabular-nums',
                cell: (r) => (
                  <>
                    {fmtPct(r.percentage)}
                  </>
                ) },
            ]}
          />
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}

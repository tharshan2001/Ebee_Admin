import { useState } from 'react'
import { RefreshCw, AlertTriangle, ChevronDown, ChevronRight } from 'lucide-react'
import { CustomerCell } from '@/components/finance/CustomerCell'
import { StatStrip } from '@/components/finance/StatStrip'
import { TablePager } from '@/components/finance/TablePager'
import { useServerPage } from '@/hooks/useServerPage'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { DataTable } from '@/components/ui/data-table'
import { cn } from '@/lib/utils'
import { accountingService, type AgingReportResponse } from '../services'

const formatCurrency = (n: number) =>
  `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const BUCKET_LABELS = {
  current: 'Current',
  days30: '1-30 Days',
  days60: '31-60 Days',
  days90: '61-90 Days',
  days90Plus: '90+ Days',
} as const

export default function AgingReport() {
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())
  const { ref: tableRef, result, loading, reload, pager } = useServerPage(
    async (page, size) => {
      const report: AgingReportResponse = await accountingService.getAgingReport({ page, size })
      return { report, page: { content: report.customerBuckets, totalElements: report.totalBuckets ?? 0, totalPages: report.totalPages ?? 0 } }
    }, '', "Couldn't load aging report")
  const report = result?.report ?? null
  const shown = report?.customerBuckets ?? []

  const toggleRow = (customerId: string) => {
    setExpandedRows(prev => {
      const next = new Set(prev)
      if (next.has(customerId)) next.delete(customerId)
      else next.add(customerId)
      return next
    })
  }

  const getBucketColor = (bucket: keyof typeof BUCKET_LABELS, value: number) => {
    if (value === 0) return ''
    if (bucket === 'days90Plus') return 'text-destructive font-semibold'
    if (bucket === 'days90') return 'text-amber-600 font-medium'
    if (bucket === 'days60') return 'text-amber-500'
    return ''
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-lg" />
          <div>
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-32 mt-1" />
          </div>
        </div>
        <div className="grid grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-lg" />
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {report && (
        <>
          <StatStrip stats={[
            { label: 'Owed in total', value: formatCurrency(report.summary.totalOutstanding), hint: `${report.summary.totalCustomers} customers` },
            ...(['current', 'days30', 'days60', 'days90', 'days90Plus'] as const).map(k => ({
              label: BUCKET_LABELS[k],
              value: formatCurrency(report.summary[k]),
              tone: report.summary[k] > 0 ? (k === 'days90Plus' ? 'danger' as const : k === 'days60' || k === 'days90' ? 'warn' as const : undefined) : undefined,
            })),
          ]} />
          {report.summary.totalOutstanding > 0 && (
            <div className="flex h-2 overflow-hidden rounded-full bg-muted" role="img" aria-label="Share of the total in each age group">
              {([['current', 'bg-brand-green'], ['days30', 'bg-emerald-300'], ['days60', 'bg-amber-300'], ['days90', 'bg-amber-500'], ['days90Plus', 'bg-destructive']] as const).map(([k, color]) => (
                <div key={k} className={color} title={`${BUCKET_LABELS[k]}: ${formatCurrency(report.summary[k])}`}
                  style={{ width: `${(report.summary[k] / report.summary.totalOutstanding) * 100}%` }} />
              ))}
            </div>
          )}
        </>
      )}

      {/* Aging Table */}
      {report && (
        <section className="flex min-h-64 flex-1 flex-col rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold">By customer</h2>
            <div className="flex items-center gap-2">
              {(report.over90Count ?? 0) > 0 && (
                <Badge variant="error" className="gap-1">
                  <AlertTriangle className="h-3 w-3" />
                  {report.over90Count} over 90 days
                </Badge>
              )}
              <span className="text-xs text-muted-foreground">Updated {new Date(report.generatedAt).toLocaleString()}</span>
              <Button variant="outline" size="sm" className="h-7 gap-1.5 text-xs" onClick={reload}>
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </Button>
            </div>
          </div>
            <div ref={tableRef} className="min-h-0 flex-1 overflow-auto">
              <DataTable
                rows={shown}
                getRowKey={(bucket) => bucket.customerId}
                onRowClick={(bucket) => toggleRow(bucket.customerId)}
                rowClassName={(bucket) => cn(bucket.days90Plus > 0 && 'bg-destructive/5')}
                empty={<div className="py-8 text-center text-sm text-muted-foreground">No outstanding balances</div>}
                expandedRow={(bucket) => expandedRows.has(bucket.customerId) && (
                  <div className="text-xs text-muted-foreground space-y-1">
                    {bucket.oldestInvoiceDate && (
                      <p>Oldest invoice: {new Date(bucket.oldestInvoiceDate).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                    )}
                    <p>Days outstanding: {bucket.daysOutstanding}</p>
                  </div>
                )}
                columns={[
                  { id: 'toggle', header: 'Expand', srOnlyHeader: true, width: 'w-8', cell: (bucket) => expandedRows.has(bucket.customerId)
                    ? <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    : <ChevronRight className="h-4 w-4 text-muted-foreground" /> },
                  { id: 'customer', header: 'Customer', cell: (bucket) => <CustomerCell id={bucket.customerId} name={bucket.customerName} phone={bucket.phoneNumber} /> },
                  { id: 'current', header: 'Current', align: 'right', className: 'tabular-nums', cell: (bucket) => bucket.current > 0 ? formatCurrency(bucket.current) : '—' },
                  { id: 'days30', header: '1-30 days', align: 'right', className: (bucket) => cn('tabular-nums', getBucketColor('days30', bucket.days30)), cell: (bucket) => bucket.days30 > 0 ? formatCurrency(bucket.days30) : '—' },
                  { id: 'days60', header: '31-60 days', align: 'right', className: (bucket) => cn('tabular-nums', getBucketColor('days60', bucket.days60)), cell: (bucket) => bucket.days60 > 0 ? formatCurrency(bucket.days60) : '—' },
                  { id: 'days90', header: '61-90 days', align: 'right', className: (bucket) => cn('tabular-nums', getBucketColor('days90', bucket.days90)), cell: (bucket) => bucket.days90 > 0 ? formatCurrency(bucket.days90) : '—' },
                  { id: 'days90plus', header: '90+ days', align: 'right', className: (bucket) => cn('tabular-nums', getBucketColor('days90Plus', bucket.days90Plus)), cell: (bucket) => bucket.days90Plus > 0 ? formatCurrency(bucket.days90Plus) : '—' },
                  { id: 'total', header: 'Total', align: 'right', className: 'tabular-nums font-semibold', cell: (bucket) => formatCurrency(bucket.totalOutstanding) },
                  { id: 'days', header: 'Days outstanding', align: 'right', className: 'tabular-nums', cell: (bucket) => (
                    <Badge variant={bucket.daysOutstanding > 90 ? 'error' : bucket.daysOutstanding > 60 ? 'warning' : 'outline'} className="text-xs">
                      {bucket.daysOutstanding}d
                    </Badge>
                  ) },
                ]}
              />
            </div>
          <TablePager {...pager} />
        </section>
      )}
    </div>
  )
}

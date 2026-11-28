import { useState, useEffect, Fragment } from 'react'
import { toast } from '@/lib/toast'
import { RefreshCw, AlertTriangle, ChevronDown, ChevronRight } from 'lucide-react'
import { CustomerCell } from '@/components/finance/CustomerCell'
import { StatStrip } from '@/components/finance/StatStrip'
import { TablePager } from '@/components/finance/TablePager'
import { usePagedRows } from '@/hooks/usePagedRows'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableCell, TableHead, TableHeader, TableRow, TableBody } from '@/components/ui/table'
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
  const [report, setReport] = useState<AgingReportResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())

  const fetchAgingReport = async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true)
    else setLoading(true)
    try {
      const data = await accountingService.getAgingReport()
      setReport(data)
    } catch {
      toast.error("Couldn't load aging report")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchAgingReport()
  }, [])

  const { ref: tableRef, shown, pager } = usePagedRows(report?.customerBuckets ?? [])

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
              {report.customerBuckets.some(b => b.days90Plus > 0) && (
                <Badge variant="error" className="gap-1">
                  <AlertTriangle className="h-3 w-3" />
                  {report.customerBuckets.filter(b => b.days90Plus > 0).length} over 90 days
                </Badge>
              )}
              <span className="text-xs text-muted-foreground">Updated {new Date(report.generatedAt).toLocaleString()}</span>
              <Button variant="outline" size="sm" className="h-7 gap-1.5 text-xs" onClick={() => fetchAgingReport(true)} disabled={refreshing}>
                <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} /> Refresh
              </Button>
            </div>
          </div>
            <div ref={tableRef} className="min-h-0 flex-1 overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8"></TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead className="text-right">Current</TableHead>
                    <TableHead className="text-right">1-30 Days</TableHead>
                    <TableHead className="text-right">31-60 Days</TableHead>
                    <TableHead className="text-right">61-90 Days</TableHead>
                    <TableHead className="text-right">90+ Days</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Days Outstanding</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.customerBuckets.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                        No outstanding balances
                      </TableCell>
                    </TableRow>
                  ) : (
                    shown.map(bucket => {
                      const isExpanded = expandedRows.has(bucket.customerId)
                      const hasRisk = bucket.days90Plus > 0

                      return (
                        <Fragment key={bucket.customerId}>
                          <TableRow
                            className={cn(
                              'cursor-pointer',
                              hasRisk && 'bg-destructive/5'
                            )}
                            onClick={() => toggleRow(bucket.customerId)}
                          >
                            <TableCell>
                              {isExpanded ? (
                                <ChevronDown className="h-4 w-4 text-muted-foreground" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-muted-foreground" />
                              )}
                            </TableCell>
                            <TableCell><CustomerCell id={bucket.customerId} name={bucket.customerName} phone={bucket.phoneNumber} /></TableCell>
                            <TableCell className="text-right tabular-nums">
                              {bucket.current > 0 ? formatCurrency(bucket.current) : '—'}
                            </TableCell>
                            <TableCell className={cn('text-right tabular-nums', getBucketColor('days30', bucket.days30))}>
                              {bucket.days30 > 0 ? formatCurrency(bucket.days30) : '—'}
                            </TableCell>
                            <TableCell className={cn('text-right tabular-nums', getBucketColor('days60', bucket.days60))}>
                              {bucket.days60 > 0 ? formatCurrency(bucket.days60) : '—'}
                            </TableCell>
                            <TableCell className={cn('text-right tabular-nums', getBucketColor('days90', bucket.days90))}>
                              {bucket.days90 > 0 ? formatCurrency(bucket.days90) : '—'}
                            </TableCell>
                            <TableCell className={cn('text-right tabular-nums', getBucketColor('days90Plus', bucket.days90Plus))}>
                              {bucket.days90Plus > 0 ? formatCurrency(bucket.days90Plus) : '—'}
                            </TableCell>
                            <TableCell className="text-right tabular-nums font-semibold">
                              {formatCurrency(bucket.totalOutstanding)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              <Badge
                                variant={bucket.daysOutstanding > 90 ? 'error' : bucket.daysOutstanding > 60 ? 'warning' : 'outline'}
                                className="text-xs"
                              >
                                {bucket.daysOutstanding}d
                              </Badge>
                            </TableCell>
                          </TableRow>
                          {isExpanded && (
                            <TableRow className="bg-muted/30">
                              <TableCell colSpan={9} className="px-8 py-3">
                                <div className="text-xs text-muted-foreground space-y-1">
                                  {bucket.oldestInvoiceDate && (
                                    <p>Oldest invoice: {new Date(bucket.oldestInvoiceDate).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                                  )}
                                  <p>Days outstanding: {bucket.daysOutstanding}</p>
                                </div>
                              </TableCell>
                            </TableRow>
                          )}
                        </Fragment>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          <TablePager {...pager} />
        </section>
      )}
    </div>
  )
}

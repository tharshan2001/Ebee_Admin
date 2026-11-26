import { useState, useEffect } from 'react'
import { toast } from '@/lib/toast'
import { RefreshCw, AlertTriangle, ChevronDown, ChevronRight, Phone } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
    <div className="space-y-6">
      {report && (
        <div className="flex items-stretch gap-3">
          <div className="grid grid-cols-6 gap-3 bg-card border border-border rounded-xl p-4 flex-1">
            <div className="flex flex-col border-r border-border pr-2">
              <span className="text-xs text-muted-foreground uppercase tracking-wider">Owed in total</span>
              <span className="text-lg font-semibold text-foreground tabular-nums">{formatCurrency(report.summary.totalOutstanding)}</span>
              <span className="text-xs text-muted-foreground">{report.summary.totalCustomers} customers</span>
            </div>
            {([
              ['current', 'text-foreground'], ['days30', 'text-foreground'], ['days60', 'text-amber-600'],
              ['days90', 'text-amber-700'], ['days90Plus', 'text-destructive'],
            ] as const).map(([k, color], i) => (
              <div key={k} className={cn('flex flex-col pl-2', i < 4 && 'border-r border-border pr-2')}>
                <span className="text-xs text-muted-foreground uppercase tracking-wider">{BUCKET_LABELS[k]}</span>
                <span className={cn('text-lg font-semibold tabular-nums', report.summary[k] > 0 ? color : 'text-muted-foreground')}>{formatCurrency(report.summary[k])}</span>
              </div>
            ))}
          </div>
          <Button variant="outline" size="sm" className="h-8 gap-1.5 self-start" onClick={() => fetchAgingReport(true)} disabled={refreshing}>
            <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} /> Refresh
          </Button>
        </div>
      )}

      {/* Aging Table */}
      {report && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Customer Aging Details</CardTitle>
              {report.customerBuckets.some(b => b.days90Plus > 0) && (
                <Badge variant="error" className="gap-1">
                  <AlertTriangle className="h-3 w-3" />
                  {report.customerBuckets.filter(b => b.days90Plus > 0).length} overdue
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8"></TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Phone</TableHead>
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
                      <TableCell colSpan={10} className="text-center py-8 text-muted-foreground">
                        No outstanding balances
                      </TableCell>
                    </TableRow>
                  ) : (
                    report.customerBuckets.map(bucket => {
                      const isExpanded = expandedRows.has(bucket.customerId)
                      const hasRisk = bucket.days90Plus > 0

                      return (
                        <>
                          <TableRow
                            key={bucket.customerId}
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
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <span className="font-medium">{bucket.customerName}</span>
                                <span className="font-mono text-xs text-muted-foreground">
                                  {bucket.customerCode}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                                <Phone className="h-3 w-3" />
                                {bucket.phoneNumber}
                              </span>
                            </TableCell>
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
                            <TableRow key={`${bucket.customerId}-expanded`} className="bg-muted/30">
                              <TableCell colSpan={10} className="px-8 py-3">
                                <div className="text-xs text-muted-foreground space-y-1">
                                  {bucket.oldestInvoiceDate && (
                                    <p>Oldest invoice: {new Date(bucket.oldestInvoiceDate).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                                  )}
                                  <p>Days outstanding: {bucket.daysOutstanding}</p>
                                </div>
                              </TableCell>
                            </TableRow>
                          )}
                        </>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Generated timestamp */}
      {report && (
        <p className="text-xs text-muted-foreground text-right">
          Generated: {new Date(report.generatedAt).toLocaleString()}
        </p>
      )}
    </div>
  )
}

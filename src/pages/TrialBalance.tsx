import { useState, useEffect } from 'react'
import { toast } from '@/lib/toast'
import { Scale, Loader2, RefreshCw, ChevronDown, ChevronRight, User, Truck, Users } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableCell, TableHead, TableHeader, TableRow, TableBody } from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { accountingService, type TrialBalanceResponse, type TrialBalanceLedgerEntry } from '../services'

type LedgerSection = 'customer' | 'supplier' | 'agent'

const LEDGER_ICONS = {
  customer: User,
  supplier: Truck,
  agent: Users,
} as const

const LEDGER_LABELS = {
  customer: 'Customer Ledger',
  supplier: 'Supplier Ledger',
  agent: 'Agent Ledger',
} as const

const formatCurrency = (n: number) =>
  `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export default function TrialBalance() {
  const [report, setReport] = useState<TrialBalanceResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [expandedSections, setExpandedSections] = useState<Set<LedgerSection>>(new Set(['customer', 'supplier', 'agent']))

  const fetchTrialBalance = async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true)
    else setLoading(true)
    try {
      const data = await accountingService.getTrialBalance()
      setReport(data)
    } catch {
      toast.error("Couldn't load trial balance")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchTrialBalance()
  }, [])

  const toggleSection = (section: LedgerSection) => {
    setExpandedSections(prev => {
      const next = new Set(prev)
      if (next.has(section)) next.delete(section)
      else next.add(section)
      return next
    })
  }

  const getLedgerEntries = (section: LedgerSection): TrialBalanceLedgerEntry[] => {
    if (!report) return []
    if (section === 'customer') return report.customerLedgers
    if (section === 'supplier') return report.supplierLedgers
    return report.agentLedgers
  }

  const renderLedgerSection = (section: LedgerSection) => {
    const Icon = LEDGER_ICONS[section]
    const label = LEDGER_LABELS[section]
    const entries = getLedgerEntries(section)
    const isExpanded = expandedSections.has(section)

    return (
      <Card key={section}>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <button
              onClick={() => toggleSection(section)}
              className="flex items-center gap-2 hover:opacity-80 transition-opacity"
            >
              {isExpanded ? (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              )}
              <Icon className="h-4 w-4 text-muted-foreground" />
              <CardTitle className="text-base">{label}</CardTitle>
              <Badge variant="outline" className="ml-2 text-xs">
                {entries.length} entries
              </Badge>
            </button>
          </div>
        </CardHeader>
        {isExpanded && (
          <CardContent className="p-0">
            <div className="overflow-x-auto max-h-96 overflow-y-auto">
            {entries.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No entries</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Debit</TableHead>
                    <TableHead className="text-right">Credit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {entries.map((entry, idx) => (
                    <TableRow key={entry.entityId + idx}>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {entry.createdAt ? new Date(entry.createdAt).toLocaleDateString('en-US', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        }) : '—'}
                      </TableCell>
                      <TableCell className="text-sm">{entry.description ?? '—'}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[10px]">
                          {entry.transactionType ?? '—'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-destructive">
                        {entry.debit > 0 ? formatCurrency(entry.debit) : '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-brand-green-deep">
                        {entry.credit > 0 ? formatCurrency(entry.credit) : '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            </div>
          </CardContent>
        )}
      </Card>
    )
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
        <div className="grid grid-cols-2 gap-4">
          <Skeleton className="h-24 rounded-lg" />
          <Skeleton className="h-24 rounded-lg" />
          <Skeleton className="h-24 rounded-lg" />
          <Skeleton className="h-24 rounded-lg" />
        </div>
        <Skeleton className="h-64 rounded-lg" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <Scale className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-semibold font-display">Trial Balance</h2>
            <p className="text-sm text-muted-foreground">
              {report ? `${MONTHS[report.period.month - 1]} ${report.period.year} — ${report.period.status}` : 'Loading...'}
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => fetchTrialBalance(true)}
          disabled={refreshing}
        >
          <RefreshCw className={cn('h-4 w-4 mr-2', refreshing && 'animate-spin')} />
          Refresh
        </Button>
      </div>

      {/* Totals Summary */}
      {report && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Total Debit</p>
              <p className="text-lg font-bold tabular-nums text-destructive">
                {formatCurrency(report.totals.totalDebit)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Total Credit</p>
              <p className="text-lg font-bold tabular-nums text-brand-green-deep">
                {formatCurrency(report.totals.totalCredit)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Customer Balance</p>
              <p className={cn(
                'text-lg font-bold tabular-nums',
                report.totals.totalCustomerBalance >= 0 ? 'text-brand-green-deep' : 'text-destructive'
              )}>
                {formatCurrency(report.totals.totalCustomerBalance)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Supplier Balance</p>
              <p className={cn(
                'text-lg font-bold tabular-nums',
                report.totals.totalSupplierBalance >= 0 ? 'text-brand-green-deep' : 'text-destructive'
              )}>
                {formatCurrency(report.totals.totalSupplierBalance)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Agent Balance</p>
              <p className={cn(
                'text-lg font-bold tabular-nums',
                report.totals.totalAgentBalance >= 0 ? 'text-brand-green-deep' : 'text-destructive'
              )}>
                {formatCurrency(report.totals.totalAgentBalance)}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Generated timestamp */}
      {report && (
        <p className="text-xs text-muted-foreground text-right">
          Generated: {new Date(report.generatedAt).toLocaleString()}
        </p>
      )}

      {/* Ledger Sections */}
      {report && (
        <div className="space-y-4">
          {renderLedgerSection('customer')}
          {renderLedgerSection('supplier')}
          {renderLedgerSection('agent')}
        </div>
      )}
    </div>
  )
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
]

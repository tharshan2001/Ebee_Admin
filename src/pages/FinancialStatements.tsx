import { isoDay } from '@/lib/date'
import { useCallback, useEffect, useState } from 'react'
import { toast } from '@/lib/toast'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import { financeService, type BalanceSheet, type CashFlow, type CashFlowLine } from '@/services/financeService'

const money = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const today = () => isoDay()
const monthStart = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1, 12).toISOString().slice(0, 10) }
const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback

function Row({ label, value, strong, indent, muted }: { label: string; value: number; strong?: boolean; indent?: boolean; muted?: boolean }) {
  return (
    <div className={cn('flex justify-between gap-4 py-1.5 text-sm', strong && 'font-semibold border-t border-border mt-1 pt-2', muted && 'text-muted-foreground')}>
      <span className={cn(indent && 'pl-4')}>{label}</span>
      <span className={cn('tabular-nums', value < 0 && 'text-destructive')}>{money(value)}</span>
    </div>
  )
}

function FlowSection({ title, lines, net }: { title: string; lines: CashFlowLine[]; net: number }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">{title}</p>
      {lines.length === 0 && <p className="text-xs text-muted-foreground py-1">Nothing in this period.</p>}
      {lines.map(l => <Row key={l.label} label={l.label} value={l.amount} indent />)}
      <Row label={`Net ${title.toLowerCase()}`} value={net} strong />
    </div>
  )
}

/** Whether equity agrees with the profit and the owner's money. The workings only show when it doesn't. */
function EquityCheck({ check }: { check: NonNullable<BalanceSheet['equityCheck']> }) {
  if (check.difference === 0) {
    return <p className="text-xs text-muted-foreground mt-2">Checked: this matches the profit and the money put in.</p>
  }
  return (
    <div className="mt-3" data-testid="equity-difference">
      <p className="text-sm font-medium text-destructive">The books don't agree: {money(Math.abs(check.difference))} {check.difference < 0 ? 'short' : 'over'}</p>
      <Row label="Money the owner put in" value={check.ownerMoney} indent />
      <Row label="Opening balances and manual changes" value={check.openingBalances} indent />
      <Row label="Profit so far" value={check.profit} indent />
      <Row label="Stock corrections" value={check.stockCorrections} indent />
      <Row label="Equity should be" value={check.expected} strong />
    </div>
  )
}

/** Balance sheet (as of a date) and cash flow (for a period), from /api/finance. */
export default function FinancialStatements() {
  const [asOf, setAsOf] = useState(today())
  const [sheet, setSheet] = useState<BalanceSheet | null>(null)
  const [range, setRange] = useState({ from: monthStart(), to: today() })
  const [flow, setFlow] = useState<CashFlow | null>(null)
  const [loading, setLoading] = useState({ sheet: true, flow: true })

  const loadSheet = useCallback(async (date: string) => {
    setLoading(l => ({ ...l, sheet: true }))
    try { setSheet(await financeService.balanceSheet(date)) }
    catch (err) { toast.error(errorMessage(err, "Couldn't load the balance sheet")) }
    finally { setLoading(l => ({ ...l, sheet: false })) }
  }, [])
  const loadFlow = useCallback(async (from: string, to: string) => {
    setLoading(l => ({ ...l, flow: true }))
    try { setFlow(await financeService.cashFlow(from, to)) }
    catch (err) { toast.error(errorMessage(err, "Couldn't load the cash flow")) }
    finally { setLoading(l => ({ ...l, flow: false })) }
  }, [])

  // First load: state is only set once the data arrives (both start as loading).
  useEffect(() => {
    let cancelled = false
    financeService.balanceSheet(today())
      .then(s => { if (!cancelled) setSheet(s) })
      .catch(err => { if (!cancelled) toast.error(errorMessage(err, "Couldn't load the balance sheet")) })
      .finally(() => { if (!cancelled) setLoading(l => ({ ...l, sheet: false })) })
    financeService.cashFlow(monthStart(), today())
      .then(f => { if (!cancelled) setFlow(f) })
      .catch(err => { if (!cancelled) toast.error(errorMessage(err, "Couldn't load the cash flow")) })
      .finally(() => { if (!cancelled) setLoading(l => ({ ...l, flow: false })) })
    return () => { cancelled = true }
  }, [])

  return (
    <Tabs defaultValue="balance" className="flex-col">
      <TabsList>
        <TabsTrigger value="balance">Balance sheet</TabsTrigger>
        <TabsTrigger value="cashflow">Cash flow</TabsTrigger>
      </TabsList>

      <TabsContent value="balance" className="space-y-4 pt-3">
        <div className="flex items-end gap-2">
          <div>
            <Label className="text-xs text-muted-foreground mb-1 block">As of</Label>
            <Input aria-label="As of" type="date" value={asOf} onChange={e => setAsOf(e.target.value)} className="h-8" />
          </div>
          <Button size="sm" variant="outline" onClick={() => loadSheet(asOf)}>Show</Button>
        </div>
        {loading.sheet || !sheet ? <Skeleton className="h-72 w-full" /> : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4" data-testid="balance-sheet">
            <Card>
              <CardHeader className="pb-1"><CardTitle>What the business has and is owed</CardTitle></CardHeader>
              <CardContent>
                {sheet.cashAndBank.map(l => <Row key={l.name} label={l.name} value={l.amount} indent />)}
                <Row label="Cash and bank" value={sheet.totalCashAndBank} />
                <Row label="Customers owe" value={sheet.customerReceivables} />
                <Row label={sheet.stockValuedAtCurrentCost ? 'Stock (estimated)' : 'Stock (at cost)'} value={sheet.stockAtCost} />
                <Row label="Agents owe (commission clawbacks)" value={sheet.agentClawbacksReceivable} />
                <Row label="Paid to suppliers in advance" value={sheet.supplierAdvances} />
                <Row label="VAT to claim back" value={sheet.vatRefundable} />
                <Row label="Total assets" value={sheet.totalAssets} strong />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1"><CardTitle>What the business owes</CardTitle></CardHeader>
              <CardContent>
                <Row label="Suppliers" value={sheet.supplierPayables} />
                <Row label="Agent commission" value={sheet.commissionPayable} />
                <Row label="Customer advances" value={sheet.customerAdvances} />
                <Row label="Customer credits" value={sheet.customerCredits} />
                <Row label="VAT to pay" value={sheet.vatPayable} />
                <Row label="Total liabilities" value={sheet.totalLiabilities} strong />
                <Row label="Owner's equity (assets − liabilities)" value={sheet.equity} strong />
                {sheet.equityCheck && <EquityCheck check={sheet.equityCheck} />}
                {sheet.stockValuedAtCurrentCost && (
                  <p className="text-xs text-muted-foreground mt-2">Some stock moved after this date without a recorded cost, so stock is an estimate.</p>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </TabsContent>

      <TabsContent value="cashflow" className="space-y-4 pt-3">
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <Label className="text-xs text-muted-foreground mb-1 block">From</Label>
            <Input aria-label="From" type="date" value={range.from} onChange={e => setRange({ ...range, from: e.target.value })} className="h-8" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground mb-1 block">To</Label>
            <Input aria-label="To" type="date" value={range.to} onChange={e => setRange({ ...range, to: e.target.value })} className="h-8" />
          </div>
          <Button size="sm" variant="outline" onClick={() => loadFlow(range.from, range.to)}>Show</Button>
        </div>
        {loading.flow || !flow ? <Skeleton className="h-72 w-full" /> : (
          <Card data-testid="cash-flow">
            <CardContent className="space-y-4 pt-4">
              <Row label={`Cash and bank before ${flow.from}`} value={flow.openingCash} muted />
              <FlowSection title="Operating" lines={flow.operating} net={flow.netOperating} />
              <FlowSection title="Financing" lines={flow.financing} net={flow.netFinancing} />
              <FlowSection title="Other" lines={flow.other} net={flow.netOther} />
              <Row label="Net change" value={flow.netChange} strong />
              <Row label={`Cash and bank at the end of ${flow.to}`} value={flow.closingCash} strong />
              <p className="text-xs text-muted-foreground">Transfers between your own accounts and cheque deposits aren't income or spending, so they're left out.</p>
            </CardContent>
          </Card>
        )}
      </TabsContent>
    </Tabs>
  )
}

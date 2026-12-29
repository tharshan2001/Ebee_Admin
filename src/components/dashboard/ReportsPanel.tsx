import { Link, useSearchParams } from 'react-router-dom'
import { Download, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Figures } from '@/hooks/useDashboardData'
import { isoDay } from '@/lib/date'
import { cn } from '@/lib/utils'
import { count, lkr } from './format'
import { Lost, Nothing, Panel, Segments } from './Panel'
import { periodOf, type PeriodKey } from './periods'

const TABS = [['products', 'Products'], ['customers', 'Customers'], ['agents', 'Agents'], ['drivers', 'Drivers']] as const
type Tab = typeof TABS[number][0]
const GROUPS = [['product', 'Product'], ['category', 'Category']] as const
type Group = typeof GROUPS[number][0]

interface Row { key: string; name: string; note?: string; to?: string; cells: string[] }
interface Report { head: string[]; rows: Row[] }

/** The rows of a report, or null when it couldn't be loaded. */
function build(tab: Tab, group: Group, f: Figures): Report | null {
  if (tab === 'products' && group === 'category') {
    return f.categories ? {
      head: ['Category', 'Sold', 'Sales'],
      rows: f.categories.filter(c => c.quantitySold > 0 || c.revenue > 0).map(c => ({ key: c.category, name: c.category || 'No category', cells: [count(c.quantitySold), lkr(c.revenue)] })),
    } : null
  }
  if (tab === 'products') {
    return f.products ? {
      head: ['Product', 'Sold', 'Sales'],
      rows: f.products.map(p => ({ key: p.productId, name: p.productName, note: p.category, to: `/products/${p.productId}`, cells: [count(p.quantitySold), lkr(p.revenue)] })),
    } : null
  }
  if (tab === 'customers') {
    const owes = f.owed && new Map(f.owed.customerBuckets.map(b => [b.customerId, b.totalOutstanding]))
    return f.customers ? {
      head: ['Customer', 'Orders', 'Sales', 'Owes now'],
      rows: f.customers.map(c => ({ key: c.customerId, name: c.customerName, to: `/customers/${c.customerId}`, cells: [count(c.orderCount), lkr(c.totalSpent), owes ? lkr(owes.get(c.customerId) ?? 0) : '—'] })),
    } : null
  }
  if (tab === 'agents') {
    return f.agents ? {
      head: ['Agent', 'Orders', 'Sales', 'Commission'],
      rows: f.agents.map(a => ({ key: a.agentId, name: a.agentName, note: a.district, to: `/agents/${a.agentId}`, cells: [count(a.totalOrders), lkr(a.totalRevenue), lkr(a.totalCommission ?? 0)] })),
    } : null
  }
  return f.drivers ? {
    head: ['Driver', 'Delivered', 'Failed tries', 'Still out', 'Delivered of finished'],
    rows: [...f.drivers].sort((a, b) => b.deliveriesCompleted - a.deliveriesCompleted).map(d => {
      const finished = d.deliveriesCompleted + d.deliveriesFailed
      return {
        key: d.driverId, name: d.driverName, to: `/drivers/${d.driverId}`,
        cells: [count(d.deliveriesCompleted), count(d.deliveriesFailed), count(Math.max(0, d.deliveriesAssigned - finished)), finished ? `${Math.round(d.deliveriesCompleted / finished * 100)}%` : 'None finished'],
      }
    }),
  } : null
}

/** Who and what sold the most, and how the drivers did. */
export default function ReportsPanel({ figures: f, period, onRetry }: { figures: Figures; period: PeriodKey; onRetry: () => void }) {
  const [params, setParams] = useSearchParams()
  const tab = TABS.find(([key]) => key === params.get('report'))?.[0] ?? 'products'
  const group = params.get('by') === 'category' ? 'category' : 'product'
  const set = (key: string, value: string) => setParams(had => { had.set(key, value); return had }, { replace: true })
  const report = build(tab, group, f)
  const { name } = periodOf(period)

  const download = async () => {
    if (!report) return
    const { exportTableToPDF } = await import('@/lib/pdf-export')
    const rows = report.rows.map(r => Object.fromEntries([r.name, ...r.cells].map((cell, i) => [`c${i}`, cell])))
    const title = tab === 'products' && group === 'category' ? 'Categories' : TABS.find(([key]) => key === tab)![1]
    exportTableToPDF(rows, report.head.map((header, i) => ({ header, dataKey: `c${i}` })), `${title}, ${name.toLowerCase()}`, `${title.toLowerCase()}-${period.replace('_', '-')}-${isoDay()}.pdf`)
  }

  return (
    <Panel label="Reports">
      <div className="flex items-center gap-2">
        <h2 className="sr-only">Reports</h2>
        <Segments label="Report" options={TABS} value={tab} onChange={value => set('report', value)} />
        <span className="flex-1" />
        {tab === 'products' && <Segments label="Group by" options={GROUPS} value={group} onChange={value => set('by', value)} />}
        <Button size="sm" variant="outline" disabled={!report?.rows.length} onClick={() => void download()}><Download aria-hidden="true" />PDF</Button>
      </div>
      {!report ? <Lost onRetry={onRetry} /> : !report.rows.length ? <Nothing icon={FileText}>Nothing to show {name.toLowerCase()}</Nothing> : (
        <div className="mt-3 max-h-[252px] overflow-y-auto">
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr>
                {report.head.map((h, i) => (
                  <th key={h} scope="col" className={cn('sticky top-0 z-10 border-b border-border bg-card px-2 py-1.5 text-xs font-medium text-muted-foreground', i ? 'text-right' : 'text-left')}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {report.rows.map(r => (
                <tr key={r.key} className={cn('relative border-b border-border/60 last:border-b-0', r.to && 'hover:bg-muted')}>
                  <td className="h-[42px] px-2 font-medium">
                    {r.to ? <Link to={r.to} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring">{r.name}</Link> : r.name}
                    {r.note && <span className="ml-2 text-[13px] font-normal text-muted-foreground">{r.note}</span>}
                  </td>
                  {r.cells.map((cell, i) => <td key={i} className="px-2 text-right">{cell}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {tab === 'drivers' && !!f.failures?.length && (
        <p className="mt-auto flex flex-wrap gap-x-6 gap-y-1.5 border-t border-border pt-3 text-[13px] text-muted-foreground">
          Why deliveries failed
          {f.failures.map(r => <span key={r.reason}>{r.reason} <b className="font-medium text-foreground">{count(r.count)}</b></span>)}
        </p>
      )}
    </Panel>
  )
}

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity as ActivityIcon } from 'lucide-react'
import { TablePager } from '@/components/finance/TablePager'
import { DownloadButtons } from '@/components/DownloadButtons'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { DataTable } from '@/components/ui/data-table'
import { useServerPage } from '@/hooks/useServerPage'
import { auditLogService, type AuditLogEntry } from '@/services/auditLogService'

const CATEGORIES = [
  { key: '', label: 'All' },
  { key: 'security', label: 'Sign-in and security' },
  { key: 'orders', label: 'Orders and delivery' },
  { key: 'stock', label: 'Stock and products' },
  { key: 'money', label: 'Money' },
  { key: 'people', label: 'People' },
]

const ROLE_NAMES: Record<string, string> = {
  SUPER_ADMIN: 'Super admin', ADMIN: 'Admin', AGENT: 'Agent', DRIVER: 'Driver', CUSTOMER: 'Customer',
  SYSTEM: 'Automatic', ANONYMOUS: 'Not signed in',
}

/** Where a record can be opened; types not listed here have no page of their own. */
const RECORD_PATHS: Record<string, string> = {
  Order: '/orders', Product: '/products', Customer: '/customers', Trip: '/trips', Agent: '/agents', PurchaseOrder: '/purchase-orders',
}

const timeFmt = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
const fullFmt = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'medium' })

const sentence = (s: string) => { const t = s.toLowerCase().replace(/_/g, ' '); return t.charAt(0).toUpperCase() + t.slice(1) }
const splitWords = (s: string) => s.replace(/([a-z])([A-Z])/g, '$1 $2')

function actionVariant(action: string): 'destructive' | 'success' | 'warning' | 'outline' {
  if (/DELETE|REJECT|CANCEL|DEACTIVATE/.test(action)) return 'destructive'
  if (/PAY|APPROVE|CREATE|ACTIVATE/.test(action)) return 'success'
  if (/STATUS|ASSIGN|AVAILABILITY|UPDATE/.test(action)) return 'warning'
  return 'outline'
}

function who(e: AuditLogEntry) {
  return { name: e.performedByEmail || 'System', role: ROLE_NAMES[e.performedByRole] ?? sentence(e.performedByRole || 'system') }
}

function RecordLink({ e }: { e: AuditLogEntry }) {
  const label = splitWords(e.entityType)
  const path = RECORD_PATHS[e.entityType]
  if (path && e.entityId && e.action !== 'DELETE') {
    return <Link to={`${path}/${e.entityId}`} className="text-primary hover:underline" onClick={ev => ev.stopPropagation()}>{label}</Link>
  }
  return <span className="text-muted-foreground">{label}</span>
}

/** Who did what, and when. Raw save-by-save changes are hidden unless asked for. */
export default function Activity() {
  const [category, setCategory] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [typed, setTyped] = useState('')
  const [search, setSearch] = useState('')
  const [raw, setRaw] = useState(false)
  const [open, setOpen] = useState<AuditLogEntry | null>(null)

  useEffect(() => {
    const t = setTimeout(() => setSearch(typed.trim()), 300)
    return () => clearTimeout(t)
  }, [typed])

  const { ref: tableRef, result, loading, pager } = useServerPage(
    async (page, size) => ({ page: await auditLogService.list({
      category: category || undefined, search: search || undefined, includeGeneric: raw,
      startDate: from ? `${from}T00:00:00` : undefined, endDate: to ? `${to}T23:59:59` : undefined, page, size }) }),
    `${category}|${from}|${to}|${search}|${raw}`, "Couldn't load activity")
  const rows: AuditLogEntry[] = result?.page.content ?? []
  const filtered = !!(category || from || to || search)

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap gap-x-5 border-b border-border">
        {CATEGORIES.map(c => (
          <button key={c.key} type="button" onClick={() => setCategory(c.key)} data-testid={`activity-chip-${c.key || 'all'}`}
            className={`-mb-px border-b-2 pb-2 text-sm transition-colors ${category === c.key ? 'border-primary font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`}>
            {c.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Input aria-label="Search" placeholder="Search a reference or email" className="h-8 w-64 text-sm" value={typed} onChange={e => setTyped(e.target.value)} />
        <Input type="date" aria-label="From date" className="h-8 w-36 text-sm" value={from} onChange={e => setFrom(e.target.value)} />
        <Input type="date" aria-label="To date" className="h-8 w-36 text-sm" value={to} onChange={e => setTo(e.target.value)} />
        <label className="flex items-center gap-1.5 pl-1 text-xs text-muted-foreground">
          <input type="checkbox" checked={raw} onChange={e => setRaw(e.target.checked)} data-testid="activity-raw" /> Raw changes
        </label>
        <DownloadButtons path="activity" params={{ category, search, from, to, includeGeneric: raw ? 'true' : '' }} className="ml-auto" />
      </div>

      <div className="flex min-h-64 flex-1 flex-col rounded-xl border border-border bg-card">
        <div ref={tableRef} className="min-h-0 flex-1 overflow-auto">
          {!loading && rows.length === 0 ? (
            <EmptyState icon={ActivityIcon} title={filtered ? 'Nothing matches' : 'No activity yet'}
              description={filtered ? 'Try another category, date or search.' : 'Sign-ins, orders, stock and money changes appear here.'} />
          ) : (
            <DataTable
            rows={rows.map((e) => {
          const w = who(e)
          return { e, w }
        })}
            getRowKey={({ e }) => e.id}
            onRowClick={({ e }) => setOpen(e)}
            columns={[
              { id: 'time', header: 'Time', className: 'whitespace-nowrap text-sm text-muted-foreground',
                cell: ({ e }) => (
                  <>
                    {timeFmt.format(new Date(e.createdAt))}
                  </>
                ) },
              { id: 'who', header: 'Who', className: 'whitespace-nowrap text-sm',
                cell: ({ w }) => (
                  <>
                    {w.name}
                  </>
                ) },
              { id: 'action', header: 'Action',
                cell: ({ e }) => (
                  <>
                    <Badge variant={actionVariant(e.action)}>{sentence(e.action)}</Badge>
                  </>
                ) },
              { id: 'what-happened', header: 'What happened', className: 'max-w-xs truncate text-sm', cellProps: ({ e }) => ({ 'title': e.summary }),
                cell: ({ e }) => (
                  <>
                    {e.summary}
                  </>
                ) },
              { id: 'record', header: 'Record', className: 'whitespace-nowrap text-sm',
                cell: ({ e }) => (
                  <>
                    <RecordLink e={e} />
                  </>
                ) },
            ]}
          />
          )}
        </div>
        <TablePager {...pager} />
      </div>

      <Dialog open={!!open} onOpenChange={o => { if (!o) setOpen(null) }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{open && sentence(open.action)}</DialogTitle>
            <DialogDescription>{open && fullFmt.format(new Date(open.createdAt))}</DialogDescription>
          </DialogHeader>
          {open && (
            <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2 text-sm">
              <dt className="text-muted-foreground">What happened</dt><dd className="break-words">{open.summary}</dd>
              <dt className="text-muted-foreground">Who</dt><dd>{who(open).name} · {who(open).role}</dd>
              <dt className="text-muted-foreground">Record</dt><dd><RecordLink e={open} /></dd>
              <dt className="text-muted-foreground">Record id</dt><dd className="break-all font-mono text-xs">{open.entityId ?? '-'}</dd>
              <dt className="text-muted-foreground">From</dt><dd>{open.ipAddress ?? 'Not recorded'}</dd>
            </dl>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

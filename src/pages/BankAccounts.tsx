import { OverdrawnNote } from '@/components/finance/OverdrawnNote'
import { isoDay } from '@/lib/date'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from '@/lib/toast'
import { Landmark, Wallet, Banknote, ArrowLeftRight, Plus, Pencil, FileText, Loader2, RefreshCw } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { TableCell, TableRow } from '@/components/ui/table'
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import {
  financeService, ACCOUNT_PURPOSES,
  type PaymentAccount, type PaymentAccountType, type AccountStatement,
} from '@/services/financeService'

const money = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const today = () => isoDay()
const daysAgo = (d: number) => isoDay(new Date(Date.now() - d * 86_400_000))
const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallback

const TYPE_LABEL: Record<PaymentAccountType, string> = {
  CASH: 'Cash', BANK: 'Bank', CHEQUES_IN_HAND: 'Cheques in hand', WALLET: 'Wallet',
}
const TYPE_ICON: Record<PaymentAccountType, typeof Landmark> = {
  CASH: Banknote, BANK: Landmark, CHEQUES_IN_HAND: FileText, WALLET: Wallet,
}
const TXN_LABEL: Record<string, string> = {
  OPENING: 'Opening balance', CUSTOMER_RECEIPT: 'Customer payment', CUSTOMER_REFUND: 'Customer refund',
  SUPPLIER_PAYMENT: 'Supplier payment', EXPENSE: 'Expense', COMMISSION_PAYOUT: 'Commission payout',
  TRANSFER: 'Transfer', CHEQUE_DEPOSIT: 'Cheque deposit', OWNER_DEPOSIT: 'Owner deposit',
  OWNER_WITHDRAWAL: 'Owner withdrawal', ADJUSTMENT: 'Adjustment', VAT_PAYMENT: 'VAT payment',
  SUPPLIER_REFUND: 'Supplier refund',
}

type MoveKind = 'transfer' | 'cheques' | 'ownerIn' | 'ownerOut'
const MOVE_LABEL: Record<MoveKind, { title: string; help: string; needsTo: boolean }> = {
  transfer: { title: 'Transfer between accounts', help: 'e.g. banking the day’s cash. Not counted as income or spending.', needsTo: true },
  cheques: { title: 'Deposit cheques', help: 'Move cheques in hand into a bank account.', needsTo: true },
  ownerIn: { title: 'Owner deposit', help: 'Money the owner puts into the business.', needsTo: false },
  ownerOut: { title: 'Owner withdrawal', help: 'Money the owner takes out of the business.', needsTo: false },
}

const selectClass = 'h-9 w-full rounded-md border border-border bg-background px-2 text-sm'

interface AccountForm { name: string; type: PaymentAccountType; bankName: string; accountNumber: string; active: boolean; openingBalance: string; openingDate: string }
const EMPTY_FORM: AccountForm = { name: '', type: 'BANK', bankName: '', accountNumber: '', active: true, openingBalance: '', openingDate: today() }

export default function BankAccounts() {
  const [accounts, setAccounts] = useState<PaymentAccount[]>([])
  const [defaults, setDefaults] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)

  // Create / edit
  const [editing, setEditing] = useState<PaymentAccount | 'new' | null>(null)
  const [form, setForm] = useState<AccountForm>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  // Opening balance
  const [openingFor, setOpeningFor] = useState<PaymentAccount | null>(null)
  const [openingAmount, setOpeningAmount] = useState('')
  const [openingDate, setOpeningDate] = useState(today())

  // Money moves
  const [move, setMove] = useState<MoveKind | null>(null)
  const [moveForm, setMoveForm] = useState({ fromAccountId: '', toAccountId: '', amount: '', date: today(), note: '' })

  // Statement
  const [statementFor, setStatementFor] = useState<PaymentAccount | null>(null)
  const [range, setRange] = useState({ from: daysAgo(30), to: today() })
  const [statement, setStatement] = useState<AccountStatement | null>(null)
  const [statementLoading, setStatementLoading] = useState(false)

  const [loadFailed, setLoadFailed] = useState(false)

  const load = useCallback(async () => {
    setLoadFailed(false)
    try {
      const [list, defs] = await Promise.all([financeService.listAccounts(), financeService.getDefaults()])
      setAccounts(list)
      setDefaults(defs)
    } catch (err) {
      setLoadFailed(true)
      toast.error(errorMessage(err, "Couldn't load accounts"))
    } finally {
      setLoading(false)
    }
  }, [])

  // First load: state is only set once the data arrives (loading already starts true).
  useEffect(() => {
    let cancelled = false
    Promise.all([financeService.listAccounts(), financeService.getDefaults()])
      .then(([list, defs]) => { if (!cancelled) { setAccounts(list); setDefaults(defs) } })
      .catch(err => { if (!cancelled) { setLoadFailed(true); toast.error(errorMessage(err, "Couldn't load accounts")) } })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const active = useMemo(() => accounts.filter(a => a.active), [accounts])
  const total = useMemo(() => active.reduce((s, a) => s + a.balance, 0), [active])
  const byType = (t: PaymentAccountType) => active.filter(a => a.type === t)

  // ── create / edit ──────────────────────────────────────────────
  const openCreate = () => { setForm(EMPTY_FORM); setEditing('new') }
  const openEdit = (a: PaymentAccount) => {
    setForm({ name: a.name, type: a.type, bankName: a.bankName ?? '', accountNumber: a.accountNumber ?? '', active: a.active, openingBalance: '', openingDate: today() })
    setEditing(a)
  }
  const saveAccount = async () => {
    if (!form.name.trim()) { toast.error('Give the account a name'); return }
    setSaving(true)
    try {
      const body = {
        name: form.name.trim(), type: form.type,
        bankName: form.bankName.trim() || null, accountNumber: form.accountNumber.trim() || null, active: form.active,
      }
      if (editing === 'new') {
        await financeService.createAccount({
          ...body,
          ...(form.openingBalance ? { openingBalance: parseFloat(form.openingBalance), openingDate: form.openingDate } : {}),
        })
        toast.success('Account created')
      } else if (editing) {
        await financeService.updateAccount(editing.id, body)
        toast.success('Account updated')
      }
      setEditing(null)
      load()
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't save the account"))
    } finally {
      setSaving(false)
    }
  }

  // ── opening balance ────────────────────────────────────────────
  const openOpening = (a: PaymentAccount) => { setOpeningFor(a); setOpeningAmount(''); setOpeningDate(today()) }
  const saveOpening = async () => {
    if (!openingFor || openingAmount === '') return
    setSaving(true)
    try {
      await financeService.setOpeningBalance(openingFor.id, parseFloat(openingAmount), openingDate)
      toast.success(`Opening balance set for ${openingFor.name}`)
      setOpeningFor(null)
      load()
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't set the opening balance"))
    } finally {
      setSaving(false)
    }
  }

  // ── money moves ────────────────────────────────────────────────
  const openMove = (kind: MoveKind) => {
    const from = kind === 'cheques' ? byType('CHEQUES_IN_HAND')[0] : kind === 'transfer' ? byType('CASH')[0] : undefined
    const to = kind === 'cheques' || kind === 'transfer' ? byType('BANK')[0] : undefined
    setMoveForm({ fromAccountId: from?.id ?? '', toAccountId: to?.id ?? '', amount: '', date: today(), note: '' })
    setMove(kind)
  }
  const saveMove = async () => {
    if (!move) return
    const amount = parseFloat(moveForm.amount)
    if (!moveForm.fromAccountId || !(amount > 0)) { toast.error('Choose an account and an amount'); return }
    if (MOVE_LABEL[move].needsTo && (!moveForm.toAccountId || moveForm.toAccountId === moveForm.fromAccountId)) {
      toast.error('Choose a different account to move the money to'); return
    }
    const r = { fromAccountId: moveForm.fromAccountId, toAccountId: moveForm.toAccountId || undefined, amount, date: moveForm.date, note: moveForm.note.trim() || undefined }
    setSaving(true)
    try {
      if (move === 'transfer') await financeService.transfer(r)
      else if (move === 'cheques') await financeService.depositCheques(r)
      else if (move === 'ownerIn') await financeService.ownerDeposit(r)
      else await financeService.ownerWithdrawal(r)
      toast.success(`${MOVE_LABEL[move].title}: ${money(amount)}`)
      setMove(null)
      load()
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't record it"))
    } finally {
      setSaving(false)
    }
  }

  // ── statement ──────────────────────────────────────────────────
  const loadStatement = useCallback(async (a: PaymentAccount, from: string, to: string) => {
    setStatementLoading(true)
    try {
      setStatement(await financeService.statement(a.id, from, to))
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't load the statement"))
    } finally {
      setStatementLoading(false)
    }
  }, [])
  const openStatement = (a: PaymentAccount) => { setStatementFor(a); setStatement(null); loadStatement(a, range.from, range.to) }

  // ── defaults ───────────────────────────────────────────────────
  const changeDefault = async (purpose: string, accountId: string) => {
    try {
      setDefaults(await financeService.setDefault(purpose, accountId))
      toast.success('Default account updated')
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't change the default account"))
    }
  }

  const accountOptions = (list: PaymentAccount[]) => list.map(a => <option key={a.id} value={a.id}>{a.name}</option>)
  const moveFromList = move === 'cheques' ? byType('CHEQUES_IN_HAND') : active
  const moveToList = move === 'cheques' ? byType('BANK') : active

  return (
    <div className="space-y-5">
      {/* Summary + actions */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">Money in all active accounts</p>
          <p className="text-2xl font-semibold tabular-nums" data-testid="accounts-total">{loading || loadFailed ? '—' : money(total)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => openMove('transfer')}><ArrowLeftRight className="h-3.5 w-3.5 mr-1" /> Transfer</Button>
          <Button size="sm" variant="outline" onClick={() => openMove('cheques')} disabled={byType('CHEQUES_IN_HAND').length === 0}>Deposit cheques</Button>
          <Button size="sm" variant="outline" onClick={() => openMove('ownerIn')}>Owner deposit</Button>
          <Button size="sm" variant="outline" onClick={() => openMove('ownerOut')}>Owner withdrawal</Button>
          <Button size="sm" onClick={openCreate} data-testid="new-account"><Plus className="h-3.5 w-3.5 mr-1" /> New account</Button>
          <Button size="icon" variant="ghost" className="size-8" onClick={() => { setLoading(true); load() }} title="Refresh"><RefreshCw className="h-3.5 w-3.5" /></Button>
        </div>
      </div>

      {/* Accounts */}
      <Card>
        <CardHeader className="pb-2"><CardTitle>Accounts</CardTitle></CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-4 space-y-2">{[0, 1, 2].map(i => <Skeleton key={i} className="h-9 w-full" />)}</div>
          ) : (
            <DataTable
            rows={accounts.map((a) => {
          const Icon = TYPE_ICON[a.type] ?? Wallet
          return { a, Icon }
        })}
            getRowKey={({ a }) => a.id}
            rowProps={() => ({ 'data-testid': 'account-row' })}
            rowClassName={({ a }) => cn(!a.active && 'opacity-50')}
            empty={
              <div className="py-8 text-center text-sm text-muted-foreground">No accounts yet.</div>
            }
            columns={[
              { id: 'account', header: 'Account', className: 'font-medium',
                cell: ({ a, Icon }) => (
                  <>
                    <span className="inline-flex items-center gap-2"><Icon className="h-3.5 w-3.5 text-muted-foreground" />{a.name}</span>
                    {!a.active && <Badge variant="outline" className="ml-2 text-xs">Inactive</Badge>}
                  </>
                ) },
              { id: 'type', header: 'Type', className: 'text-muted-foreground',
                cell: ({ a }) => (
                  <>
                    {TYPE_LABEL[a.type] ?? a.type}
                  </>
                ) },
              { id: 'bank-number', header: 'Bank / number', className: 'text-muted-foreground text-xs',
                cell: ({ a }) => (
                  <>
                    {[a.bankName, a.accountNumber].filter(Boolean).join(' · ') || '—'}
                  </>
                ) },
              { id: 'balance', header: 'Balance', align: 'right', className: ({ a }) => cn('text-right tabular-nums font-medium', a.balance < 0 && 'text-destructive'),
                cell: ({ a }) => (
                  <>
                    {money(a.balance)}
                  </>
                ) },
              { id: 'c4', header: '', width: 'w-[1%]',
                cell: ({ a }) => (
                  <>
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => openStatement(a)}>Statement</Button>
                      <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => openOpening(a)} data-testid="set-opening">Opening balance</Button>
                      <Button size="icon" variant="ghost" className="size-7" onClick={() => openEdit(a)} title="Edit"><Pencil className="h-3.5 w-3.5" /></Button>
                    </div>
                  </>
                ) },
            ]}
          />
          )}
        </CardContent>
      </Card>

      {/* Default accounts */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle>Default accounts</CardTitle>
          <p className="text-xs text-muted-foreground">Where money goes when a payment doesn't name an account.</p>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {ACCOUNT_PURPOSES.map(p => (
            <div key={p.key}>
              <Label className="text-xs text-muted-foreground mb-1 block">{p.label}</Label>
              <select aria-label={`Default account: ${p.label}`} disabled={loadFailed} className={selectClass} value={defaults[p.key] ?? ''} data-testid={`default-${p.key}`}
                onChange={e => e.target.value && changeDefault(p.key, e.target.value)}>
                {!defaults[p.key] && <option value="">{loadFailed ? 'Couldn’t load' : 'Not set'}</option>}
                {accountOptions(active)}
              </select>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Create / edit account */}
      <Dialog open={!!editing} onOpenChange={o => { if (!o) setEditing(null) }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing === 'new' ? 'New account' : 'Edit account'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Name *</Label>
              <Input aria-label="Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Sampath current account" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Type</Label>
                <select aria-label="Type" className={selectClass} value={form.type} onChange={e => setForm({ ...form, type: e.target.value as PaymentAccountType })}>
                  {(Object.keys(TYPE_LABEL) as PaymentAccountType[]).map(t => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
                </select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Bank</Label>
                <Input aria-label="Bank" value={form.bankName} onChange={e => setForm({ ...form, bankName: e.target.value })} placeholder="Optional" />
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Account number</Label>
              <Input aria-label="Account number" value={form.accountNumber} onChange={e => setForm({ ...form, accountNumber: e.target.value })} placeholder="Optional" />
            </div>
            {editing === 'new' ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Opening balance</Label>
                  <Input aria-label="Opening balance" type="number" step="0.01" value={form.openingBalance} onChange={e => setForm({ ...form, openingBalance: e.target.value })} placeholder="0.00" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">As of</Label>
                  <Input aria-label="As of" type="date" value={form.openingDate} onChange={e => setForm({ ...form, openingDate: e.target.value })} />
                </div>
              </div>
            ) : (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.active} onChange={e => setForm({ ...form, active: e.target.checked })} />
                Active (inactive accounts can't receive or pay money)
              </label>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={saveAccount} disabled={saving}>{saving && <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />}Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Opening balance */}
      <Dialog open={!!openingFor} onOpenChange={o => { if (!o) setOpeningFor(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Opening balance</DialogTitle>
            <DialogDescription>
              What <strong>{openingFor?.name}</strong> held before the system started recording its money.
              This replaces any earlier opening balance; 0 removes it, a negative amount means overdrawn.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Amount (LKR)</Label>
              <Input aria-label="Amount (LKR)" type="number" step="0.01" value={openingAmount} onChange={e => setOpeningAmount(e.target.value)} placeholder="0.00" data-testid="opening-amount" autoFocus />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">As of</Label>
              <Input aria-label="As of" type="date" value={openingDate} onChange={e => setOpeningDate(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpeningFor(null)}>Cancel</Button>
            <Button onClick={saveOpening} disabled={saving || openingAmount === ''}>Set opening balance</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Money moves */}
      <Dialog open={!!move} onOpenChange={o => { if (!o) setMove(null) }}>
        <DialogContent className="max-w-md">
          {move && (
            <>
              <DialogHeader>
                <DialogTitle>{MOVE_LABEL[move].title}</DialogTitle>
                <DialogDescription>{MOVE_LABEL[move].help}</DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div className={cn('grid gap-3', MOVE_LABEL[move].needsTo ? 'grid-cols-2' : 'grid-cols-1')}>
                  <div>
                    <Label className="text-xs text-muted-foreground mb-1 block">{MOVE_LABEL[move].needsTo ? 'From' : move === 'ownerIn' ? 'Into account' : 'From account'}</Label>
                    <select className={selectClass} value={moveForm.fromAccountId} onChange={e => setMoveForm({ ...moveForm, fromAccountId: e.target.value })}>
                      <option value="">Choose…</option>
                      {accountOptions(moveFromList)}
                    </select>
                  </div>
                  {MOVE_LABEL[move].needsTo && (
                    <div>
                      <Label className="text-xs text-muted-foreground mb-1 block">To</Label>
                      <select aria-label="To" className={selectClass} value={moveForm.toAccountId} onChange={e => setMoveForm({ ...moveForm, toAccountId: e.target.value })}>
                        <option value="">Choose…</option>
                        {accountOptions(moveToList.filter(a => a.id !== moveForm.fromAccountId))}
                      </select>
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-muted-foreground mb-1 block">Amount (LKR)</Label>
                    <Input aria-label="Amount (LKR)" type="number" min="0" step="0.01" value={moveForm.amount} onChange={e => setMoveForm({ ...moveForm, amount: e.target.value })} />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground mb-1 block">Date</Label>
                    <Input aria-label="Date" type="date" value={moveForm.date} onChange={e => setMoveForm({ ...moveForm, date: e.target.value })} />
                  </div>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Note</Label>
                  <Input aria-label="Note" value={moveForm.note} onChange={e => setMoveForm({ ...moveForm, note: e.target.value })} placeholder="Optional" />
                </div>
                {move !== 'ownerIn' && <OverdrawnNote account={accounts.find(a => a.id === moveForm.fromAccountId)} amount={parseFloat(moveForm.amount) || 0} />}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setMove(null)}>Cancel</Button>
                <Button onClick={saveMove} disabled={saving}>Record</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Statement */}
      <Dialog open={!!statementFor} onOpenChange={o => { if (!o) setStatementFor(null) }}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{statementFor?.name}: statement</DialogTitle>
          </DialogHeader>
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">From</Label>
              <Input aria-label="From" type="date" value={range.from} onChange={e => setRange({ ...range, from: e.target.value })} className="h-8" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">To</Label>
              <Input aria-label="To" type="date" value={range.to} onChange={e => setRange({ ...range, to: e.target.value })} className="h-8" />
            </div>
            <Button size="sm" variant="outline" onClick={() => statementFor && loadStatement(statementFor, range.from, range.to)}>Show</Button>
          </div>
          {statementLoading || !statement ? (
            <div className="space-y-2 py-2">{[0, 1, 2].map(i => <Skeleton key={i} className="h-7 w-full" />)}</div>
          ) : (
            <div className="max-h-[55vh] overflow-y-auto">
              <DataTable
                rows={statement.lines}
                getRowKey={(l) => l.id}
                bodyPrefix={
                  <TableRow className="bg-muted/30">
                    <TableCell colSpan={4} className="text-xs text-muted-foreground">Balance before {statement.from}</TableCell>
                    <TableCell className="text-right tabular-nums text-xs">{money(statement.openingBalance)}</TableCell>
                  </TableRow>
                }
                footer={
                  <TableRow className="bg-muted/30">
                    <TableCell colSpan={4} className="text-xs font-medium">Balance at the end of {statement.to}</TableCell>
                    <TableCell className="text-right tabular-nums text-xs font-medium">{money(statement.closingBalance)}</TableCell>
                  </TableRow>
                }
                empty={<div className="py-6 text-center text-xs text-muted-foreground">No money moved in this period.</div>}
                columns={[
                  { id: 'date', header: 'Date', className: 'text-xs whitespace-nowrap', cell: (l) => l.date },
                  {
                    id: 'what', header: 'What', className: 'text-xs',
                    cell: (l) => (
                      <>
                        <span className="font-medium">{TXN_LABEL[l.type] ?? l.type}</span>
                        {l.description && <span className="text-muted-foreground"> · {l.description}</span>}
                      </>
                    ),
                  },
                  { id: 'in', header: 'In', align: 'right', className: 'tabular-nums text-xs text-emerald-700', cell: (l) => (l.direction === 'IN' ? money(l.amount) : '') },
                  { id: 'out', header: 'Out', align: 'right', className: 'tabular-nums text-xs text-destructive', cell: (l) => (l.direction === 'OUT' ? money(l.amount) : '') },
                  { id: 'balance', header: 'Balance', align: 'right', className: 'tabular-nums text-xs', cell: (l) => money(l.balanceAfter) },
                ]}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft } from 'lucide-react'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { useLeaveGuard } from '@/lib/leaveGuard'
import { toast } from '@/lib/toast'
import { agentService } from '@/services/agentService'
import { customerService } from '@/services/customerService'
import { financeService, type PaymentAccount } from '@/services/financeService'
import { locationService, type StockLocation } from '@/services/locationService'
import { orderService, type CreateOrderRequest, type OrderPreview } from '@/services/orderService'
import { pricingService } from '@/services/pricingService'
import { productService } from '@/services/productService'
import { taxService } from '@/services/taxService'
import { useAuthStore } from '@/stores/authStore'
import './order.css'
import ItemSearch from './ItemSearch'
import OrderLineRow from './OrderLineRow'
import OrderSummary, { type DiscountGroup, type Phase } from './OrderSummary'
import PaymentSection, { type PaymentErrors } from './PaymentSection'
import PersonPicker from './PersonPicker'
import PicturePreview, { type Picture } from './PicturePreview'
import type { BillDiscount, OrderFormProps, OrderLine, PaymentState, Person, SearchResult } from './orderFormTypes'
import { cents, errorMessage, lineDiscounts, overLimit, offText, ownDiscount, toItem, type PricedLine } from './orderPricing'

const NO_AGENT: Person = { id: 'none', name: 'No agent', detail: 'Direct order, no commission', code: '' }
const ALWAYS_NO_AGENT = [NO_AGENT]
const NO_PAYMENT: PaymentState = { when: '', part: false, way: '', amount: null, accountId: '', chequeNumber: '', proof: null }
/** Long enough to see the tick before the order opens. */
const TICK_MS = 750

const joined = (...parts: Array<string | null | undefined>) => parts.filter(Boolean).join(' · ')

const findCustomers = async (q: string): Promise<Person[]> =>
  (await customerService.searchCustomers(q)).map(c => ({
    id: c.id, name: `${c.firstName} ${c.lastName}`.trim(), detail: joined(c.phoneNumber, c.address?.city), code: c.phoneNumber,
  }))
const findAgents = async (q: string): Promise<Person[]> =>
  (await agentService.searchAgents(q)).map(a => ({
    id: a.id, name: a.fullName, detail: joined(a.agentCode, a.city), code: a.agentCode, locationName: a.locationName,
  }))

export default function OrderForm({ onBack, showDiscounts = false }: OrderFormProps) {
  const navigate = useNavigate()
  const user = useAuthStore(s => s.user)
  // The server puts an agent's own orders in their name, so there is no agent to choose.
  const isAgent = user?.role === 'AGENT'

  const [customer, setCustomer] = useState<Person | null>(null)
  const [agent, setAgent] = useState<Person | null>(null)
  const [lines, setLines] = useState<OrderLine[]>([])
  const [payment, setPayment] = useState(NO_PAYMENT)
  const [bill, setBill] = useState<BillDiscount | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [locationId, setLocationId] = useState('')
  const [choosingLocation, setChoosingLocation] = useState(false)

  const [locations, setLocations] = useState<StockLocation[]>([])
  const [accounts, setAccounts] = useState<PaymentAccount[]>([])
  const [defaults, setDefaults] = useState<Record<string, string>>({})
  const [images, setImages] = useState<Record<string, string | undefined>>({})
  /** VAT rates to add to catalogue prices; null when they already include it or there is none. */
  const [vatRates, setVatRates] = useState<Record<string, number> | null>(null)

  const [picture, setPicture] = useState<Picture | null>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  /** Set once Place order was pressed with something missing: from then on it is marked. */
  const [tried, setTried] = useState(false)
  const [refused, setRefused] = useState({ order: '', text: '' })
  // Where to go if the user confirms leaving; null = not asking.
  const [leaveTo, setLeaveTo] = useState<(() => void) | null>(null)
  const pageRef = useRef<HTMLDivElement>(null)
  const formRef = useRef<HTMLDivElement>(null)
  const uploaded = useRef<{ file: File; url: string } | null>(null)
  const onPage = useRef(true)

  useEffect(() => {
    onPage.current = true
    return () => { onPage.current = false }
  }, [])

  useEffect(() => {
    locationService.list().then(list => setLocations(list.filter(l => l.active))).catch(() => {})
    // Combos have no picture of their own; they show their first product's.
    productService.getActiveProducts().then(list => setImages(Object.fromEntries(list.map(p => [p.itemCode, p.imageUrls?.[0]])))).catch(() => {})
    Promise.all([taxService.getSettings(), taxService.listRates()])
      .then(([settings, rates]) => {
        if (settings.vatRegistered && !settings.pricesIncludeTax) setVatRates(Object.fromEntries(rates.map(r => [r.id, r.rate])))
      })
      .catch(() => {})
    if (isAgent) return
    financeService.listAccounts().then(list => setAccounts(list.filter(a => a.active))).catch(() => {})
    financeService.getDefaults().then(setDefaults).catch(() => {})
  }, [isAgent])

  // --- Price: always the server's, so the page shows what will be charged ---
  const context = {
    ...(agent?.code ? { agentCode: agent.code } : {}),
    ...(customer ? { customerPhoneNumber: customer.code } : {}),
    ...(locationId ? { locationId } : {}),
  }
  // A discount above its limit is not sent: the price stays valid while it is being fixed.
  const previewBody = lines.length === 0 ? '' : JSON.stringify({
    ...context, items: lines.map(l => toItem(overLimit(l) ? { ...l, extraDiscount: undefined } : l)),
  })
  const [priced, setPriced] = useState<{ body: string; preview?: OrderPreview; byLine: Record<string, PricedLine>; error?: string }>({ body: '', byLine: {} })

  useEffect(() => {
    if (!previewBody) return
    let cancelled = false
    const ids = lines.map(l => l.id)
    const timer = setTimeout(() => {
      orderService.previewOrder(JSON.parse(previewBody))
        .then(preview => {
          if (!cancelled) setPriced({ body: previewBody, preview, byLine: Object.fromEntries(ids.map((id, i) => [id, preview.lines[i]])) })
        })
        .catch(err => {
          // Keep the last good price on screen; only say that it is out of date.
          if (!cancelled) setPriced(prev => ({ ...prev, body: previewBody, error: errorMessage(err, 'Could not price this order') }))
        })
    }, 250)
    return () => { cancelled = true; clearTimeout(timer) }
    // previewBody changes with everything that affects the price; line ids only change with it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewBody])

  const pricing = !!previewBody && priced.body !== previewBody
  const preview = previewBody ? priced.preview : undefined
  const priceError = previewBody && !pricing ? priced.error : undefined
  const total = previewBody ? preview?.total : 0
  const toPay = total == null ? undefined : cents(total - (bill?.amount ?? 0))
  const billTooMuch = toPay != null && toPay < 0
  const shortages = (!pricing && preview?.shortages) || []

  // --- Payment ---
  const taking = payment.when === 'now' || (payment.when === 'credit' && payment.part)
  const amountText = payment.amount ?? (payment.when === 'now' && lines.length > 0 && toPay != null ? toPay.toFixed(2) : '')
  const received = taking ? Number(amountText) || 0 : 0
  const paidTooMuch = toPay != null && lines.length > 0 && received > toPay + 0.005
  const needsSlip = taking && (payment.way === 'BANK_TRANSFER' || payment.way === 'CARD_PAYMENT')

  const changePayment = (patch: Partial<PaymentState>) => {
    if (patch.proof !== undefined && payment.proof?.url) URL.revokeObjectURL(payment.proof.url)
    setPayment(prev => ({ ...prev, ...patch }))
  }

  // --- What is still missing ---
  const missing = {
    customer: customer ? undefined : 'Choose the customer.',
    agent: isAgent || agent ? undefined : 'Choose an agent, or No agent.',
    items: lines.length ? undefined : 'Add at least one item.',
  }
  const paymentErrors: PaymentErrors = {
    when: payment.when ? undefined : 'Choose when the customer pays.',
    way: taking && !payment.way ? 'Choose how they are paying.' : undefined,
    amount: taking && lines.length > 0 && received <= 0 ? 'Enter the amount received.' : undefined,
    cheque: taking && payment.way === 'CHEQUE' && !payment.chequeNumber.trim() ? 'Enter the cheque number.' : undefined,
    proof: needsSlip && !payment.proof ? 'Add the slip or receipt.' : undefined,
  }
  const incomplete = [...Object.values(missing), ...Object.values(paymentErrors)].some(Boolean)
  const stillNeeded = [
    missing.customer && 'customer',
    missing.agent && 'agent',
    missing.items && 'items',
    Object.values(paymentErrors).some(Boolean) && 'payment',
  ].filter(Boolean).join(', ')

  // --- Lines ---
  const changeLine = (id: string, patch: Partial<OrderLine>) => setLines(prev => prev.map(l => l.id === id ? { ...l, ...patch } : l))

  const addItem = (item: SearchResult) => {
    // A line sold by the pack counts packs, so a single unit goes on its own line.
    const same = lines.find(l => (item.product ? l.product?.id : l.combo?.id) === item.id && !l.unitId)
    if (same) {
      changeLine(same.id, { quantity: same.quantity + 1 })
      return
    }
    const id = crypto.randomUUID()
    setLines(prev => [...prev, {
      id, type: item.type, name: item.name, quantity: 1, imageUrl: item.imageUrl ?? comboImage(item), product: item.product, combo: item.combo,
    }])
    if (!item.product) return
    // Packs this product is sold in (box of 12…); the line offers them once loaded.
    pricingService.productUnits(item.product.id)
      .then(units => {
        const active = units.filter(u => u.active)
        if (active.length) changeLine(id, { units: active })
      })
      .catch(() => {})
  }
  const comboImage = (item: SearchResult) => images[item.combo?.items[0]?.productItemCode ?? '']
  const withVat = (item: SearchResult) => {
    if (!vatRates) return { price: item.price }
    // A combo's products can have different rates; the server works those out once it is added.
    if (item.combo) return { price: item.price, beforeVat: true }
    return { price: cents(item.price * (1 + (vatRates[item.product?.taxRateId ?? ''] ?? 0) / 100)) }
  }
  const priceWith = (line: OrderLine, extraDiscount: number) =>
    orderService.previewOrder({ ...context, items: [toItem({ ...line, extraDiscount })] }).then(p => p.lines[0].unitPrice)

  // A shortage is shown on the lines that use that product; any left over stay by the button.
  const namesIn = (line: OrderLine) => line.combo ? [...line.combo.items.map(i => i.productName), line.combo.rule?.freeProductName] : [line.name]
  const shortText = (s: (typeof shortages)[number]) => `Not enough ${s.productName}: ${s.requested} needed, ${s.available} in stock`
  const otherShortages = shortages.filter(s => !lines.some(l => namesIn(l).includes(s.productName)))

  // --- Discounts, one group per item ---
  const before = cents(lines.reduce((sum, l) => sum + lineDiscounts(l, priced.byLine[l.id]).list, 0))
  const groups = lines.flatMap((l): DiscountGroup[] => {
    const { own, extra } = lineDiscounts(l, priced.byLine[l.id])
    const plusVat = vatRates && l.product?.taxRateId && l.product.maxDiscountType === 'FIXED' ? ' + VAT' : ''
    const ownText = ownDiscount(l.product)
    const rows = [
      { key: 'own', label: l.combo ? 'Combo discount' : ownText ? `Product discount ${ownText}` : 'Special price', off: own },
      { key: 'extra', label: `Extra discount ${offText(l.product?.maxDiscountType, l.extraDiscount ?? 0)}${plusVat}`, off: extra },
    ].filter(r => r.off > 0.005)
    return rows.length ? [{ id: l.id, title: l.quantity === 1 ? l.name : `${l.name} × ${l.quantity}`, rows }] : []
  })

  // --- Placing ---
  const orderKey = useMemo(
    () => JSON.stringify([previewBody, { ...payment, proof: payment.proof?.file.name }, bill, note]),
    [previewBody, payment, bill, note],
  )
  const refusedText = refused.order === orderKey ? refused.text : ''
  const problem = priceError
    || (billTooMuch && 'The bill discount is more than the order total. Make it smaller or remove it.')
    || (lines.some(overLimit) && 'An extra discount is above its limit.')
    || otherShortages.map(shortText).join('. ')
  const blocked = !!problem || shortages.length > 0 || paidTooMuch
  const message = refusedText || problem
    ? { text: refusedText || problem || '', bad: true }
    : stillNeeded ? { text: `Still needed: ${stillNeeded}`, bad: false } : undefined

  const showMissing = () => {
    setTried(true)
    setTimeout(() => {
      const first = formRef.current?.querySelector<HTMLElement>('[data-order-error]')
      first?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
      first?.parentElement?.querySelector<HTMLElement>('input:not([type=file]), button')?.focus({ preventScroll: true })
    })
  }

  const place = async () => {
    if (phase !== 'idle' || blocked) return
    // Typed but not applied: placing now would leave it out.
    const unapplied = pageRef.current?.querySelector<HTMLElement>('[data-unapplied] input')
    if (unapplied) {
      unapplied.focus()
      return setRefused({ order: orderKey, text: 'Apply the discount you typed, or clear it, then place the order.' })
    }
    if (incomplete) return showMissing()
    if (pricing || total == null || !customer) return
    try {
      let proofFileUrl: string | undefined
      if (needsSlip && payment.proof) {
        // Not sent again when the order was refused after the slip had arrived.
        if (uploaded.current?.file !== payment.proof.file) {
          setPhase('slip')
          uploaded.current = { file: payment.proof.file, url: await orderService.uploadPaymentProof(payment.proof.file) }
        }
        proofFileUrl = uploaded.current.url
      }
      setPhase('placing')
      const request: CreateOrderRequest = {
        ...context,
        customerPhoneNumber: customer.code,
        paymentMethod: payment.when === 'delivery' ? 'COD' : payment.when === 'credit' ? 'CREDIT' : payment.way || 'CASH',
        ...(received > 0 ? { paidAmount: received } : {}),
        ...(payment.when === 'credit' && received > 0 && payment.way ? { paidMethod: payment.way } : {}),
        ...(taking && payment.way === 'CHEQUE' ? { chequeNumber: payment.chequeNumber.trim() } : {}),
        ...(proofFileUrl ? { proofFileUrl } : {}),
        ...(received > 0 && payment.accountId ? { accountId: payment.accountId } : {}),
        ...(bill ? { billDiscount: bill.amount, billDiscountReason: bill.reason } : {}),
        notes: note?.trim() || undefined,
        items: lines.map(toItem),
      }
      const order = await orderService.createOrder(request)
      if (!onPage.current) {
        toast.success(`Order ${order.orderNumber} placed`)
        return
      }
      setPhase('done')
      await new Promise(resolve => setTimeout(resolve, TICK_MS))
      // Replaced, so Back does not return to an empty form.
      if (onPage.current) navigate(`/orders/${order.id}`, { replace: true })
    } catch (err: unknown) {
      const answered = !!(err as { response?: unknown }).response
      const text = answered
        ? `The order was not placed. ${errorMessage(err, 'Try again.')}`
        : 'No answer from the server. Look in Orders before trying again: it may have been placed.'
      if (!onPage.current) {
        toast.error(text)
        return
      }
      setPhase('idle')
      setRefused({ order: orderKey, text })
    }
  }

  // --- Leaving ---
  const started = !!(customer || agent || lines.length || payment.when || bill || note) && phase !== 'done'
  const askToLeave = (proceed: () => void) => setLeaveTo(() => proceed)
  useLeaveGuard(started, askToLeave)

  const shipsFrom = locations.find(l => l.id === locationId)?.name ?? agent?.locationName ?? locations.find(l => l.isDefault)?.name ?? 'the default location'
  const stays = toPay != null && received > 0 ? cents(toPay - received) : 0
  const heading = 'text-base font-semibold'

  return (
    <div ref={pageRef} className="flex h-full flex-col">
      <div className="mb-2 shrink-0">
        <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => { if (started) askToLeave(() => onBack?.()); else onBack?.() }}>
          <ArrowLeft className="size-4" /> Back
        </Button>
      </div>

      <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto pb-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:overflow-hidden">
        <div ref={formRef} inert={phase !== 'idle'} className="min-h-0 lg:overflow-y-auto">
          <div className="divide-y divide-border rounded-xl border border-border bg-card">
            <section className="p-6">
              <h2 className={heading}>Who is it for?</h2>
              <div className="mt-3 grid grid-cols-2 gap-5">
                <PersonPicker
                  id="customer-search" label="Customer" placeholder="Name or phone number"
                  value={customer} onPick={setCustomer} onClear={() => setCustomer(null)} search={findCustomers}
                  error={tried ? missing.customer : undefined}
                />
                {isAgent ? (
                  <div>
                    <p className="mb-1.5 text-xs text-muted-foreground">Agent</p>
                    <p className="text-sm font-medium">{user?.name || 'You'}</p>
                  </div>
                ) : (
                  <PersonPicker
                    id="agent-search" label="Agent" placeholder="Name or agent code"
                    value={agent} onPick={setAgent} onClear={() => setAgent(null)} search={findAgents} always={ALWAYS_NO_AGENT}
                    error={tried ? missing.agent : undefined}
                  />
                )}
              </div>
            </section>

            <section className="p-6">
              <div className="mb-3 flex items-center justify-between gap-4">
                <h2 className={heading}>Items</h2>
                {locations.length > 1 && (choosingLocation ? (
                  <select
                    autoFocus
                    aria-label="Ship from"
                    data-testid="order-location-select"
                    value={locationId}
                    onChange={e => { setLocationId(e.target.value); setChoosingLocation(false) }}
                    onBlur={() => setChoosingLocation(false)}
                    className="h-8 rounded-md border border-border bg-background px-2 text-xs"
                  >
                    <option value="">Agent's location, else default</option>
                    {locations.map(l => <option key={l.id} value={l.id}>{l.name}{l.isDefault ? ' (default)' : ''}</option>)}
                  </select>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Ships from {shipsFrom}
                    <button type="button" aria-label="Change where it ships from" className="order-link ml-2 !text-xs" onClick={() => setChoosingLocation(true)}>Change</button>
                  </p>
                ))}
              </div>
              <div>
                <ItemSearch onPick={addItem} oneLocation={locations.length <= 1} withVat={withVat} comboImage={comboImage} />
                {tried && missing.items && <p data-order-error className="mt-1.5 animate-row-enter text-xs text-destructive" role="alert">{missing.items}</p>}
              </div>
              <ul className="mt-2 divide-y divide-border empty:hidden">
                <AnimatePresence initial={false}>
                  {lines.map(line => (
                    <motion.li
                      key={line.id}
                      className="order-wash"
                      data-testid="order-line"
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, height: 0, overflow: 'hidden' }}
                      transition={{ duration: 0.17, ease: [0.23, 1, 0.32, 1] }}
                    >
                      <OrderLineRow
                        line={line}
                        row={priced.byLine[line.id]}
                        shortages={shortages.filter(s => namesIn(line).includes(s.productName)).map(shortText)}
                        showDiscounts={showDiscounts}
                        beforeVat={!!vatRates && !!line.product?.taxRateId}
                        onChange={patch => changeLine(line.id, patch)}
                        onRemove={() => setLines(prev => prev.filter(l => l.id !== line.id))}
                        onPicture={setPicture}
                        priceWith={value => priceWith(line, value)}
                      />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </section>

            <section className="p-6">
              <h2 className={`${heading} mb-3`}>Payment</h2>
              <PaymentSection
                payment={payment}
                onChange={changePayment}
                amountText={amountText}
                received={received}
                toPay={lines.length > 0 ? toPay : undefined}
                errors={tried ? paymentErrors : {}}
                accounts={accounts}
                defaults={defaults}
                onPicture={setPicture}
              />
            </section>
          </div>
        </div>

        <OrderSummary
          before={before}
          groups={groups}
          bill={bill}
          onBill={setBill}
          canDiscountBill={showDiscounts}
          total={total}
          toPay={toPay}
          payLabel={{ '': 'To pay', delivery: 'To pay on delivery', now: 'To pay now', credit: 'To pay later' }[payment.when]}
          vat={(previewBody && preview?.taxTotal) || 0}
          payments={received > 0 && !paidTooMuch && stays > 0 ? [{ label: 'Paid now', value: received }, { label: 'Stays owing', value: stays }] : []}
          note={note}
          onNote={setNote}
          message={message}
          phase={phase}
          pricing={pricing}
          blocked={blocked}
          onPlace={place}
        />
      </div>

      <PicturePreview picture={picture} onClose={() => setPicture(null)} />

      <AlertDialog open={leaveTo !== null} onOpenChange={open => { if (!open) setLeaveTo(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave without placing the order?</AlertDialogTitle>
            <AlertDialogDescription>What you have entered will be lost.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay</AlertDialogCancel>
            <AlertDialogAction onClick={() => { leaveTo?.(); setLeaveTo(null) }}>Leave</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

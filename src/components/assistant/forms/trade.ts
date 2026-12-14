import { driverService } from '@/services/driverService'
import { locationService } from '@/services/locationService'
import { orderService, type PaymentMethod } from '@/services/orderService'
import { pricingService } from '@/services/pricingService'
import { purchaseOrderService } from '@/services/purchaseOrderService'
import { tripService } from '@/services/tripService'
import { errorMessage, Explained } from '../errorMessage'
import { files, number, optional, text, today } from './definitions'
import { findAgents, findCustomers, findSellable, findSuppliers } from './finders'
import { badLines, picked, product, quantity, rows } from './stock'
import type { Found, FormDefinition, Values } from './types'

/** How money changing hands now is paid. Credit is not a way of paying, so it is asked separately. */
const paidBy = (v: Values) => v.paymentMethod !== 'CREDIT' ? v.paymentMethod : Number(v.paidAmount) > 0 ? v.paidMethod : undefined
const needsProof = (v: Values) => paidBy(v) === 'BANK_TRANSFER' || paidBy(v) === 'CARD_PAYMENT'

/** What the lines come to at this customer's prices. */
async function orderEstimate(v: Values) {
  const amounts = await Promise.all(rows(v, 'items').map(async l =>
    (await pricingService.quote(picked(l, 'product')!.value, picked(v, 'customer')!.value)).listPrice * Number(l.quantity)))
  const total = amounts.reduce((sum, amount) => sum + amount, 0)
  return `About LKR ${total.toLocaleString('en-LK', { minimumFractionDigits: 2 })} before discounts, VAT and other charges. Ebee works out the final total when it saves.`
}

const drivers = async () => (await driverService.getAllDrivers()).filter(d => d.isActive).map(d => ({ value: d.id, label: `${d.firstName} ${d.lastName}` }))

/** Only shipped orders with no trip or driver can be put on one. */
const waitingOrders = async () => (await orderService.getAllUnassignedOrders()).filter(o => o.status === 'SHIPPED')
  .map(o => ({ value: o.id, label: [o.orderNumber, o.customerName, o.district].filter(Boolean).join(', ') }))

const openTrips = async (query: string) => (await tripService.getTrips())
  .filter(t => (t.status === 'PLANNED' || t.status === 'IN_PROGRESS') && t.name.toLowerCase().includes(query.trim().toLowerCase()))
  .map(t => ({ value: t.id, label: `${t.name}, ${t.startDate}${t.driverName ? `, ${t.driverName}` : ', no driver yet'}` }))

const tripOrders: FormDefinition = {
  approveLabel: 'Assign orders',
  note: 'On a trip that is already running, the driver gets the orders at once.',
  record: {
    noun: 'trip', find: openTrips, recent: 'trip',
    load: async id => {
      const trip = await tripService.getTripById(id)
      return { needsDriver: !trip.driverId, driverId: '', orders: [] }
    },
  },
  fields: [
    { key: 'driverId', label: 'Driver', type: 'select', required: true, options: drivers, when: v => v.needsDriver === true, hint: 'This trip has no driver yet, and needs one before it takes orders.' },
    { key: 'orders', label: 'Orders', type: 'multi', required: true, options: waitingOrders, none: 'No shipped orders are waiting. An order has to be marked shipped before it can go on a trip.' },
  ],
  save: async (v, trip) => {
    const orders = (v.orders as Found[]).map(o => o.value)
    if (v.needsDriver) await tripService.updateTrip(trip!.id, { driverId: text(v, 'driverId') })
    try {
      await tripService.addOrdersToTrip(trip!.id, { orderIdsToAdd: orders, orderIdsToRemove: [] })
    } catch (err) {
      if (!v.needsDriver) throw err
      throw new Explained(`The driver was set, but the orders were not added: ${errorMessage(err, 'try again')}`, { cause: err })
    }
    return { message: `Added ${orders.length} ${orders.length === 1 ? 'order' : 'orders'} to the trip.`, route: `/trips/${trip!.id}` }
  },
}

export const TRADE_FORMS: Record<string, FormDefinition> = {
  'trip-orders': tripOrders,
  order: {
    approveLabel: 'Place order',
    note: 'Placing the order reserves stock and records it in the accounts.',
    estimate: orderEstimate,
    fields: [
      { key: 'customer', label: 'Customer', type: 'search', required: true, find: findCustomers },
      { key: 'agent', label: 'Agent', type: 'search', find: findAgents },
      { key: 'items', label: 'Products', type: 'lines', line: 'Product', required: true,
        columns: [{ ...product, find: findSellable }, quantity] },
      { key: 'paymentMethod', label: 'Payment method', type: 'select', required: true, options: [
        { value: 'CASH', label: 'Cash' }, { value: 'COD', label: 'Cash on delivery' }, { value: 'BANK_TRANSFER', label: 'Bank transfer' },
        { value: 'CREDIT', label: 'Credit' }, { value: 'CARD_PAYMENT', label: 'Card' }, { value: 'CHEQUE', label: 'Cheque' }] },
      { key: 'paidAmount', label: 'Paid now (LKR)', type: 'number', when: v => v.paymentMethod === 'CREDIT' },
      { key: 'paidMethod', label: 'Paid by', type: 'select', required: true, when: v => v.paymentMethod === 'CREDIT' && Number(v.paidAmount) > 0, options: [
        { value: 'CASH', label: 'Cash' }, { value: 'BANK_TRANSFER', label: 'Bank transfer' },
        { value: 'CARD_PAYMENT', label: 'Card' }, { value: 'CHEQUE', label: 'Cheque' }] },
      { key: 'chequeNumber', label: 'Cheque number', type: 'text', when: v => paidBy(v) === 'CHEQUE' },
      { key: 'proof', label: 'Payment slip or receipt', type: 'files', required: true, accept: 'image/*,application/pdf', when: needsProof },
      { key: 'locationId', label: 'Ship from', type: 'select', hint: "Empty means the agent's home location, else the default.",
        options: async () => (await locationService.list()).filter(l => l.active).map(l => ({ value: l.id, label: l.name })) },
      { key: 'notes', label: 'Notes', type: 'textarea' },
    ],
    check: v => badLines(v, 'items'),
    save: async v => {
      const proofFileUrl = needsProof(v) ? await orderService.uploadPaymentProof(files(v, 'proof')[0]) : undefined
      const order = await orderService.createOrder({
        customerPhoneNumber: String(picked(v, 'customer')!.data),
        agentCode: picked(v, 'agent') ? String(picked(v, 'agent')!.data) : undefined,
        paymentMethod: text(v, 'paymentMethod') as PaymentMethod,
        paidAmount: v.paymentMethod === 'CREDIT' ? number(v, 'paidAmount') : undefined,
        paidMethod: v.paymentMethod === 'CREDIT' ? (paidBy(v) as PaymentMethod | undefined) || undefined : undefined,
        chequeNumber: paidBy(v) === 'CHEQUE' ? optional(v, 'chequeNumber') : undefined,
        proofFileUrl, notes: optional(v, 'notes'), locationId: optional(v, 'locationId'),
        items: rows(v, 'items').map(l => ({ productItemCode: String(picked(l, 'product')!.data), quantity: number(l, 'quantity')! })),
      })
      return { message: `Placed order ${order.orderNumber}.`, route: `/orders/${order.id}` }
    },
  },
  'purchase-order': {
    approveLabel: 'Create purchase order',
    note: 'Only the order is made: nothing is received or paid.',
    fields: [
      { key: 'supplier', label: 'Supplier', type: 'search', required: true, find: findSuppliers },
      { key: 'items', label: 'Products', type: 'lines', line: 'Product', required: true, columns: [
        product, quantity,
        { key: 'unitPrice', label: 'Unit price (LKR)', type: 'number', required: true },
        { key: 'sellingPrice', label: 'New selling price (LKR)', type: 'number' },
      ] },
      { key: 'notes', label: 'Notes', type: 'textarea' },
    ],
    check: v => (rows(v, 'items').some(l => !(Number(l.unitPrice) > 0)) ? 'Each unit price must be above 0.' : badLines(v, 'items')),
    estimate: async v => `Total LKR ${rows(v, 'items').reduce((sum, l) => sum + Number(l.quantity) * Number(l.unitPrice), 0).toLocaleString('en-LK', { minimumFractionDigits: 2 })}.`,
    save: async v => {
      const created = await purchaseOrderService.createPurchaseOrder({
        supplierId: picked(v, 'supplier')!.value, notes: optional(v, 'notes'),
        items: rows(v, 'items').map(l => ({ productId: picked(l, 'product')!.value, quantity: number(l, 'quantity')!, unitPrice: number(l, 'unitPrice')!, sellingPrice: number(l, 'sellingPrice') })),
      })
      return { message: `Created ${created.poNumber}.`, route: `/purchase-orders/${created.id}` }
    },
  },
  trip: {
    approveLabel: 'Create trip',
    note: 'Orders are added to the trip on its page.',
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'driverId', label: 'Driver', type: 'select', options: drivers },
      { key: 'startDate', label: 'Start date', type: 'date', required: true, initial: today },
      { key: 'endDate', label: 'End date', type: 'date', required: true, initial: today },
      { key: 'notes', label: 'Notes', type: 'textarea' },
    ],
    check: v => (text(v, 'endDate') < text(v, 'startDate') ? 'The end date is before the start date.' : null),
    save: async v => {
      const created = await tripService.createTrip({
        name: text(v, 'name'), driverId: optional(v, 'driverId') ?? null, startDate: text(v, 'startDate'), endDate: text(v, 'endDate'), notes: optional(v, 'notes'),
      })
      return { message: `Created ${created.name}.`, route: `/trips/${created.id}`, made: { value: created.id, label: created.name } }
    },
  },
}

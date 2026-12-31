import { agentService } from '@/services/agentService'
import { customerService } from '@/services/customerService'
import { driverService, type DriverResponse } from '@/services/driverService'
import { productService } from '@/services/productService'
import { supplierService } from '@/services/supplierService'
import type { Details, Found, View } from './forms/types'

const money = (value: number | null | undefined) =>
  value === null || value === undefined ? '' : `LKR ${Number(value).toLocaleString('en-LK', { minimumFractionDigits: 2 })}`
const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(', ')
/** Rows with nothing to say are left out. */
const details = (title: string, route: string, rows: [string, unknown][]): Details => ({
  title, route,
  rows: rows.filter(([, value]) => value !== null && value !== undefined && value !== '').map(([label, value]) => [label, String(value)]),
})
const matching = (found: Found[], query: string) => found.filter(f => f.label.toLowerCase().includes(query.trim().toLowerCase()))

/** The server's search may not match a whole name, so its longest word is asked for and the rest checked here. */
async function byName(query: string, search: (word: string) => Promise<Found[]>) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const found = await search([...words].sort((a, b) => b.length - a.length)[0])
  return found.filter(f => words.every(word => f.label.toLowerCase().includes(word)))
}

const customer: View = {
  noun: 'customer',
  find: query => byName(query, async word => (await customerService.searchCustomers(word))
    .map(c => ({ value: c.id, label: `${`${c.firstName} ${c.lastName}`.trim()}, ${c.phoneNumber}` }))),
  load: async id => {
    const c = await customerService.getCustomerById(id)
    return details(`${c.firstName} ${c.lastName}`, `/customers/${c.id}`, [
      ['Customer code', c.customerCode], ['Phone', join(c.phoneNumber, c.phoneNumber2)], ['Email', c.email], ['Book number', c.bookNo],
      ['Address', c.address && join(c.address.street, c.address.addressLine2, c.address.city, c.address.district, c.address.postalCode)],
      ['Orders', c.totalOrders], ['Owes us', money(c.outstandingBalance)], ['Advance held', money(c.advanceBalance)], ['Credit limit', money(c.creditLimit)],
    ])
  },
}

const supplier: View = {
  noun: 'supplier',
  find: async query => matching((await supplierService.getAllActiveSuppliers()).map(s => ({ value: s.id, label: join(s.name, s.city, s.phone) })), query),
  load: async id => {
    const s = await supplierService.getSupplierById(id)
    return details(s.name, `/suppliers/${s.id}`, [
      ['Contact person', s.contactPerson], ['Phone', s.phone], ['Email', s.email],
      ['Address', join(s.addressLine1, s.addressLine2, s.city, s.district, s.postalCode, s.country)],
      ['We owe them', money(s.outstandingBalance)], ['Status', s.isActive ? 'Active' : 'Inactive'],
    ])
  },
}

const agent: View = {
  noun: 'agent',
  find: query => byName(query, async word => (await agentService.searchAgents(word))
    .map(a => ({ value: a.id, label: `${a.fullName}, ${a.agentCode}${a.phoneNumber ? `, ${a.phoneNumber}` : ''}` }))),
  load: async id => {
    const a = await agentService.getAgentById(id)
    return details(a.fullName, `/agents/${a.id}`, [
      ['Agent code', a.agentCode], ['Phone', a.phoneNumber], ['Email', a.email],
      ['Address', join(a.addressLine1, a.addressLine2, a.city, a.district, a.postalCode)], ['Status', a.isActive ? 'Active' : 'Inactive'],
    ])
  },
}

const driverName = (d: DriverResponse) => (d.firstName ? `${d.firstName} ${d.lastName ?? ''}`.trim() : d.userName)

const driver: View = {
  noun: 'driver',
  find: query => byName(query, async () => (await driverService.getAllDrivers())
    .map(d => ({ value: d.id, label: join(driverName(d), d.userPhone) }))),
  load: async id => {
    const d = await driverService.getDriverById(id)
    return details(driverName(d), `/drivers/${d.id}`, [
      ['Phone', d.userPhone], ['Email', d.email || d.userEmail], ['Licence number', d.licenseNumber], ['Availability', d.availability],
      ['Status', d.isActive ? 'Active' : 'Inactive'],
    ])
  },
}

const product: View = {
  noun: 'product',
  find: async query => query.trim()
    ? (await productService.searchProducts(query.trim(), 30)).map(p => ({ value: p.id, label: `${p.name} (${p.itemCode})` }))
    : [],
  load: async id => {
    const p = await productService.getProductById(id)
    return details(p.name, `/products/${p.id}`, [
      ['Item code', p.itemCode], ['Category', join(p.category, p.subCategory)], ['Brand', p.brand], ['Selling price', money(p.price)],
      ['Cost price', money(p.costPrice)], ['Available', p.inventory?.availableQuantity], ['Status', p.isActive ? 'Active' : 'Inactive'],
    ])
  },
}

/** When the kind of record isn't said, every kind of person is searched. */
const PEOPLE: Record<string, View> = { customer, supplier, agent, driver }

const anyone: View = {
  noun: 'person',
  find: async query => {
    if (!query.trim()) return []
    const searched = await Promise.allSettled(Object.entries(PEOPLE).map(async ([kind, view]) =>
      (await view.find(query)).map(f => ({ value: `${kind}:${f.value}`, label: `${f.label} (${kind})` }))))
    // One kind failing must not hide the others; all failing is an error.
    if (searched.every(s => s.status === 'rejected')) throw (searched[0] as PromiseRejectedResult).reason
    return searched.flatMap(s => (s.status === 'fulfilled' ? s.value : []))
  },
  load: value => {
    const [kind, id] = value.split(':')
    return PEOPLE[kind].load(id)
  },
}

export const VIEWS: Record<string, View> = {
  'customer-view': customer, 'supplier-view': supplier, 'agent-view': agent, 'driver-view': driver, 'product-view': product, 'find-view': anyone,
}

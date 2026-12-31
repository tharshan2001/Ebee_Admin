import { customerService } from '@/services/customerService'
import { agentService } from '@/services/agentService'
import { productService, type ProductResponse } from '@/services/productService'
import { supplierService } from '@/services/supplierService'
import type { Found } from './types'

const product = (p: ProductResponse): Found => ({ value: p.id, label: `${p.name} (${p.itemCode})`, data: p.itemCode })

/** Products stock is kept of. */
export const findProducts = async (query: string) =>
  (await productService.searchProducts(query.trim(), 50)).filter(p => p.isActive && p.productType !== 'VARIABLE').map(product)

/** Products that can be put on an order, with what is available. */
export const findSellable = async (query: string): Promise<Found[]> => query.trim()
  ? (await productService.searchProductsAdvanced(query.trim(), true))
    .map(p => ({ ...product(p), label: `${p.name} (${p.itemCode}), ${p.inventory?.availableQuantity ?? 0} available` }))
  : []

export const findSuppliers = async (query: string): Promise<Found[]> =>
  (await supplierService.getAllActiveSuppliers())
    .map(s => ({ value: s.id, label: [s.name, s.city].filter(Boolean).join(', ') }))
    .filter(o => o.label.toLowerCase().includes(query.trim().toLowerCase()))

export const findCustomers = async (query: string): Promise<Found[]> => query.trim()
  ? (await customerService.searchCustomers(query.trim())).map(c => ({ value: c.id, label: `${`${c.firstName} ${c.lastName}`.trim()}, ${c.phoneNumber}`, data: c.phoneNumber }))
  : []

export const findAgents = async (query: string): Promise<Found[]> => query.trim()
  ? (await agentService.searchAgents(query.trim())).map(a => ({ value: a.id, label: `${a.agentCode} ${a.fullName}`, data: a.agentCode }))
  : []

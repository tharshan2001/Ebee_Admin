import { productService } from '@/services/productService'
import { supplierService } from '@/services/supplierService'
import type { Option } from './SearchPick'

export async function findSuppliers(query: string): Promise<Option[]> {
  const suppliers = await supplierService.searchSuppliers(query)
  return suppliers.filter(s => s.isActive).map(s => ({ id: s.id, label: s.name }))
}

export async function findProducts(query: string): Promise<Option[]> {
  const products = await productService.searchProductsAdvanced(query)
  return products.map(p => ({ id: p.id, label: p.itemCode ? `${p.name} (${p.itemCode})` : p.name }))
}

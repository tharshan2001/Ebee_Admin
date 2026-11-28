import type { ImportType } from '@/services/importService'

/** Where each import lives: an inner page of the section it adds to. */
export const IMPORT_PAGES: Record<ImportType, { path: string; backTo: string; backLabel: string }> = {
  products: { path: '/products/import', backTo: '/products', backLabel: 'Products' },
  'opening-stock': { path: '/stock/import', backTo: '/stock', backLabel: 'Stock' },
  customers: { path: '/customers/import', backTo: '/customers', backLabel: 'Customers' },
  suppliers: { path: '/suppliers/import', backTo: '/suppliers', backLabel: 'Suppliers' },
}

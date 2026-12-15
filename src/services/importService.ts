import api from './api'
import type { AxiosProgressEvent } from 'axios'
import { toPageResponse, type PageResponse } from '@/lib/pageResponse'

interface ApiResponse<T> { success: boolean; message: string; data: T | null }

export type ImportType = 'products' | 'opening-stock' | 'customers' | 'suppliers'
export type ImportStatus = 'RUNNING' | 'VALID' | 'INVALID' | 'APPLIED' | 'FAILED'

/** One problem in the file; row is the spreadsheet row number (header = 1). */
export interface RowError { row: number; column: string | null; message: string }

/** On a dry run nothing is written; VALID means applying would work. With any error nothing is written. */
export interface ImportResult {
  jobId: string; type: string; dryRun: boolean; status: ImportStatus; totalRows: number
  created: number; updated: number; skipped: number; errorCount: number
  errors: RowError[]; ignoredColumns: string[]
  /** Rows that change existing records, or are only partly applied. */
  notices?: RowError[]
  /** Rows left out because of problems (all of them when the file itself is wrong). */
  invalidRows?: number
  /** Rows still holding the template's example. */
  sampleRows?: number
  /** The file echoed back by a check, for showing each row. */
  columns?: string[]
  rows?: { row: number; values: Record<string, string | null> }[]
  /** Rows worked through so far (a large file is processed in the background). */
  processed?: number
}

export interface ImportJob {
  id: string; importType: string; fileName: string | null; dryRun: boolean; status: ImportStatus
  totalRows: number; createdCount: number; updatedCount: number; skippedCount: number; errorCount: number
  createdAt: string
}

/** Columns per import type, required first (mirrors the backend ImportType). */
export const IMPORT_TYPES: Record<ImportType, { label: string; required: string[]; optional: string[]; help: string }> = {
  products: {
    label: 'Products', required: ['name', 'category', 'price'],
    optional: ['item_code', 'cost_price', 'brand', 'description', 'vat', 'vat_rate', 'tracks_expiry', 'sub_category', 'unit', 'discount_type', 'discount_value', 'max_discount_type', 'max_discount_value', 'alert_quantity', 'shelf_life_days', 'weight', 'tags', 'not_for_selling', 'quantity', 'location_code', 'lot_number', 'expiry_date', 'manufactured_date'],
    help: 'Matched by item code, ignoring case: existing products are updated (blank cells keep what is stored), new ones created. Leave item_code blank to have one generated; such rows always create a new product. Missing categories are created; vat: 1 = charge VAT, 0 = no VAT, blank leaves it as it is. vat_rate (a rate name) is only needed if you have more than one VAT rate. cost_price is ignored for products that have stock. quantity (or qty) adds opening stock at cost_price, only where the product has no stock yet. Missing sub-categories are added; unit must already exist; discount types are percentage or fixed. Images are added on the product page.',
  },
  'opening-stock': {
    label: 'Opening stock', required: ['item_code', 'quantity', 'unit_cost'],
    optional: ['location_code', 'lot_number', 'expiry_date', 'manufactured_date'],
    help: 'One batch per row at its unit cost. Refused for a product that already has stock or stock history at that location. Expiry is required for products that track expiry.',
  },
  customers: {
    label: 'Customers', required: ['phone', 'first_name', 'district'],
    optional: ['phone_2', 'last_name', 'street', 'city', 'email', 'vat_number', 'credit_limit', 'opening_balance', 'address_line2', 'postal_code', 'book_no', 'country', 'price_group'],
    help: 'Matched by phone (not phone_2). New customers need first_name, last_name, phone and district. Existing ones keep the address on file, and blank cells keep what is stored. price_group must already exist. No welcome SMS/email is sent. opening_balance: positive = they owe you, negative = their advance; posted only if they have no transactions yet.',
  },
  suppliers: {
    label: 'Suppliers', required: ['name', 'address_line1', 'city'],
    optional: ['contact_person', 'email', 'phone', 'district', 'opening_balance', 'address_line2', 'postal_code', 'country'],
    help: 'Matched by name (existing suppliers keep their details). opening_balance: positive = you owe them, negative = prepaid; posted only if they have no transactions yet.',
  },
}

/** CSV / Excel (.xlsx) imports with a dry run first (/api/imports, ADMIN). */
export const importService = {
  /** Files over a few hundred rows come back RUNNING; this waits for the finished result, reporting progress. */
  async upload(type: ImportType, file: File, dryRun: boolean, skipInvalid = false,
               onUploadProgress?: (e: AxiosProgressEvent) => void,
               onRowProgress?: (done: number, total: number) => void): Promise<ImportResult> {
    const form = new FormData()
    form.append('file', file)
    const { data } = await api.post<ApiResponse<ImportResult>>(`/imports/${type}`, form, {
      params: { dryRun, skipInvalid },
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
    })
    let result = data.data!
    while (result.status === 'RUNNING') {
      onRowProgress?.(result.processed ?? 0, result.totalRows)
      await new Promise(resolve => setTimeout(resolve, 1500))
      result = await importService.job(result.jobId)
    }
    return result
  },
  async job(id: string): Promise<ImportResult> {
    const { data } = await api.get<ApiResponse<ImportResult>>(`/imports/jobs/${id}`)
    return data.data!
  },
  /** Downloads the CSV template (header + one example row). */
  async downloadTemplate(type: ImportType): Promise<void> {
    const res = await api.get(`/imports/${type}/template`, { responseType: 'blob' })
    const url = URL.createObjectURL(res.data as Blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${type}-template.csv`
    a.click()
    URL.revokeObjectURL(url)
  },
  async history(page = 0, size = 20): Promise<PageResponse<ImportJob>> {
    // The backend returns a Spring Page here; toPageResponse normalises it.
    const { data } = await api.get<ApiResponse<PageResponse<ImportJob>>>('/imports', { params: { page, size } })
    return toPageResponse<ImportJob>(data.data, size)
  },
}

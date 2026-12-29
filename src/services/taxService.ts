import api from './api'

interface ApiResponse<T> { success: boolean; message: string; data: T | null }

export interface TaxRate { id: string; name: string; rate: number; active: boolean }
export interface TaxRateRequest { name: string; rate: number; active?: boolean }
export interface BusinessSettings { vatRegistered: boolean; vatRegistrationNumber: string | null; pricesIncludeTax: boolean }
/** Only the fields sent are changed. */
export interface BusinessSettingsRequest { vatRegistered?: boolean; vatRegistrationNumber?: string | null; pricesIncludeTax?: boolean }

/** VAT return for a period. Credit notes and purchase returns are negative; vatPayable < 0 = refundable. */
export interface VatReport {
  from: string; to: string
  salesTaxable: number; salesTax: number
  creditNotesTaxable: number; creditNotesTax: number
  outputTax: number
  purchasesTaxable: number; purchasesTax: number
  purchaseReturnsTaxable: number; purchaseReturnsTax: number
  inputTax: number
  vatPayable: number
  /** Still open from earlier periods (negative = credit), paid towards this one, and what is due in all. */
  broughtForward?: number
  vatPaid?: number
  balanceDue?: number
}

/** VAT rates, the business VAT settings and the VAT return (/api/tax). */
export const taxService = {
  async listRates(): Promise<TaxRate[]> {
    const { data } = await api.get<ApiResponse<TaxRate[]>>('/tax/rates')
    return data.data ?? []
  },
  async createRate(r: TaxRateRequest): Promise<TaxRate> {
    const { data } = await api.post<ApiResponse<TaxRate>>('/tax/rates', r)
    return data.data!
  },
  async updateRate(id: string, r: TaxRateRequest): Promise<TaxRate> {
    const { data } = await api.put<ApiResponse<TaxRate>>(`/tax/rates/${id}`, r)
    return data.data!
  },
  async getSettings(): Promise<BusinessSettings> {
    const { data } = await api.get<ApiResponse<BusinessSettings>>('/tax/settings')
    return data.data!
  },
  async updateSettings(r: BusinessSettingsRequest): Promise<BusinessSettings> {
    const { data } = await api.put<ApiResponse<BusinessSettings>>('/tax/settings', r)
    return data.data!
  },
  async vatReport(from: string, to: string): Promise<VatReport> {
    const { data } = await api.get<ApiResponse<VatReport>>('/tax/vat-report', { params: { from, to } })
    return data.data!
  },
}

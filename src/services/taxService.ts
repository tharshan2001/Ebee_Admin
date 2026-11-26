import api from './api'

interface ApiResponse<T> { success: boolean; message: string; data: T | null }

export interface TaxRate { id: string; name: string; rate: number; active: boolean }
export interface BusinessSettings { vatRegistered: boolean; vatRegistrationNumber: string | null; pricesIncludeTax: boolean }

/** VAT rates and the business VAT settings (/api/tax). */
export const taxService = {
  async listRates(): Promise<TaxRate[]> {
    const { data } = await api.get<ApiResponse<TaxRate[]>>('/tax/rates')
    return data.data ?? []
  },
  async getSettings(): Promise<BusinessSettings> {
    const { data } = await api.get<ApiResponse<BusinessSettings>>('/tax/settings')
    return data.data!
  },
}

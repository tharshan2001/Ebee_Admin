import api from './api'

interface ApiResponse<T> { success: boolean; message: string; data: T | null }

export type LocationType = 'WAREHOUSE' | 'SHOP'
export interface StockLocation {
  id: string; code: string; name: string; type: LocationType; district: string | null
  address: string | null; active: boolean; isDefault: boolean
}

/** Stock locations (/api/locations). Orders ship from one; POs receive into one. */
export const locationService = {
  async list(): Promise<StockLocation[]> {
    const { data } = await api.get<ApiResponse<StockLocation[]>>('/locations')
    return data.data ?? []
  },
}

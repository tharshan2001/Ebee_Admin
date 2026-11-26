import api from './api'

interface ApiResponse<T> { success: boolean; message: string; data: T | null }

export interface PriceGroup { id: string; name: string; description: string | null; active: boolean }
/** A pack a product is sold in: unitsPerPack stock units at an optional fixed pack price. */
export interface ProductUnit {
  id: string; productId: string; unitId: string; unitName: string; label: string
  unitsPerPack: number; price: number | null; active: boolean
}
export interface PriceQuote {
  productId: string; productUnitId: string | null; salesUnitName: string | null
  unitsPerSalesUnit: number; listPrice: number; groupPrice: boolean
}

/** Customer price groups and selling units (/api/pricing). */
export const pricingService = {
  async listGroups(): Promise<PriceGroup[]> {
    const { data } = await api.get<ApiResponse<PriceGroup[]>>('/pricing/groups')
    return data.data ?? []
  },
  /** groupId null removes the customer from their group. */
  async setCustomerGroup(customerId: string, groupId: string | null): Promise<void> {
    await api.put(`/pricing/customers/${customerId}/group`, null, { params: groupId ? { groupId } : {} })
  },
  async productUnits(productId: string): Promise<ProductUnit[]> {
    const { data } = await api.get<ApiResponse<ProductUnit[]>>(`/pricing/products/${productId}/units`)
    return data.data ?? []
  },
  async quote(productId: string, customerId?: string, productUnitId?: string): Promise<PriceQuote> {
    const { data } = await api.get<ApiResponse<PriceQuote>>('/pricing/quote', { params: { productId, customerId, productUnitId } })
    return data.data!
  },
}

import api from './api'

interface ApiResponse<T> { success: boolean; message: string; data: T | null }

export interface PriceGroup { id: string; name: string; description: string | null; active: boolean }
/** A pack a product is sold in: unitsPerPack stock units at an optional fixed pack price. */
export interface ProductUnit {
  id: string; productId: string; unitId: string; unitName: string; label: string
  unitsPerPack: number; price: number | null; active: boolean
}
export interface Unit {
  id: string; name: string; shortName: string
  baseUnitId: string | null; baseUnitName: string | null; baseUnitMultiplier: number | null
  productCount: number
  /** A pack name (Box, Dozen) rather than a unit stock is counted in. */
  pack: boolean
}
export interface UnitInput { name: string; shortName?: string; baseUnitId?: string | null; baseUnitMultiplier?: number | null; pack?: boolean }
export interface GroupPrice { productId: string; priceGroupId: string; price: number }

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
  async createGroup(r: { name: string; description?: string | null; active?: boolean }): Promise<PriceGroup> {
    const { data } = await api.post<ApiResponse<PriceGroup>>('/pricing/groups', r)
    return data.data!
  },
  async updateGroup(id: string, r: { name: string; description?: string | null; active?: boolean }): Promise<PriceGroup> {
    const { data } = await api.put<ApiResponse<PriceGroup>>(`/pricing/groups/${id}`, r)
    return data.data!
  },
  async groupPricesForProduct(productId: string): Promise<GroupPrice[]> {
    const { data } = await api.get<ApiResponse<GroupPrice[]>>(`/pricing/products/${productId}/group-prices`)
    return data.data ?? []
  },
  /** Per stock unit; packs are priced from it unless they have their own price. */
  async setGroupPrice(groupId: string, productId: string, price: number): Promise<void> {
    await api.put(`/pricing/groups/${groupId}/products/${productId}`, null, { params: { price } })
  },
  async removeGroupPrice(groupId: string, productId: string): Promise<void> {
    await api.delete(`/pricing/groups/${groupId}/products/${productId}`)
  },
  async listUnits(): Promise<Unit[]> {
    const { data } = await api.get<ApiResponse<Unit[]>>('/pricing/units')
    return data.data ?? []
  },
  async createUnit(r: UnitInput): Promise<Unit> {
    const { data } = await api.post<ApiResponse<Unit>>('/pricing/units', r)
    return data.data!
  },
  async updateUnit(id: string, r: UnitInput): Promise<Unit> {
    const { data } = await api.put<ApiResponse<Unit>>(`/pricing/units/${id}`, r)
    return data.data!
  },
  async deleteUnit(id: string): Promise<void> {
    await api.delete(`/pricing/units/${id}`)
  },
  /** The unit this product's stock is counted in. */
  async setBaseUnit(productId: string, unitId: string | null): Promise<void> {
    await api.put(`/pricing/products/${productId}/base-unit`, { unitId })
  },
  /** Creates or updates the product's pack of this unit. price null = per-unit price × unitsPerPack. */
  async setProductUnit(productId: string, unitId: string, r: { unitsPerPack: number; price: number | null; active: boolean }): Promise<ProductUnit> {
    const { data } = await api.put<ApiResponse<ProductUnit>>(`/pricing/products/${productId}/units/${unitId}`, r)
    return data.data!
  },
}

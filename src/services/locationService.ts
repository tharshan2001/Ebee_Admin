import api from './api'
import type { PageResponse } from '@/lib/pageResponse'

interface ApiResponse<T> { success: boolean; message: string; data: T | null }

export type LocationType = 'WAREHOUSE' | 'SHOP'
export interface StockLocation {
  id: string; code: string; name: string; type: LocationType; district: string | null
  address: string | null; active: boolean; isDefault: boolean
}
export interface LocationRequest {
  code: string; name: string; type: LocationType; district?: string | null; address?: string | null
  active?: boolean; makeDefault?: boolean
}
/** One product's stock at one location. */
export interface LocationStock {
  id: string; productId: string; productName: string; productItemCode: string
  locationId: string; locationName: string
  quantity: number; reservedQuantity: number; availableQuantity: number
  reorderLevel: number | null; averageCost: number; isLowStock: boolean
}

export type TransferStatus = 'DRAFT' | 'IN_TRANSIT' | 'RECEIVED' | 'CANCELLED'
export interface StockTransferItem {
  productId: string; productName: string; productItemCode: string; quantity: number
  unitCost: number | null; totalCost: number | null
}
export interface StockTransfer {
  id: string; transferNumber: string; fromLocationId: string; fromLocationName: string
  toLocationId: string; toLocationName: string; status: TransferStatus; notes: string | null
  createdAt: string; dispatchedAt: string | null; receivedAt: string | null; cancelledAt: string | null
  totalCost: number; items: StockTransferItem[]
}
export interface StockTransferRequest {
  fromLocationId: string; toLocationId: string; items: { productId: string; quantity: number }[]; notes?: string
}

/** Stock locations, stock per location, agents' home locations and stock transfers (/api/locations). */
export const locationService = {
  async list(): Promise<StockLocation[]> {
    const { data } = await api.get<ApiResponse<StockLocation[]>>('/locations')
    return data.data ?? []
  },
  async create(r: LocationRequest): Promise<StockLocation> {
    const { data } = await api.post<ApiResponse<StockLocation>>('/locations', r)
    return data.data!
  },
  async update(id: string, r: LocationRequest): Promise<StockLocation> {
    const { data } = await api.put<ApiResponse<StockLocation>>(`/locations/${id}`, r)
    return data.data!
  },
  /** locationId null = no home location (orders ship from the default). */
  async setAgentHome(agentId: string, locationId: string | null): Promise<void> {
    await api.put(`/locations/agents/${agentId}`, null, { params: locationId ? { locationId } : {} })
  },
  async stockByLocation(productId: string): Promise<LocationStock[]> {
    const { data } = await api.get<ApiResponse<LocationStock[]>>(`/locations/stock/${productId}`)
    return data.data ?? []
  },
  async transfersPage(page: number, size: number): Promise<PageResponse<StockTransfer>> {
    const { data } = await api.get<ApiResponse<PageResponse<StockTransfer>>>('/locations/transfers/page', { params: { page, size } })
    return data.data!
  },
  async createTransfer(r: StockTransferRequest): Promise<StockTransfer> {
    const { data } = await api.post<ApiResponse<StockTransfer>>('/locations/transfers', r)
    return data.data!
  },
  /** DRAFT → IN_TRANSIT: stock leaves the source at FIFO cost. */
  async dispatch(id: string): Promise<StockTransfer> {
    const { data } = await api.post<ApiResponse<StockTransfer>>(`/locations/transfers/${id}/dispatch`)
    return data.data!
  },
  /** IN_TRANSIT → RECEIVED: stock arrives at the destination at the same cost. */
  async receive(id: string): Promise<StockTransfer> {
    const { data } = await api.post<ApiResponse<StockTransfer>>(`/locations/transfers/${id}/receive`)
    return data.data!
  },
  /** From DRAFT (nothing moves) or IN_TRANSIT (stock goes back to the source). */
  async cancel(id: string): Promise<StockTransfer> {
    const { data } = await api.post<ApiResponse<StockTransfer>>(`/locations/transfers/${id}/cancel`)
    return data.data!
  },
}

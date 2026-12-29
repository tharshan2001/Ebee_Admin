import api from './api'
import type { ApiResponse, PageResponse } from './productService'

export type AdjustmentType = 'NORMAL' | 'ABNORMAL'
export type AdjustmentDirection = 'INCREASE' | 'DECREASE'

export interface AdjustmentSummary {
  id: string; refNo: string; adjustmentDate: string; locationId: string; locationName: string
  type: AdjustmentType; reason: string; amountRecovered: number; itemCount: number
  /** Value taken out minus value put in; negative when the adjustment added stock overall. */
  netLoss: number; createdAt: string
}
export interface AdjustmentLine {
  productId: string; productName: string; productItemCode: string; direction: AdjustmentDirection
  quantity: number; unitCost: number; value: number; lotNumber: string | null; expiryDate: string | null
}
export interface AdjustmentDetail { summary: AdjustmentSummary; lines: AdjustmentLine[] }

export interface AdjustmentLineRequest {
  productId: string; direction: AdjustmentDirection; quantity: number
  unitCost?: number | null; lotNumber?: string | null; expiryDate?: string | null
}
export interface AdjustmentRequest {
  locationId?: string | null; adjustmentDate?: string | null; type: AdjustmentType
  reason: string; amountRecovered?: number | null; recoveredAccountId?: string | null; lines: AdjustmentLineRequest[]
}

/** Stock adjustment documents (/api/stock-adjustments). */
export const stockAdjustmentService = {
  async list(params: { from?: string; to?: string; locationId?: string; type?: AdjustmentType; page: number; size: number }): Promise<PageResponse<AdjustmentSummary>> {
    const { data } = await api.get<ApiResponse<PageResponse<AdjustmentSummary>>>('/stock-adjustments', { params })
    return data.data!
  },
  async get(id: string): Promise<AdjustmentDetail> {
    const { data } = await api.get<ApiResponse<AdjustmentDetail>>(`/stock-adjustments/${id}`)
    return data.data!
  },
  async create(request: AdjustmentRequest): Promise<AdjustmentDetail> {
    const { data } = await api.post<ApiResponse<AdjustmentDetail>>('/stock-adjustments', request)
    return data.data!
  },
}

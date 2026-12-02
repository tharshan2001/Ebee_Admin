import api from './api'
import type { ApiResponse, ProductResponse } from './productService'

export interface VariationTemplate { id: string; name: string; values: string[] }
export interface VariationInput { variationName: string; price?: number | null; costPrice?: number | null; itemCode?: string }

/** Variations of a variable product, and the templates that fill them (/api/products/{id}/variations, /api/variation-templates). */
export const variationService = {
  async list(headerId: string): Promise<ProductResponse[]> {
    const { data } = await api.get<ApiResponse<ProductResponse[]>>(`/products/${headerId}/variations`)
    return data.data ?? []
  },
  async add(headerId: string, variations: VariationInput[]): Promise<ProductResponse[]> {
    const { data } = await api.post<ApiResponse<ProductResponse[]>>(`/products/${headerId}/variations`, { variations })
    return data.data ?? []
  },
  async templates(): Promise<VariationTemplate[]> {
    const { data } = await api.get<ApiResponse<VariationTemplate[]>>('/variation-templates')
    return data.data ?? []
  },
  async createTemplate(name: string, values: string[]): Promise<VariationTemplate> {
    const { data } = await api.post<ApiResponse<VariationTemplate>>('/variation-templates', { name, values })
    return data.data!
  },
  async updateTemplate(id: string, name: string, values: string[]): Promise<VariationTemplate> {
    const { data } = await api.put<ApiResponse<VariationTemplate>>(`/variation-templates/${id}`, { name, values })
    return data.data!
  },
  async deleteTemplate(id: string): Promise<void> {
    await api.delete(`/variation-templates/${id}`)
  },
}

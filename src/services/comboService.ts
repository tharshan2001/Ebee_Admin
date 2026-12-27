import api from './api'
import type { ComboRequest, ComboResponse } from '../types/combo'

interface ApiResponse<T> {
  success: boolean
  message: string
  data: T | null
}

interface PageResponse<T> {
  content: T[]
  pageNumber: number
  pageSize: number
  totalElements: number
  totalPages: number
  first: boolean
  last: boolean
}

class ComboService {
  async getActiveCombos(page = 0, size = 20, search?: string): Promise<PageResponse<ComboResponse>> {
    const { data } = await api.get<ApiResponse<PageResponse<ComboResponse>>>('/combos', {
      params: { page, size, sortBy: 'createdAt', sortDir: 'desc', ...(search && { search }) },
    })
    return data.data!
  }

  async getAllCombos(page = 0, size = 20, search?: string): Promise<PageResponse<ComboResponse>> {
    const { data } = await api.get<ApiResponse<PageResponse<ComboResponse>>>('/admin/combos', {
      params: { page, size, sortBy: 'createdAt', sortDir: 'desc', ...(search && { search }) },
    })
    return data.data!
  }

  async getComboById(id: string): Promise<ComboResponse> {
    const { data } = await api.get<ApiResponse<ComboResponse>>(`/combos/${id}`)
    return data.data!
  }

  async createCombo(request: ComboRequest): Promise<ComboResponse> {
    const { data } = await api.post<ApiResponse<ComboResponse>>('/admin/combos', request)
    return data.data!
  }

  async updateCombo(id: string, request: ComboRequest): Promise<ComboResponse> {
    const { data } = await api.put<ApiResponse<ComboResponse>>(`/admin/combos/${id}`, request)
    return data.data!
  }

  async deleteCombo(id: string): Promise<void> {
    await api.delete<ApiResponse<null>>(`/admin/combos/${id}`)
  }

  async activateCombo(id: string): Promise<void> {
    await api.patch<ApiResponse<void>>(`/admin/combos/${id}/activate`)
  }
}

export const comboService = new ComboService()
export default comboService

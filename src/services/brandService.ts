import api from './api'

export interface Brand {
  id: string
  name: string
  active: boolean
  productCount: number
}

interface ApiResponse<T> {
  success: boolean
  message: string
  data: T | null
}

class BrandService {
  async getAll(): Promise<Brand[]> {
    const { data } = await api.get<ApiResponse<Brand[]>>('/brands')
    return data.data ?? []
  }

  async create(name: string): Promise<Brand> {
    const { data } = await api.post<ApiResponse<Brand>>('/brands', { name })
    return data.data!
  }

  /** Renaming also renames the brand on every product that carries it. */
  async update(id: string, name: string): Promise<Brand> {
    const { data } = await api.put<ApiResponse<Brand>>(`/brands/${id}`, { name })
    return data.data!
  }

  async delete(id: string): Promise<void> {
    await api.delete<ApiResponse<null>>(`/brands/${id}`)
  }
}

export const brandService = new BrandService()
export default brandService

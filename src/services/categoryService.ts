import api from './api'

export interface Category {
  id: string
  name: string
  active: boolean
  /** Active products in this category (from the categories endpoint). */
  productCount?: number
  subCategories?: string[]
}

export interface ApiResponse<T> {
  success: boolean
  message: string
  data: T | null
}

class CategoryService {
  async getAll(): Promise<Category[]> {
    const { data } = await api.get<ApiResponse<Category[]>>('/categories')
    return data.data ?? []
  }

  async getById(id: string): Promise<Category> {
    const { data } = await api.get<ApiResponse<Category>>(`/categories/${id}`)
    return data.data!
  }

  async create(name: string, subCategories?: string[]): Promise<Category> {
    const { data } = await api.post<ApiResponse<Category>>('/categories', { name, ...(subCategories ? { subCategories } : {}) })
    return data.data!
  }

  /** subCategories is the full list; leave it out to keep the current ones. */
  async update(id: string, name: string, subCategories?: string[]): Promise<Category> {
    const { data } = await api.put<ApiResponse<Category>>(`/categories/${id}`, { name, ...(subCategories ? { subCategories } : {}) })
    return data.data!
  }

  async delete(id: string): Promise<void> {
    await api.delete<ApiResponse<null>>(`/categories/${id}`)
  }
}

export const categoryService = new CategoryService()
export default categoryService

import api from './api'
import type { ApiResponse, PageResponse } from './productService'

export interface IngredientInput { productId: string; quantity: number; wastagePercent?: number | null }
export interface RecipeRequest {
  finishedProductId?: string; outputQuantity: number; extraCost?: number | null
  notes?: string | null; active?: boolean; ingredients: IngredientInput[]
}
export interface RecipeIngredient {
  productId: string; productName: string; productItemCode: string; quantity: number
  wastagePercent: number; usedPerBatch: number; costEach: number; cost: number
}
export interface Recipe {
  id: string; finishedProductId: string; finishedProductName: string; finishedProductItemCode: string
  outputQuantity: number; extraCost: number; notes: string | null; active: boolean
  ingredients: RecipeIngredient[]; costPerBatch: number; costPerUnit: number
}
export interface NeedRow {
  productId: string; productName: string; productItemCode: string; needed: number; inStock: number
  isShort: boolean; estimatedCost: number
}
export interface Needs { rows: NeedRow[]; plannedQuantity: number; ingredientCost: number; labourCost: number; totalCost: number }
export interface RunRequest {
  recipeId: string; batches: number; locationId?: string | null; runDate?: string | null
  quantityMade?: number | null; extraCost?: number | null; lotNumber?: string | null
  expiryDate?: string | null; notes?: string | null
  /** The approved cost price of the finished product; empty keeps the current one. */
  newCostPrice?: number
}
export interface RunSummary {
  id: string; refNo: string; runDate: string; recipeId: string; finishedProductId: string; finishedProductName: string
  locationId: string; locationName: string; batches: number; plannedQuantity: number; quantityMade: number
  quantityLost: number; totalCost: number; unitCost: number; lotNumber: string | null; expiryDate: string | null; createdAt: string
}
export interface RunIngredient { productId: string; productName: string; productItemCode: string; quantityUsed: number; cost: number }
export interface RunDetail {
  summary: RunSummary; ingredientCost: number; labourCost: number; extraCost: number
  notes: string | null; ingredients: RunIngredient[]
}

/** Recipes and production runs (/api/production). */
export const productionService = {
  async recipes(): Promise<Recipe[]> {
    const { data } = await api.get<ApiResponse<Recipe[]>>('/production/recipes')
    return data.data ?? []
  },
  async createRecipe(r: RecipeRequest): Promise<Recipe> {
    const { data } = await api.post<ApiResponse<Recipe>>('/production/recipes', r)
    return data.data!
  },
  async updateRecipe(id: string, r: RecipeRequest): Promise<Recipe> {
    const { data } = await api.put<ApiResponse<Recipe>>(`/production/recipes/${id}`, r)
    return data.data!
  },
  async deleteRecipe(id: string): Promise<void> {
    await api.delete(`/production/recipes/${id}`)
  },
  async needs(recipeId: string, batches: number, locationId?: string): Promise<Needs> {
    const { data } = await api.get<ApiResponse<Needs>>(`/production/recipes/${recipeId}/needs`, { params: { batches, locationId } })
    return data.data!
  },
  async createRun(r: RunRequest): Promise<RunDetail> {
    const { data } = await api.post<ApiResponse<RunDetail>>('/production/runs', r)
    return data.data!
  },
  async runs(params: { from?: string; to?: string; recipeId?: string; page: number; size: number }): Promise<PageResponse<RunSummary>> {
    const { data } = await api.get<ApiResponse<PageResponse<RunSummary>>>('/production/runs', { params })
    return data.data!
  },
  async run(id: string): Promise<RunDetail> {
    const { data } = await api.get<ApiResponse<RunDetail>>(`/production/runs/${id}`)
    return data.data!
  },
}

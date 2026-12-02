export type ComboRuleType = 'FREE_PRODUCT' | 'DISCOUNT'
export type DiscountType = 'FIXED' | 'PERCENTAGE'

export interface ComboItemRequest {
  productId: string
  quantity: number
}

export interface ComboRuleRequest {
  ruleType: ComboRuleType
  freeProductId?: string
  discountType?: DiscountType
  discountValue?: number
}

export interface ComboRequest {
  name: string
  description?: string
  itemCode?: string
  /** Fixed price; leave out for the sum of the products' prices. */
  sellingPrice?: number | null
  profitPercent?: number | null
  items: ComboItemRequest[]
  rule?: ComboRuleRequest | null
}

export interface ComboItemResponse {
  id: string
  productId: string
  productName: string
  productItemCode: string
  productPrice: number
  quantity: number
  lineTotal: number
  productCostPrice: number | null
  availableStock: number | null
}

export interface ComboRuleResponse {
  id: string
  ruleType: ComboRuleType
  freeProductId: string | null
  freeProductName: string | null
  freeProductItemCode: string | null
  freeProductPrice: number | null
  discountType: DiscountType | null
  discountValue: number | null
}

export interface ComboResponse {
  id: string
  name: string
  description: string | null
  comboPrice: number
  itemCode: string | null
  sellingPrice: number | null
  profitPercent: number | null
  costTotal: number
  /** How many of this combo current stock allows. */
  availableQuantity: number | null
  isActive: boolean
  items: ComboItemResponse[]
  rule: ComboRuleResponse | null
  createdAt: string
  updatedAt: string
}

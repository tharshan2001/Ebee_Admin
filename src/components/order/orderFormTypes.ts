import type { ProductResponse } from '@/services/productService'
import type { ComboResponse } from '@/types/combo'
import type { ProductUnit } from '@/services/pricingService'
import type { OrderResponse, PaymentMethod } from '@/services/orderService'

export interface OrderLine {
  id: string
  type: 'product' | 'combo'
  productItemCode?: string
  productName?: string
  unitPrice?: number
  imageUrl?: string
  quantity: number
  comboId?: string
  comboName?: string
  comboPrice?: number
  comboItems?: Array<{ productName: string; quantity: number; productItemCode: string }>
  hasFreeProductRule?: boolean
  freeProductPrice?: number
  applyFreeProductAsDiscount?: boolean
  applyDiscount?: boolean
  discountType?: 'PERCENTAGE' | 'FIXED'
  discountValue?: number
  /** Packs this product is sold in (loaded when the line is added). Empty = sold by the unit only. */
  units?: ProductUnit[]
  /** Chosen pack (product unit id); undefined = by the unit. Quantity then counts packs. */
  unitId?: string
}

export interface SearchResult {
  type: 'product' | 'combo'
  id: string
  name: string
  subtitle: string
  price: number
  stock?: number
  imageUrl?: string
  product?: ProductResponse
  combo?: ComboResponse
}

export interface OrderFormProps {
  mode: 'page' | 'modal'
  onBack?: () => void
  onClose?: () => void
  onCreate?: (order: OrderResponse) => void
  initialAgentCode?: string
  initialCustomerPhone?: string
  initialPaymentMethod?: PaymentMethod
  showDiscounts?: boolean
  showNotes?: boolean
}

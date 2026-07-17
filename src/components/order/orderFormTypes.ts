import type { ProductResponse } from '@/services/productService'
import type { ComboResponse } from '@/types/combo'
import type { OrderResponse, PaymentMethod } from '@/services/orderService'

export interface OrderLine {
  id: string
  type: 'product' | 'combo'
  productItemCode?: string
  productName?: string
  unitPrice?: number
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
  summaryInSheet?: boolean
  variant?: 'default' | 'pos'
}

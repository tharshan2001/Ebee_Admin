import type { ProductResponse } from '@/services/productService'
import type { ComboResponse } from '@/types/combo'
import type { ProductUnit } from '@/services/pricingService'
import type { PaymentMethod } from '@/services/orderService'

export interface OrderLine {
  id: string
  type: 'product' | 'combo'
  name: string
  quantity: number
  imageUrl?: string
  product?: ProductResponse
  combo?: ComboResponse
  /** A combo with a free product: take its price off instead of giving it. */
  applyFreeProductAsDiscount?: boolean
  /** The admin's extra discount, in the unit of the product's limit. */
  extraDiscount?: number
  /** Packs this product is sold in (loaded when the line is added). Empty = sold by the unit only. */
  units?: ProductUnit[]
  /** Chosen pack (product unit id); undefined = by the unit. Quantity then counts packs. */
  unitId?: string
}

export interface SearchResult {
  type: 'product' | 'combo'
  id: string
  name: string
  code: string
  /** What the customer pays, with VAT and the product's own discount. */
  price: number
  /** The product's own discount in words, when one is running. */
  discount?: string
  stock?: number
  notForSelling?: boolean
  imageUrl?: string
  product?: ProductResponse
  combo?: ComboResponse
}

/** Somebody chosen in a picker. */
export interface Person {
  id: string
  name: string
  detail: string
  /** What the server knows them by: a customer's phone number, an agent's code. Empty = no agent. */
  code: string
  locationName?: string | null
}

export type PayWhen = '' | 'delivery' | 'now' | 'credit'
/** Ways money can change hands as the order is placed. */
export type PayWay = Extract<PaymentMethod, 'CASH' | 'BANK_TRANSFER' | 'CARD_PAYMENT' | 'CHEQUE'>

export interface PaymentState {
  when: PayWhen
  /** On credit: part of it is paid now. */
  part: boolean
  way: PayWay | ''
  /** null = not typed: everything there is to pay when paid now, nothing on credit. */
  amount: string | null
  /** '' = the default account for the way it was paid. */
  accountId: string
  chequeNumber: string
  /** `url` shows a photo; empty for a PDF. */
  proof: { file: File; url: string } | null
}

export interface BillDiscount {
  amount: number
  reason: string
}

export interface OrderFormProps {
  onBack?: () => void
  /** Only the office gives extra and bill discounts. */
  showDiscounts?: boolean
}

import type { OrderItemResponse } from '@/services/orderService'

/** What to call a line. A combo line has no product, only the combo's name. */
export const itemName = (item: OrderItemResponse) => item.productName || item.comboName || 'Item'

/** What a line's photo is kept under: its product, or its combo. */
export const photoKey = (item: OrderItemResponse) => item.productId || item.comboId || ''

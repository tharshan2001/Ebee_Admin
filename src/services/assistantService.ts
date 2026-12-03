import api from './api'

export interface AssistantSuggestion {
  id: string
  label: string
}

export interface AssistantReply {
  kind: 'PAGE' | 'GUIDE' | 'DATA' | 'PURCHASE' | 'UNKNOWN'
  title: string | null
  text: string
  /** True when the model worded `text` from the guide or page shown. */
  generated: boolean
  steps: string[]
  /** Lines of a live answer; empty for pages and guides. */
  rows: { label: string; detail: string | null; value: string; route: string | null }[]
  note: string | null
  link: { label: string; route: string } | null
  suggestions: AssistantSuggestion[]
  /** Values read from the question to start a purchase form with. */
  prefill: { quantity: number | null; unitPrice: number | null } | null
}

/** Exactly what approving will create. `tax` is included in `total`. */
export interface PurchasePreview {
  id: string
  status: 'PENDING' | 'EXECUTING' | 'EXECUTED' | 'REJECTED'
  supplierName: string
  productName: string
  quantity: number
  unitPrice: number
  tax: number
  total: number
  expiresAt: string
  purchaseOrderId: string | null
  purchaseOrderNumber: string | null
}

export interface AssistantHome {
  enabled: boolean
  suggestions: AssistantSuggestion[]
}

export const assistantService = {
  getHome: async (): Promise<AssistantHome> => {
    const response = await api.get('/assistant')
    return response.data.data
  },

  /** Either a typed question or the id of a suggestion that was clicked. */
  ask: async (question: { text?: string; id?: string }): Promise<AssistantReply> => {
    const response = await api.post('/assistant/ask', question)
    return response.data.data
  },

  preparePurchase: async (draft: { supplierId: string; productId: string; quantity: number; unitPrice: number }): Promise<PurchasePreview> => {
    const response = await api.post('/assistant/actions/purchase', draft)
    return response.data.data
  },

  approvePurchase: async (id: string): Promise<PurchasePreview> => {
    const response = await api.post(`/assistant/actions/${id}/approve`)
    return response.data.data
  },

  rejectPurchase: async (id: string): Promise<void> => {
    await api.post(`/assistant/actions/${id}/reject`)
  },
}

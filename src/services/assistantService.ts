import api from './api'

export interface AssistantSuggestion {
  id: string
  label: string
}

export interface AssistantReply {
  kind: 'PAGE' | 'GUIDE' | 'DATA' | 'UNKNOWN'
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
}

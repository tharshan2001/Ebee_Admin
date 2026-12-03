import api from './api'

/** A task being filled in over several messages. Sent back to the server exactly as it came. */
export interface TaskState {
  type: string
  values: Record<string, string>
  asking: string | null
  actionId: string | null
}

/** Exactly what approving will do. */
export interface ActionPreview {
  id: string
  status: 'PENDING' | 'EXECUTING' | 'EXECUTED' | 'REJECTED'
  title: string
  lines: { label: string; value: string }[]
  note: string | null
  approveLabel: string
  result: { label: string; route: string } | null
}

export interface AssistantReply {
  kind: 'PAGE' | 'GUIDE' | 'DATA' | 'TASK' | 'CHAT' | 'UNKNOWN'
  title: string | null
  text: string
  /** True when the model wrote `text`. */
  generated: boolean
  steps: string[]
  /** Lines of a live answer. */
  rows: { label: string; detail: string | null; value: string; route: string | null }[]
  note: string | null
  link: { label: string; route: string } | null
  task: TaskState | null
  action: ActionPreview | null
}

export const assistantService = {
  isEnabled: async (): Promise<boolean> => {
    const response = await api.get('/assistant')
    return response.data.data.enabled === true
  },

  chat: async (message: string, task: TaskState | null): Promise<AssistantReply> => {
    const response = await api.post('/assistant/chat', { message, task })
    return response.data.data
  },

  approve: async (id: string): Promise<ActionPreview> => {
    const response = await api.post(`/assistant/actions/${id}/approve`)
    return response.data.data
  },

  reject: async (id: string): Promise<void> => {
    await api.post(`/assistant/actions/${id}/reject`)
  },
}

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
  kind: 'PAGE' | 'GUIDE' | 'DATA' | 'TASK' | 'CHAT' | 'CHOICES' | 'FORM' | 'UNKNOWN'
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
  /** What the message might have meant, when Mr. Buzz is asking. Missing from an older backend. */
  choices?: Choice[]
  /** The form to show for a FORM reply. */
  form?: string | null
  /** What a view should search for to begin with. */
  query?: string | null
}

/** Sent back as `choice`, with the same message, when picked. */
export interface Choice {
  id: string
  label: string
}

/** An earlier line of the conversation. Live figures are never sent back. */
export interface ChatTurn {
  speaker: 'USER' | 'ASSISTANT'
  text: string
}

/** The stream is one JSON object a line; the last line may still be arriving. */
function lines(body: string): { text?: string; reply?: AssistantReply }[] {
  return body.slice(0, body.lastIndexOf('\n') + 1).split('\n').filter(Boolean).map(line => JSON.parse(line))
}

export const assistantService = {
  isEnabled: async (): Promise<boolean> => {
    const response = await api.get('/assistant')
    return response.data.data.enabled === true
  },

  /** `onText` hears a free-talk reply as it is written. Goes through axios, so sign-in refresh still applies. */
  chat: async (message: string, task: TaskState | null, history: ChatTurn[], onText: (text: string) => void,
    choice?: string): Promise<AssistantReply> => {
    const response = await api.post<string>('/assistant/chat/stream', { message, task, history, choice, forms: true }, {
      responseType: 'text',
      timeout: 90000,
      onDownloadProgress: progress => {
        const request = (progress.event as ProgressEvent<XMLHttpRequest> | undefined)?.target
        if (!request || request.status !== 200) return
        const text = lines(request.responseText).findLast(line => line.text !== undefined)?.text
        if (text) onText(text)
      },
    })
    const reply = lines(response.data).find(line => line.reply)?.reply
    if (!reply) throw new Error('The reply was cut off')
    return reply
  },

  /** Saves a question whose answer was not what was meant, to improve what Mr. Buzz finds. */
  reportMiss: async (question: string, kind: string, shown: string | null): Promise<void> => {
    await api.post('/assistant/misses', { question, kind, shown })
  },

  approve: async (id: string): Promise<ActionPreview> => {
    const response = await api.post(`/assistant/actions/${id}/approve`)
    return response.data.data
  },

  reject: async (id: string): Promise<void> => {
    await api.post(`/assistant/actions/${id}/reject`)
  },
}

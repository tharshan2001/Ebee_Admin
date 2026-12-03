import { useCallback, useEffect, useRef, useState } from 'react'
import { assistantService, type ActionPreview, type ChatTurn, type Choice, type TaskState } from '@/services/assistantService'
import type { Turn } from './AssistantPanel'
import { errorMessage } from './errorMessage'
import type { FormState } from './forms/types'

/**
 * What goes back with the next message: what the user typed, plus the model's own free talk. Answers read from
 * Ebee stay here, so no figures reach the model.
 */
function remembered(turns: Turn[]): ChatTurn[] {
  return turns.flatMap(({ question, said, reply }) => {
    if (!reply || reply.kind === 'TASK' || reply.kind === 'CHOICES' || reply.kind === 'FORM') return []
    const asked: ChatTurn = { speaker: 'USER', text: (said ?? question).slice(0, 2000) }
    return reply.kind === 'CHAT' ? [asked, { speaker: 'ASSISTANT' as const, text: reply.text.slice(0, 2000) }] : [asked]
  }).slice(-12)
}

/** The messages so far and the task in progress, kept while the app is open. */
export function useConversation() {
  const [turns, setTurns] = useState<Turn[]>([])
  const task = useRef<TaskState | null>(null)
  const nextId = useRef(0)
  const busy = turns.some(t => !t.reply && !t.error)
  const history = useRef<Turn[]>([])
  useEffect(() => { history.current = turns }, [turns])

  const send = useCallback(async (message: string, choice?: Choice) => {
    const id = ++nextId.current
    // A picked choice is shown as the bubble, but it is the original message that is sent again.
    setTurns(list => [...list, choice ? { id, question: choice.label, said: message } : { id, question: message }])
    const finish = (result: Partial<Turn>) => setTurns(list => list.map(t => (t.id === id ? { ...t, ...result } : t)))
    try {
      const sentFor = task.current
      const reply = await assistantService.chat(message, sentFor, remembered(history.current),
        partial => finish({ partial }), choice?.id)
      // A newer preview, or a cancel, means the older cards can no longer be approved.
      if (sentFor?.actionId && reply.task?.actionId !== sentFor.actionId) {
        setTurns(list => list.map(t => (t.reply?.action?.id === sentFor.actionId && t.reply.action.status === 'PENDING'
          ? { ...t, reply: { ...t.reply, action: { ...t.reply.action, status: 'REJECTED' } } }
          : t)))
      }
      task.current = reply.task
      finish({ reply })
    } catch (err) {
      finish({ error: errorMessage(err, "Mr. Buzz couldn't answer just now. Try again.") })
    }
  }, [])

  const setAction = useCallback((turnId: number, action: ActionPreview) => {
    if (task.current?.actionId === action.id) task.current = null
    setTurns(list => list.map(t => (t.id === turnId && t.reply ? { ...t, reply: { ...t.reply, action } } : t)))
  }, [])

  const setForm = useCallback((turnId: number, form: FormState) => {
    setTurns(list => list.map(t => (t.id === turnId ? { ...t, form } : t)))
  }, [])

  const reset = useCallback(() => {
    task.current = null
    setTurns([])
  }, [])

  return { turns, busy, send, setAction, setForm, reset }
}

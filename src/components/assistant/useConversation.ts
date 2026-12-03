import { useCallback, useRef, useState } from 'react'
import { assistantService, type ActionPreview, type TaskState } from '@/services/assistantService'
import type { Turn } from './AssistantPanel'
import { errorMessage } from './errorMessage'

/** The messages so far and the task in progress, kept while the app is open. */
export function useConversation() {
  const [turns, setTurns] = useState<Turn[]>([])
  const task = useRef<TaskState | null>(null)
  const nextId = useRef(0)
  const busy = turns.some(t => !t.reply && !t.error)

  const send = useCallback(async (message: string) => {
    const id = ++nextId.current
    setTurns(list => [...list, { id, question: message }])
    const finish = (result: Partial<Turn>) => setTurns(list => list.map(t => (t.id === id ? { ...t, ...result } : t)))
    try {
      const sentFor = task.current
      const reply = await assistantService.chat(message, sentFor)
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

  const reset = useCallback(() => {
    task.current = null
    setTurns([])
  }, [])

  return { turns, busy, send, setAction, reset }
}

import { useState } from 'react'
import { assistantService, type AssistantReply } from '@/services/assistantService'

/** Under an answer: lets the person say it was the wrong one, which saves the question. */
export default function MissedButton({ question, reply }: { question: string; reply: AssistantReply }) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')

  const report = async () => {
    setState('sending')
    try {
      await assistantService.reportMiss(question.slice(0, 1000), reply.kind, reply.title?.slice(0, 200) ?? null)
      setState('sent')
    } catch {
      setState('failed')
    }
  }

  if (state === 'sent') return <p role="status" className="text-xs text-muted-foreground">Noted, thank you.</p>
  return (
    <button type="button" onClick={report} disabled={state === 'sending'}
      className="rounded-sm text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50">
      {state === 'failed' ? "Couldn't save that. Try again" : 'Not what I meant'}
    </button>
  )
}
